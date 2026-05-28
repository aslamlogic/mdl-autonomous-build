"""
arbitration/p0_arbitration.py
==============================
P0 Arbitration Layer — ASF V2.3 Governing Brain

This module implements the three-tier arbitration gate that sits between
P6 (10-layer validation) and P7 (correction engine).  Every artifact
produced by the factory MUST pass P0 before it can reach deployment.

Architecture
------------
  P0.1  Black-Box Validator   – validates USS JSON input schemas and
                                 output artifact contracts without
                                 inspecting internal code logic.
  P0.2  White-Box Validator   – inspects code internals for quality,
                                 security vulnerabilities, and SMR v5.6
                                 compliance.
  P0.3  Conflict Resolver     – weighted voting adjudication when BB
                                 and WB disagree; forensic logging of
                                 all decisions per KUP v1.5.

Governance Frameworks
---------------------
  SMR v5.6   – System Maturity Requirements
  KUP v1.5   – Knowledge Unit Protocol
  ESPv2      – Engineering Standards Protocol v2

Usage
-----
    from arbitration.p0_arbitration import P0ArbitrationLayer

    layer = P0ArbitrationLayer()
    decision = layer.arbitrate(
        uss_input=uss_json,
        generated_code="...",
        output_manifest={...},
    )
    if decision.passed:
        # proceed to P7 / deployment
    else:
        # route to correction engine with decision.findings
"""

from __future__ import annotations

import ast
import datetime
import hashlib
import json
import os
import re
import uuid
from dataclasses import dataclass, field, asdict
from enum import Enum
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

# ---------------------------------------------------------------------------
# Optional imports — degrade gracefully if not installed yet
# ---------------------------------------------------------------------------
try:
    import jsonschema
    HAS_JSONSCHEMA = True
except ImportError:
    HAS_JSONSCHEMA = False

try:
    import yaml
    HAS_YAML = True
except ImportError:
    HAS_YAML = False


# ============================================================
# CONSTANTS & CONFIGURATION
# ============================================================

# Weight configuration for conflict resolution (sum to 1.0)
BB_WEIGHT = 0.40   # Black-box validator weight
WB_WEIGHT = 0.60   # White-box validator weight (higher because it inspects internals)

# Thresholds
PASS_THRESHOLD = 0.70          # Weighted score must exceed this to pass
MAX_COMPLEXITY_PER_FUNC = 15   # Cyclomatic complexity ceiling
MAX_LOC_PER_MODULE = 500       # Lines of code ceiling per module
SEVERITY_WEIGHTS = {"critical": 1.0, "high": 0.8, "medium": 0.5, "low": 0.2, "info": 0.0}

# Forensic log directory
FORENSIC_DIR = Path("forensic")
ARBITRATION_LOG = FORENSIC_DIR / "p0_arbitration_log.jsonl"

# USS JSON schema for input validation (P0.1)
USS_INPUT_SCHEMA = {
    "type": "object",
    "required": ["spec_version", "factory_mode"],
    "properties": {
        "spec_version": {"type": "string"},
        "factory_mode": {"type": "string", "enum": ["cyclic", "batch", "single"]},
        "project_id": {"type": "string"},
        "project_name": {"type": "string"},
        "build_targets": {
            "type": "array",
            "items": {"type": "object"},
        },
        "governance": {
            "type": "object",
            "properties": {
                "smr_version": {"type": "string"},
                "kup_version": {"type": "string"},
                "esp_version": {"type": "string"},
            },
        },
    },
}

# Required output artifact contracts
REQUIRED_OUTPUT_ARTIFACTS = [
    {"path": "main.py", "contains": ["FastAPI", "app"]},
    {"path": "requirements.txt", "exists": True},
]

REQUIRED_ENDPOINTS = ["/health", "/docs"]

# Security patterns (P0.2)
SECURITY_PATTERNS = {
    "sql_injection": [
        r"execute\s*\(\s*[\"'].*%s",
        r"execute\s*\(\s*f[\"']",
        r"\.format\s*\(.*\)\s*\)",
        r"cursor\.execute\s*\(\s*[\"'].*\+",
    ],
    "xss_vulnerability": [
        r"innerHTML\s*=",
        r"document\.write\s*\(",
        r"\.html\s*\(\s*[^)]*\+",
    ],
    "command_injection": [
        r"os\.system\s*\(",
        r"subprocess\.call\s*\(.*shell\s*=\s*True",
        r"subprocess\.Popen\s*\(.*shell\s*=\s*True",
        r"eval\s*\(",
        r"exec\s*\(",
    ],
    "hardcoded_secrets": [
        r"(?:password|secret|api_key|token)\s*=\s*[\"'][^\"']{8,}[\"']",
        r"OPENAI_API_KEY\s*=\s*[\"']sk-",
        r"GITHUB_TOKEN\s*=\s*[\"']ghp_",
    ],
    "insecure_deserialization": [
        r"pickle\.loads?\s*\(",
        r"yaml\.load\s*\([^)]*\)",  # without SafeLoader
        r"marshal\.loads?\s*\(",
    ],
}

# SMR v5.6 compliance rules
SMR_REQUIRED_PATTERNS = {
    "health_endpoint": r"@app\.(get|route)\s*\(\s*[\"']/health[\"']",
    "error_handling": r"try\s*:",
    "logging": r"(import\s+logging|from\s+logging)",
    "type_hints": r"def\s+\w+\s*\([^)]*:\s*\w+",
}


# ============================================================
# DATA CLASSES
# ============================================================

class Severity(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    INFO = "info"


@dataclass
class Finding:
    """Single validation finding from BB or WB analysis."""
    validator: str          # "BB" or "WB"
    category: str           # e.g. "SCHEMA", "SECURITY", "QUALITY"
    code: str               # e.g. "E-BB-SCHEMA-001"
    message: str
    severity: Severity = Severity.MEDIUM
    location: Optional[str] = None
    remediation: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "validator": self.validator,
            "category": self.category,
            "code": self.code,
            "message": self.message,
            "severity": self.severity.value,
            "location": self.location,
            "remediation": self.remediation,
        }


@dataclass
class ValidatorResult:
    """Result from a single validator (BB or WB)."""
    validator_name: str
    passed: bool
    score: float            # 0.0 to 1.0
    findings: List[Finding] = field(default_factory=list)
    metadata: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "validator_name": self.validator_name,
            "passed": self.passed,
            "score": self.score,
            "finding_count": len(self.findings),
            "findings": [f.to_dict() for f in self.findings],
            "metadata": self.metadata,
        }


@dataclass
class P0Decision:
    """
    Final arbitrated decision from the P0 layer.
    This is the authoritative gate decision.
    """
    decision_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    timestamp: str = field(default_factory=lambda: datetime.datetime.utcnow().isoformat() + "Z")
    passed: bool = False
    weighted_score: float = 0.0
    bb_result: Optional[ValidatorResult] = None
    wb_result: Optional[ValidatorResult] = None
    conflict_resolution: Optional[Dict[str, Any]] = None
    findings: List[Finding] = field(default_factory=list)
    governance: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "decision_id": self.decision_id,
            "timestamp": self.timestamp,
            "passed": self.passed,
            "weighted_score": round(self.weighted_score, 4),
            "bb_result": self.bb_result.to_dict() if self.bb_result else None,
            "wb_result": self.wb_result.to_dict() if self.wb_result else None,
            "conflict_resolution": self.conflict_resolution,
            "total_findings": len(self.findings),
            "critical_findings": sum(1 for f in self.findings if f.severity == Severity.CRITICAL),
            "governance": self.governance,
        }


# ============================================================
# P0.1 — BLACK-BOX VALIDATOR
# ============================================================

class BlackBoxValidator:
    """
    P0.1 Black-Box Validator
    
    Validates input/output contracts without inspecting code internals:
    - USS JSON input schema compliance
    - Output artifact contract enforcement (files, endpoints)
    - API endpoint structure validation
    """

    def validate(
        self,
        uss_input: Optional[Dict[str, Any]] = None,
        output_manifest: Optional[Dict[str, Any]] = None,
        generated_files: Optional[Dict[str, str]] = None,
        generated_code: Optional[str] = None,
    ) -> ValidatorResult:
        findings: List[Finding] = []

        # --- USS Input Schema Validation ---
        findings.extend(self._validate_uss_input(uss_input))

        # --- Output Artifact Contract ---
        findings.extend(self._validate_output_artifacts(output_manifest, generated_files))

        # --- Endpoint Contract ---
        findings.extend(self._validate_endpoint_contracts(generated_code))

        # Compute score
        critical_count = sum(1 for f in findings if f.severity == Severity.CRITICAL)
        high_count = sum(1 for f in findings if f.severity == Severity.HIGH)

        if critical_count > 0:
            score = 0.0
            passed = False
        elif high_count > 2:
            score = 0.3
            passed = False
        elif len(findings) == 0:
            score = 1.0
            passed = True
        else:
            penalty = sum(SEVERITY_WEIGHTS.get(f.severity.value, 0.0) for f in findings)
            score = max(0.0, 1.0 - (penalty * 0.1))
            passed = score >= PASS_THRESHOLD

        return ValidatorResult(
            validator_name="P0.1-BlackBox",
            passed=passed,
            score=score,
            findings=findings,
            metadata={
                "uss_input_provided": uss_input is not None,
                "output_manifest_provided": output_manifest is not None,
                "generated_files_count": len(generated_files) if generated_files else 0,
            },
        )

    def _validate_uss_input(self, uss_input: Optional[Dict[str, Any]]) -> List[Finding]:
        findings = []
        if uss_input is None:
            findings.append(Finding(
                validator="BB",
                category="SCHEMA",
                code="E-BB-SCHEMA-001",
                message="USS input not provided — cannot validate input contract",
                severity=Severity.HIGH,
                remediation="Provide USS JSON input conforming to the factory input schema",
            ))
            return findings

        if not isinstance(uss_input, dict):
            findings.append(Finding(
                validator="BB",
                category="SCHEMA",
                code="E-BB-SCHEMA-002",
                message="USS input is not a JSON object",
                severity=Severity.CRITICAL,
                remediation="USS input must be a valid JSON object",
            ))
            return findings

        # jsonschema validation if available
        if HAS_JSONSCHEMA:
            validator = jsonschema.Draft7Validator(USS_INPUT_SCHEMA)
            for error in validator.iter_errors(uss_input):
                findings.append(Finding(
                    validator="BB",
                    category="SCHEMA",
                    code="E-BB-SCHEMA-003",
                    message=f"Schema violation: {error.message}",
                    severity=Severity.HIGH,
                    location=".".join(str(p) for p in error.absolute_path) if error.absolute_path else "root",
                    remediation=f"Fix field at path: {list(error.absolute_path)}",
                ))
        else:
            # Fallback: manual required field check
            for req_field in ["spec_version", "factory_mode"]:
                if req_field not in uss_input:
                    findings.append(Finding(
                        validator="BB",
                        category="SCHEMA",
                        code="E-BB-SCHEMA-004",
                        message=f"Required field missing: {req_field}",
                        severity=Severity.HIGH,
                        remediation=f"Add '{req_field}' to USS input",
                    ))

        # Validate factory_mode enum
        mode = uss_input.get("factory_mode")
        if mode and mode not in ("cyclic", "batch", "single"):
            findings.append(Finding(
                validator="BB",
                category="SCHEMA",
                code="E-BB-SCHEMA-005",
                message=f"Invalid factory_mode: {mode}. Must be cyclic|batch|single",
                severity=Severity.HIGH,
            ))

        return findings

    def _validate_output_artifacts(
        self,
        output_manifest: Optional[Dict[str, Any]],
        generated_files: Optional[Dict[str, str]],
    ) -> List[Finding]:
        findings = []
        if generated_files is None:
            generated_files = {}

        for artifact in REQUIRED_OUTPUT_ARTIFACTS:
            path = artifact["path"]
            if path not in generated_files and not os.path.exists(path):
                findings.append(Finding(
                    validator="BB",
                    category="CONTRACT",
                    code="E-BB-CONTRACT-001",
                    message=f"Required output artifact missing: {path}",
                    severity=Severity.HIGH,
                    remediation=f"Ensure {path} is generated by the factory",
                ))
                continue

            content = generated_files.get(path, "")
            if not content and os.path.exists(path):
                try:
                    content = Path(path).read_text(encoding="utf-8")
                except Exception:
                    pass

            required_tokens = artifact.get("contains", [])
            for token in required_tokens:
                if token not in content:
                    findings.append(Finding(
                        validator="BB",
                        category="CONTRACT",
                        code="E-BB-CONTRACT-002",
                        message=f"Artifact {path} missing required token: {token}",
                        severity=Severity.MEDIUM,
                        remediation=f"Ensure {path} contains '{token}'",
                    ))

        return findings

    def _validate_endpoint_contracts(self, generated_code: Optional[str]) -> List[Finding]:
        findings = []
        if not generated_code:
            return findings

        for endpoint in REQUIRED_ENDPOINTS:
            if endpoint not in generated_code:
                findings.append(Finding(
                    validator="BB",
                    category="ENDPOINT",
                    code="E-BB-ENDPOINT-001",
                    message=f"Required endpoint not found in generated code: {endpoint}",
                    severity=Severity.MEDIUM,
                    remediation=f"Add {endpoint} endpoint to the generated application",
                ))

        return findings


# ============================================================
# P0.2 — WHITE-BOX VALIDATOR
# ============================================================

class WhiteBoxValidator:
    """
    P0.2 White-Box Validator
    
    Inspects code internals:
    - Code quality (complexity, maintainability, syntax)
    - Security scanning (SQL injection, XSS, command injection, etc.)
    - SMR v5.6 compliance verification
    - Static analysis integration
    """

    def validate(self, generated_code: Optional[str] = None) -> ValidatorResult:
        findings: List[Finding] = []

        if not generated_code or not generated_code.strip():
            findings.append(Finding(
                validator="WB",
                category="QUALITY",
                code="E-WB-QUALITY-001",
                message="No code provided for white-box analysis",
                severity=Severity.CRITICAL,
                remediation="Provide generated code for validation",
            ))
            return ValidatorResult(
                validator_name="P0.2-WhiteBox",
                passed=False,
                score=0.0,
                findings=findings,
            )

        # --- Syntax Validation ---
        findings.extend(self._validate_syntax(generated_code))

        # --- Code Quality ---
        findings.extend(self._validate_quality(generated_code))

        # --- Security Scanning ---
        findings.extend(self._validate_security(generated_code))

        # --- SMR v5.6 Compliance ---
        findings.extend(self._validate_smr_compliance(generated_code))

        # Compute score
        critical_count = sum(1 for f in findings if f.severity == Severity.CRITICAL)
        if critical_count > 0:
            score = 0.0
            passed = False
        else:
            penalty = sum(SEVERITY_WEIGHTS.get(f.severity.value, 0.0) for f in findings)
            score = max(0.0, 1.0 - (penalty * 0.08))
            passed = score >= PASS_THRESHOLD

        return ValidatorResult(
            validator_name="P0.2-WhiteBox",
            passed=passed,
            score=score,
            findings=findings,
            metadata={
                "loc": len(generated_code.splitlines()),
                "security_patterns_checked": len(SECURITY_PATTERNS),
                "smr_rules_checked": len(SMR_REQUIRED_PATTERNS),
            },
        )

    def _validate_syntax(self, code: str) -> List[Finding]:
        findings = []
        try:
            ast.parse(code)
        except SyntaxError as e:
            findings.append(Finding(
                validator="WB",
                category="SYNTAX",
                code="E-WB-SYNTAX-001",
                message=f"Python syntax error: {e.msg}",
                severity=Severity.CRITICAL,
                location=f"line {e.lineno}" if e.lineno else None,
                remediation="Fix the syntax error before proceeding",
            ))
        return findings

    def _validate_quality(self, code: str) -> List[Finding]:
        findings = []
        lines = code.splitlines()

        # LOC check
        if len(lines) > MAX_LOC_PER_MODULE:
            findings.append(Finding(
                validator="WB",
                category="QUALITY",
                code="E-WB-QUALITY-002",
                message=f"Module exceeds {MAX_LOC_PER_MODULE} LOC ({len(lines)} lines)",
                severity=Severity.LOW,
                remediation="Consider splitting into sub-modules",
            ))

        # Complexity analysis via AST
        try:
            tree = ast.parse(code)
            for node in ast.walk(tree):
                if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    complexity = self._estimate_complexity(node)
                    if complexity > MAX_COMPLEXITY_PER_FUNC:
                        findings.append(Finding(
                            validator="WB",
                            category="QUALITY",
                            code="E-WB-QUALITY-003",
                            message=f"Function '{node.name}' has estimated complexity {complexity} (max {MAX_COMPLEXITY_PER_FUNC})",
                            severity=Severity.MEDIUM,
                            location=f"line {node.lineno}",
                            remediation=f"Refactor '{node.name}' to reduce cyclomatic complexity",
                        ))

                    # Check for missing docstrings
                    if not ast.get_docstring(node):
                        findings.append(Finding(
                            validator="WB",
                            category="QUALITY",
                            code="E-WB-QUALITY-004",
                            message=f"Function '{node.name}' missing docstring",
                            severity=Severity.INFO,
                            location=f"line {node.lineno}",
                        ))
        except SyntaxError:
            pass  # Already caught in syntax validation

        return findings

    def _estimate_complexity(self, node: ast.AST) -> int:
        """Estimate cyclomatic complexity of a function node."""
        complexity = 1
        for child in ast.walk(node):
            if isinstance(child, (ast.If, ast.While, ast.For, ast.AsyncFor)):
                complexity += 1
            elif isinstance(child, ast.ExceptHandler):
                complexity += 1
            elif isinstance(child, ast.BoolOp):
                complexity += len(child.values) - 1
            elif isinstance(child, (ast.Assert, ast.With, ast.AsyncWith)):
                complexity += 1
        return complexity

    def _validate_security(self, code: str) -> List[Finding]:
        findings = []
        for vuln_category, patterns in SECURITY_PATTERNS.items():
            for pattern in patterns:
                matches = list(re.finditer(pattern, code, re.IGNORECASE))
                for match in matches:
                    line_num = code[:match.start()].count('\n') + 1
                    findings.append(Finding(
                        validator="WB",
                        category="SECURITY",
                        code=f"E-WB-SEC-{vuln_category.upper()[:8]}",
                        message=f"Potential {vuln_category.replace('_', ' ')}: {match.group()[:80]}",
                        severity=Severity.CRITICAL if vuln_category in ("sql_injection", "command_injection") else Severity.HIGH,
                        location=f"line {line_num}",
                        remediation=f"Review and remediate {vuln_category.replace('_', ' ')} vulnerability",
                    ))
        return findings

    def _validate_smr_compliance(self, code: str) -> List[Finding]:
        findings = []
        for rule_name, pattern in SMR_REQUIRED_PATTERNS.items():
            if not re.search(pattern, code):
                findings.append(Finding(
                    validator="WB",
                    category="SMR_COMPLIANCE",
                    code=f"E-WB-SMR-{rule_name.upper()[:12]}",
                    message=f"SMR v5.6 compliance gap: {rule_name.replace('_', ' ')} not detected",
                    severity=Severity.MEDIUM,
                    remediation=f"Add {rule_name.replace('_', ' ')} to satisfy SMR v5.6 requirements",
                ))
        return findings


# ============================================================
# P0.3 — CONFLICT RESOLVER
# ============================================================

class ConflictResolver:
    """
    P0.3 Conflict Resolver
    
    Implements weighted voting adjudication between Black-Box (BB)
    and White-Box (WB) validator results.
    
    Adjudication Rules:
    1. If both agree (pass/pass or fail/fail) → use combined result
    2. If BB passes but WB fails → WB wins (security/quality trumps contract)
    3. If BB fails but WB passes → BB wins (contract violations are blocking)
    4. Weighted score = BB_WEIGHT * bb_score + WB_WEIGHT * wb_score
    5. Any CRITICAL finding from either → automatic FAIL regardless of score
    
    All decisions are forensically logged per KUP v1.5.
    """

    def resolve(
        self,
        bb_result: ValidatorResult,
        wb_result: ValidatorResult,
    ) -> P0Decision:
        # Merge all findings
        all_findings = bb_result.findings + wb_result.findings

        # Check for any critical findings — automatic fail
        has_critical = any(f.severity == Severity.CRITICAL for f in all_findings)

        # Weighted score
        weighted_score = (BB_WEIGHT * bb_result.score) + (WB_WEIGHT * wb_result.score)

        # Determine conflict type
        if bb_result.passed == wb_result.passed:
            conflict_type = "agreement"
            resolution_method = "unanimous"
        elif bb_result.passed and not wb_result.passed:
            conflict_type = "bb_pass_wb_fail"
            resolution_method = "wb_override"  # WB wins — security/quality trumps
        else:
            conflict_type = "bb_fail_wb_pass"
            resolution_method = "bb_override"  # BB wins — contract violations block

        # Final decision
        if has_critical:
            passed = False
            resolution_note = "BLOCKED: Critical finding(s) detected — automatic fail"
        elif conflict_type == "agreement":
            passed = bb_result.passed and wb_result.passed and weighted_score >= PASS_THRESHOLD
            resolution_note = "Both validators agree"
        elif conflict_type == "bb_pass_wb_fail":
            passed = False
            resolution_note = "WB override: white-box failures (security/quality) block despite BB pass"
        elif conflict_type == "bb_fail_wb_pass":
            passed = False
            resolution_note = "BB override: contract violations block despite WB pass"
        else:
            passed = weighted_score >= PASS_THRESHOLD
            resolution_note = "Resolved by weighted score"

        conflict_resolution = {
            "conflict_type": conflict_type,
            "resolution_method": resolution_method,
            "resolution_note": resolution_note,
            "bb_weight": BB_WEIGHT,
            "wb_weight": WB_WEIGHT,
            "bb_score": round(bb_result.score, 4),
            "wb_score": round(wb_result.score, 4),
            "weighted_score": round(weighted_score, 4),
            "pass_threshold": PASS_THRESHOLD,
            "has_critical": has_critical,
            "critical_count": sum(1 for f in all_findings if f.severity == Severity.CRITICAL),
        }

        decision = P0Decision(
            passed=passed,
            weighted_score=weighted_score,
            bb_result=bb_result,
            wb_result=wb_result,
            conflict_resolution=conflict_resolution,
            findings=all_findings,
            governance={
                "smr_version": "5.6",
                "kup_version": "1.5",
                "esp_version": "2.0",
                "arbitration_layer": "P0",
                "decision_framework": "weighted_voting_with_overrides",
            },
        )

        # Forensic logging
        self._log_decision(decision)

        return decision

    def _log_decision(self, decision: P0Decision) -> None:
        """Write forensic audit log entry per KUP v1.5."""
        try:
            FORENSIC_DIR.mkdir(parents=True, exist_ok=True)
            log_entry = {
                "decision_id": decision.decision_id,
                "timestamp": decision.timestamp,
                "passed": decision.passed,
                "weighted_score": round(decision.weighted_score, 4),
                "conflict_resolution": decision.conflict_resolution,
                "finding_count": len(decision.findings),
                "critical_count": sum(1 for f in decision.findings if f.severity == Severity.CRITICAL),
                "bb_passed": decision.bb_result.passed if decision.bb_result else None,
                "wb_passed": decision.wb_result.passed if decision.wb_result else None,
                "governance": decision.governance,
                "findings_summary": [
                    {"code": f.code, "severity": f.severity.value, "category": f.category}
                    for f in decision.findings
                ],
            }
            with open(ARBITRATION_LOG, "a", encoding="utf-8") as f:
                f.write(json.dumps(log_entry, default=str) + "\n")
        except Exception:
            pass  # Never let logging failure block the pipeline


# ============================================================
# P0 ARBITRATION LAYER — MAIN ORCHESTRATOR
# ============================================================

class P0ArbitrationLayer:
    """
    Main orchestrator for the P0 Arbitration Layer.
    
    Coordinates P0.1 (BB), P0.2 (WB), and P0.3 (Conflict Resolver)
    to produce a single authoritative gate decision.
    
    Integration Points:
    - Hooks into P6 (10-layer validation) output
    - Gates P7 (correction engine) entry
    - Logs all decisions to forensic audit trail
    """

    def __init__(self):
        self.bb_validator = BlackBoxValidator()
        self.wb_validator = WhiteBoxValidator()
        self.conflict_resolver = ConflictResolver()

    def arbitrate(
        self,
        uss_input: Optional[Dict[str, Any]] = None,
        generated_code: Optional[str] = None,
        output_manifest: Optional[Dict[str, Any]] = None,
        generated_files: Optional[Dict[str, str]] = None,
        p6_report: Optional[Dict[str, Any]] = None,
    ) -> P0Decision:
        """
        Run the full P0 arbitration pipeline.

        Parameters
        ----------
        uss_input : dict
            The USS JSON specification that was fed into the factory.
        generated_code : str
            The main generated Python code to validate.
        output_manifest : dict
            Manifest of expected output artifacts.
        generated_files : dict
            Mapping of filename → content for generated files.
        p6_report : dict
            Output from the P6 10-layer validation (for context).

        Returns
        -------
        P0Decision
            The authoritative gate decision with full forensic trail.
        """
        # P0.1 — Black-Box Validation
        bb_result = self.bb_validator.validate(
            uss_input=uss_input,
            output_manifest=output_manifest,
            generated_files=generated_files,
            generated_code=generated_code,
        )

        # P0.2 — White-Box Validation
        wb_result = self.wb_validator.validate(generated_code=generated_code)

        # P0.3 — Conflict Resolution & Adjudication
        decision = self.conflict_resolver.resolve(bb_result, wb_result)

        # Attach P6 context if available
        if p6_report:
            decision.governance["p6_report_attached"] = True
            decision.governance["p6_passed"] = p6_report.get("passed", None)
            decision.governance["p6_test_layers"] = p6_report.get("test_layers", None)

        return decision

    def quick_validate(self, code: str) -> Tuple[bool, float, List[Dict[str, Any]]]:
        """
        Convenience method for quick pass/fail check.
        Returns (passed, score, findings_list).
        """
        decision = self.arbitrate(generated_code=code)
        return (
            decision.passed,
            decision.weighted_score,
            [f.to_dict() for f in decision.findings],
        )


# ============================================================
# P6 INTEGRATION BRIDGE
# ============================================================

def run_p0_gate(
    uss_input: Optional[Dict[str, Any]] = None,
    generated_code: Optional[str] = None,
    output_manifest: Optional[Dict[str, Any]] = None,
    generated_files: Optional[Dict[str, str]] = None,
    p6_report: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Functional interface for integrating P0 into the iteration pipeline.
    Called after P6 validation, before P7 correction engine.

    Returns a dict compatible with the existing evaluator result format.
    """
    layer = P0ArbitrationLayer()
    decision = layer.arbitrate(
        uss_input=uss_input,
        generated_code=generated_code,
        output_manifest=output_manifest,
        generated_files=generated_files,
        p6_report=p6_report,
    )

    return {
        "p0_passed": decision.passed,
        "p0_decision_id": decision.decision_id,
        "p0_weighted_score": round(decision.weighted_score, 4),
        "p0_findings_count": len(decision.findings),
        "p0_critical_count": sum(1 for f in decision.findings if f.severity == Severity.CRITICAL),
        "p0_decision": decision.to_dict(),
        "p0_gate_status": "OPEN" if decision.passed else "BLOCKED",
    }


# ============================================================
# CLI / DEBUG ENTRYPOINT
# ============================================================

if __name__ == "__main__":
    # Example: validate a sample generated code
    sample_code = '''
from fastapi import FastAPI
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI()

@app.get("/health")
def health() -> dict:
    """Health check endpoint."""
    return {"status": "ok"}

@app.get("/docs")
def docs_redirect():
    """Redirect to docs."""
    return {"docs": "/docs"}
'''

    sample_uss = {
        "spec_version": "1.9",
        "factory_mode": "cyclic",
        "project_id": "test-project",
        "project_name": "Test Project",
    }

    layer = P0ArbitrationLayer()
    decision = layer.arbitrate(
        uss_input=sample_uss,
        generated_code=sample_code,
    )

    print(json.dumps(decision.to_dict(), indent=2))
    print(f"\n✅ P0 Gate: {'OPEN' if decision.passed else 'BLOCKED'}")
    print(f"   Score: {decision.weighted_score:.2%}")
    print(f"   Findings: {len(decision.findings)}")
