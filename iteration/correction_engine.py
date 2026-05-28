"""
iteration/correction_engine.py
===============================
P7 Correction Engine — ASF V2.3

Deterministic failure recovery system that takes P0 arbitration decisions
and orchestrates code regeneration/correction with bounded retries.

Features:
- Deterministic retry logic with exponential backoff
- P0 arbitration decision integration
- Maximum retry limits to prevent infinite loops
- Structured correction strategies per finding category
- Forensic logging of all correction attempts
"""

from __future__ import annotations

import json
import os
import time
import uuid
import datetime
from dataclasses import dataclass, field
from enum import Enum
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

MAX_CORRECTION_ATTEMPTS = 5          # Hard limit: never exceed this
INITIAL_BACKOFF_SECONDS = 1.0        # First retry delay
MAX_BACKOFF_SECONDS = 30.0           # Cap on exponential backoff
BACKOFF_MULTIPLIER = 2.0             # Exponential factor
JITTER_FACTOR = 0.1                  # Random jitter (deterministic seed)

FORENSIC_DIR = Path("forensic")
CORRECTION_LOG = FORENSIC_DIR / "p7_correction_log.jsonl"


# ---------------------------------------------------------------------------
# Data Classes
# ---------------------------------------------------------------------------

class CorrectionStrategy(str, Enum):
    """Strategy types for correcting different failure categories."""
    REGENERATE = "regenerate"          # Full code regeneration
    PATCH = "patch"                    # Targeted code patch
    DEPENDENCY_FIX = "dependency_fix"  # Fix missing dependencies
    CONFIG_FIX = "config_fix"          # Fix configuration issues
    SECURITY_FIX = "security_fix"      # Fix security vulnerabilities
    SKIP = "skip"                      # Skip (info-level findings)


@dataclass
class CorrectionAttempt:
    """Record of a single correction attempt."""
    attempt_id: str = field(default_factory=lambda: str(uuid.uuid4())[:8])
    attempt_number: int = 0
    timestamp: str = field(default_factory=lambda: datetime.datetime.utcnow().isoformat() + "Z")
    strategy: CorrectionStrategy = CorrectionStrategy.REGENERATE
    target_findings: List[str] = field(default_factory=list)  # Finding codes targeted
    success: bool = False
    backoff_seconds: float = 0.0
    error: Optional[str] = None
    result_summary: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "attempt_id": self.attempt_id,
            "attempt_number": self.attempt_number,
            "timestamp": self.timestamp,
            "strategy": self.strategy.value,
            "target_findings": self.target_findings,
            "success": self.success,
            "backoff_seconds": round(self.backoff_seconds, 2),
            "error": self.error,
            "result_summary": self.result_summary,
        }


@dataclass
class CorrectionResult:
    """Final result of the P7 correction process."""
    correction_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    started_at: str = field(default_factory=lambda: datetime.datetime.utcnow().isoformat() + "Z")
    completed_at: Optional[str] = None
    success: bool = False
    total_attempts: int = 0
    max_attempts: int = MAX_CORRECTION_ATTEMPTS
    attempts: List[CorrectionAttempt] = field(default_factory=list)
    final_code: Optional[str] = None
    remaining_findings: List[Dict[str, Any]] = field(default_factory=list)
    exhausted: bool = False  # True if max attempts reached without success

    def to_dict(self) -> Dict[str, Any]:
        return {
            "correction_id": self.correction_id,
            "started_at": self.started_at,
            "completed_at": self.completed_at,
            "success": self.success,
            "total_attempts": self.total_attempts,
            "max_attempts": self.max_attempts,
            "exhausted": self.exhausted,
            "attempts": [a.to_dict() for a in self.attempts],
            "remaining_findings_count": len(self.remaining_findings),
            "remaining_findings": self.remaining_findings[:10],  # Cap for logging
        }


# ---------------------------------------------------------------------------
# Strategy Router
# ---------------------------------------------------------------------------

# Map finding categories to correction strategies
CATEGORY_STRATEGY_MAP: Dict[str, CorrectionStrategy] = {
    "SYNTAX": CorrectionStrategy.REGENERATE,
    "SCHEMA": CorrectionStrategy.PATCH,
    "CONTRACT": CorrectionStrategy.PATCH,
    "ENDPOINT": CorrectionStrategy.PATCH,
    "SECURITY": CorrectionStrategy.SECURITY_FIX,
    "QUALITY": CorrectionStrategy.PATCH,
    "SMR_COMPLIANCE": CorrectionStrategy.PATCH,
    "GOVERNANCE": CorrectionStrategy.SECURITY_FIX,
    "STRUCTURE": CorrectionStrategy.DEPENDENCY_FIX,
    "BEHAVIOUR": CorrectionStrategy.PATCH,
    "LWP": CorrectionStrategy.PATCH,
    "UI": CorrectionStrategy.PATCH,
    "ER_INTEGRITY": CorrectionStrategy.PATCH,
    "FAILURE_CLASS": CorrectionStrategy.SKIP,
}


def _select_strategy(findings: List[Dict[str, Any]]) -> CorrectionStrategy:
    """
    Select the highest-priority correction strategy based on findings.
    Priority: REGENERATE > SECURITY_FIX > DEPENDENCY_FIX > PATCH > CONFIG_FIX > SKIP
    """
    priority_order = [
        CorrectionStrategy.REGENERATE,
        CorrectionStrategy.SECURITY_FIX,
        CorrectionStrategy.DEPENDENCY_FIX,
        CorrectionStrategy.PATCH,
        CorrectionStrategy.CONFIG_FIX,
        CorrectionStrategy.SKIP,
    ]

    strategies_needed = set()
    for finding in findings:
        category = finding.get("category", "")
        severity = finding.get("severity", "medium")
        strategy = CATEGORY_STRATEGY_MAP.get(category, CorrectionStrategy.PATCH)

        # Critical severity always triggers full regeneration
        if severity == "critical":
            return CorrectionStrategy.REGENERATE

        strategies_needed.add(strategy)

    # Return highest-priority strategy
    for strategy in priority_order:
        if strategy in strategies_needed:
            return strategy

    return CorrectionStrategy.SKIP


# ---------------------------------------------------------------------------
# Backoff Calculator
# ---------------------------------------------------------------------------

def _calculate_backoff(attempt_number: int) -> float:
    """
    Calculate deterministic exponential backoff with bounded ceiling.
    
    Formula: min(INITIAL * MULTIPLIER^attempt, MAX_BACKOFF)
    """
    backoff = INITIAL_BACKOFF_SECONDS * (BACKOFF_MULTIPLIER ** attempt_number)
    return min(backoff, MAX_BACKOFF_SECONDS)


# ---------------------------------------------------------------------------
# Correction Engine
# ---------------------------------------------------------------------------

class P7CorrectionEngine:
    """
    P7 Correction Engine — Deterministic failure recovery.
    
    Takes P0 arbitration decisions and drives correction loops with:
    - Bounded retries (never exceeds MAX_CORRECTION_ATTEMPTS)
    - Exponential backoff between attempts
    - Strategy-based correction routing
    - Full forensic audit trail
    """

    def __init__(
        self,
        generator_fn: Optional[Callable[[str], str]] = None,
        validator_fn: Optional[Callable[[str], Dict[str, Any]]] = None,
        max_attempts: int = MAX_CORRECTION_ATTEMPTS,
    ):
        """
        Parameters
        ----------
        generator_fn : callable
            Function that takes a correction prompt and returns generated code.
            Signature: (prompt: str) -> str
        validator_fn : callable
            Function that validates code and returns a result dict with
            'passed' (bool) and 'findings' (list) keys.
            Signature: (code: str) -> dict
        max_attempts : int
            Maximum correction attempts before giving up.
        """
        self.generator_fn = generator_fn
        self.validator_fn = validator_fn
        self.max_attempts = min(max_attempts, MAX_CORRECTION_ATTEMPTS)

    def correct(
        self,
        original_code: str,
        p0_decision: Dict[str, Any],
        original_prompt: str = "",
    ) -> CorrectionResult:
        """
        Run the P7 correction loop.

        Parameters
        ----------
        original_code : str
            The code that failed P0 validation.
        p0_decision : dict
            The P0 arbitration decision containing findings.
        original_prompt : str
            The original generation prompt (for re-generation).

        Returns
        -------
        CorrectionResult
            Full correction result with attempt history.
        """
        result = CorrectionResult(max_attempts=self.max_attempts)
        current_code = original_code
        findings = p0_decision.get("p0_decision", {}).get("findings", [])

        if not findings:
            # Check top-level findings
            findings = [
                f.get("to_dict", lambda: f)() if hasattr(f, "to_dict") else f
                for f in p0_decision.get("findings", [])
            ]

        for attempt_num in range(self.max_attempts):
            # Calculate backoff
            backoff = _calculate_backoff(attempt_num) if attempt_num > 0 else 0.0

            attempt = CorrectionAttempt(
                attempt_number=attempt_num + 1,
                backoff_seconds=backoff,
            )

            # Apply backoff delay
            if backoff > 0:
                time.sleep(backoff)

            # Select strategy
            strategy = _select_strategy(findings)
            attempt.strategy = strategy
            attempt.target_findings = [f.get("code", "unknown") for f in findings[:5]]

            try:
                if strategy == CorrectionStrategy.SKIP:
                    attempt.success = True
                    attempt.result_summary = "All findings are info-level; no correction needed"
                    result.attempts.append(attempt)
                    result.success = True
                    result.final_code = current_code
                    break

                # Build correction prompt
                correction_prompt = self._build_correction_prompt(
                    current_code, findings, strategy, original_prompt
                )

                # Generate corrected code
                if self.generator_fn:
                    corrected_code = self.generator_fn(correction_prompt)
                else:
                    # Fallback: apply deterministic patches
                    corrected_code = self._apply_deterministic_patches(
                        current_code, findings, strategy
                    )

                # Validate corrected code
                if self.validator_fn:
                    validation = self.validator_fn(corrected_code)
                    new_passed = validation.get("passed", False) or validation.get("p0_passed", False)
                    new_findings = validation.get("findings", [])
                else:
                    # Fallback: basic syntax check
                    new_passed, new_findings = self._basic_validate(corrected_code)

                if new_passed:
                    attempt.success = True
                    attempt.result_summary = f"Correction succeeded on attempt {attempt_num + 1}"
                    result.attempts.append(attempt)
                    result.success = True
                    result.final_code = corrected_code
                    break
                else:
                    attempt.success = False
                    attempt.result_summary = f"Correction attempt {attempt_num + 1} produced {len(new_findings)} remaining findings"
                    current_code = corrected_code
                    findings = new_findings

            except Exception as exc:
                attempt.success = False
                attempt.error = f"{exc.__class__.__name__}: {str(exc)[:200]}"
                attempt.result_summary = f"Exception during correction attempt {attempt_num + 1}"

            result.attempts.append(attempt)

        # Finalize
        result.total_attempts = len(result.attempts)
        result.completed_at = datetime.datetime.utcnow().isoformat() + "Z"
        result.exhausted = not result.success and result.total_attempts >= self.max_attempts
        result.remaining_findings = findings if not result.success else []

        if not result.success:
            result.final_code = current_code

        # Forensic logging
        self._log_correction(result)

        return result

    def _build_correction_prompt(
        self,
        code: str,
        findings: List[Dict[str, Any]],
        strategy: CorrectionStrategy,
        original_prompt: str,
    ) -> str:
        """Build a targeted correction prompt based on strategy and findings."""
        findings_text = "\n".join(
            f"  - [{f.get('severity', 'medium').upper()}] {f.get('category', 'UNKNOWN')}: {f.get('message', 'No message')}"
            for f in findings[:10]
        )

        if strategy == CorrectionStrategy.REGENERATE:
            return f"""
The following code failed validation. Regenerate it completely.

Original prompt: {original_prompt}

Previous code had these issues:
{findings_text}

Generate corrected Python code that resolves ALL issues above.
The code must:
1. Import FastAPI and define app = FastAPI()
2. Implement GET /health returning {{"status": "ok"}}
3. Have no security vulnerabilities
4. Include proper error handling and logging
5. Include type hints and docstrings
""".strip()

        elif strategy == CorrectionStrategy.SECURITY_FIX:
            return f"""
Fix the security vulnerabilities in this code:

```python
{code}
```

Security issues found:
{findings_text}

Return the corrected code with all security issues fixed.
Do not use eval(), exec(), os.system(), or shell=True.
Do not hardcode secrets. Use environment variables.
""".strip()

        else:  # PATCH, DEPENDENCY_FIX, CONFIG_FIX
            return f"""
Patch the following code to fix these issues:

```python
{code}
```

Issues to fix:
{findings_text}

Return the patched code. Preserve existing functionality.
""".strip()

    def _apply_deterministic_patches(
        self,
        code: str,
        findings: List[Dict[str, Any]],
        strategy: CorrectionStrategy,
    ) -> str:
        """
        Apply deterministic patches without LLM when generator_fn is not available.
        This handles common patterns that can be fixed mechanically.
        """
        patched = code

        for finding in findings:
            category = finding.get("category", "")
            code_str = finding.get("code", "")

            if category == "SECURITY" and "command_injection" in code_str.lower():
                # Remove dangerous patterns
                import re
                patched = re.sub(r'os\.system\s*\([^)]*\)', '# REMOVED: os.system (security)', patched)
                patched = re.sub(r'eval\s*\([^)]*\)', '# REMOVED: eval (security)', patched)
                patched = re.sub(r'exec\s*\([^)]*\)', '# REMOVED: exec (security)', patched)

            elif category == "SMR_COMPLIANCE" and "health_endpoint" in code_str.lower():
                # Add health endpoint if missing
                if "/health" not in patched:
                    health_code = '\n\n@app.get("/health")\ndef health():\n    """Health check endpoint."""\n    return {"status": "ok"}\n'
                    patched += health_code

            elif category == "SMR_COMPLIANCE" and "error_handling" in code_str.lower():
                # Add basic try-except if missing
                if "try:" not in patched:
                    patched = patched.replace(
                        "def health():",
                        'def health():\n    """Health check."""\n    try:',
                    )

            elif category == "SMR_COMPLIANCE" and "logging" in code_str.lower():
                if "import logging" not in patched:
                    patched = "import logging\nlogger = logging.getLogger(__name__)\n\n" + patched

        return patched

    def _basic_validate(self, code: str) -> Tuple[bool, List[Dict[str, Any]]]:
        """Basic validation when no validator_fn is provided."""
        import ast
        findings = []
        try:
            ast.parse(code)
        except SyntaxError as e:
            findings.append({
                "category": "SYNTAX",
                "code": "E-P7-SYNTAX",
                "severity": "critical",
                "message": str(e),
            })

        passed = len(findings) == 0
        return passed, findings

    def _log_correction(self, result: CorrectionResult) -> None:
        """Write forensic audit log entry for the correction process."""
        try:
            FORENSIC_DIR.mkdir(parents=True, exist_ok=True)
            log_entry = {
                "correction_id": result.correction_id,
                "started_at": result.started_at,
                "completed_at": result.completed_at,
                "success": result.success,
                "total_attempts": result.total_attempts,
                "max_attempts": result.max_attempts,
                "exhausted": result.exhausted,
                "attempts_summary": [
                    {
                        "attempt": a.attempt_number,
                        "strategy": a.strategy.value,
                        "success": a.success,
                        "backoff": a.backoff_seconds,
                    }
                    for a in result.attempts
                ],
            }
            with open(CORRECTION_LOG, "a", encoding="utf-8") as f:
                f.write(json.dumps(log_entry, default=str) + "\n")
        except Exception:
            pass  # Never let logging block the pipeline


# ---------------------------------------------------------------------------
# Functional Interface (for pipeline integration)
# ---------------------------------------------------------------------------

def run_p7_correction(
    original_code: str,
    p0_decision: Dict[str, Any],
    original_prompt: str = "",
    generator_fn: Optional[Callable] = None,
    validator_fn: Optional[Callable] = None,
    max_attempts: int = MAX_CORRECTION_ATTEMPTS,
) -> Dict[str, Any]:
    """
    Functional interface for P7 correction, compatible with the iteration pipeline.
    
    Called when P0 gate is BLOCKED. Attempts to correct the generated code
    using bounded retries with exponential backoff.
    
    Returns a dict with correction results.
    """
    engine = P7CorrectionEngine(
        generator_fn=generator_fn,
        validator_fn=validator_fn,
        max_attempts=max_attempts,
    )
    result = engine.correct(
        original_code=original_code,
        p0_decision=p0_decision,
        original_prompt=original_prompt,
    )
    return result.to_dict()


# ---------------------------------------------------------------------------
# CLI / Debug Entrypoint
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    # Example: correct a code sample with known issues
    bad_code = '''
from fastapi import FastAPI
import os

app = FastAPI()

# Security vulnerability: hardcoded secret
API_KEY = "sk-secret-key-12345"

# Command injection vulnerability
os.system("echo hello")

@app.get("/")
def root():
    return {"hello": "world"}
'''

    mock_p0_decision = {
        "p0_passed": False,
        "findings": [
            {"category": "SECURITY", "code": "E-WB-SEC-COMMAND_", "severity": "critical", "message": "Command injection: os.system"},
            {"category": "SECURITY", "code": "E-WB-SEC-HARDCODE", "severity": "high", "message": "Hardcoded secret"},
            {"category": "SMR_COMPLIANCE", "code": "E-WB-SMR-HEALTH_ENDP", "severity": "medium", "message": "Health endpoint missing"},
        ],
    }

    result = run_p7_correction(
        original_code=bad_code,
        p0_decision=mock_p0_decision,
        original_prompt="Generate a FastAPI application",
    )

    print(json.dumps(result, indent=2))
    print(f"\n✅ P7 Correction: {'SUCCESS' if result['success'] else 'EXHAUSTED'}")
    print(f"   Attempts: {result['total_attempts']}/{result['max_attempts']}")
