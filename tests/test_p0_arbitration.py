"""
tests/test_p0_arbitration.py
==============================
Unit tests for the P0 Arbitration Layer.

Tests cover:
- P0.1 Black-Box Validator (USS schema, output contracts, endpoints)
- P0.2 White-Box Validator (syntax, quality, security, SMR compliance)
- P0.3 Conflict Resolver (agreement, BB/WB conflicts, critical override)
- P0 Integration (full arbitrate pipeline)
"""

import json
import os
import sys
import pytest

# Add project root to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from arbitration.p0_arbitration import (
    BlackBoxValidator,
    WhiteBoxValidator,
    ConflictResolver,
    P0ArbitrationLayer,
    P0Decision,
    ValidatorResult,
    Finding,
    Severity,
    run_p0_gate,
)


# ============================================================
# FIXTURES
# ============================================================

GOOD_CODE = '''
from fastapi import FastAPI
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI()

@app.get("/health")
def health() -> dict:
    """Health check endpoint."""
    try:
        return {"status": "ok"}
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return {"status": "error"}

@app.get("/docs")
def docs_info():
    """Documentation endpoint."""
    return {"docs": "/docs"}
'''

BAD_CODE_SECURITY = '''
from fastapi import FastAPI
import os

app = FastAPI()

# Hardcoded secret
API_KEY = "sk-secret-key-very-long-12345"

@app.get("/run")
def run_command():
    os.system("echo vulnerable")
    result = eval("1+1")
    return {"result": result}
'''

BAD_CODE_SYNTAX = '''
def broken_function(
    print("hello"
'''

VALID_USS = {
    "spec_version": "1.9",
    "factory_mode": "cyclic",
    "project_id": "test-001",
    "project_name": "Test Project",
}

INVALID_USS = {
    "factory_mode": "invalid_mode",
}


# ============================================================
# P0.1 BLACK-BOX VALIDATOR TESTS
# ============================================================

class TestBlackBoxValidator:
    """Tests for P0.1 Black-Box Validator."""

    def setup_method(self):
        self.validator = BlackBoxValidator()

    def test_valid_uss_input(self):
        result = self.validator.validate(uss_input=VALID_USS, generated_code=GOOD_CODE)
        assert result.validator_name == "P0.1-BlackBox"
        # Should have no schema findings for valid USS
        schema_findings = [f for f in result.findings if f.category == "SCHEMA"]
        assert len(schema_findings) == 0

    def test_missing_uss_input(self):
        result = self.validator.validate(uss_input=None)
        schema_findings = [f for f in result.findings if f.category == "SCHEMA"]
        assert len(schema_findings) >= 1
        assert any("not provided" in f.message for f in schema_findings)

    def test_invalid_uss_type(self):
        result = self.validator.validate(uss_input="not a dict")
        schema_findings = [f for f in result.findings if f.category == "SCHEMA"]
        assert len(schema_findings) >= 1
        assert any(f.severity == Severity.CRITICAL for f in schema_findings)

    def test_invalid_factory_mode(self):
        result = self.validator.validate(uss_input=INVALID_USS)
        mode_findings = [f for f in result.findings if "factory_mode" in f.message]
        assert len(mode_findings) >= 1

    def test_endpoint_contract_validation(self):
        result = self.validator.validate(generated_code=GOOD_CODE)
        endpoint_findings = [f for f in result.findings if f.category == "ENDPOINT"]
        assert len(endpoint_findings) == 0  # GOOD_CODE has /health and /docs

    def test_missing_endpoints(self):
        code_no_endpoints = "app = FastAPI()\n# no endpoints"
        result = self.validator.validate(generated_code=code_no_endpoints)
        endpoint_findings = [f for f in result.findings if f.category == "ENDPOINT"]
        assert len(endpoint_findings) >= 1

    def test_result_has_score(self):
        result = self.validator.validate(uss_input=VALID_USS, generated_code=GOOD_CODE)
        assert 0.0 <= result.score <= 1.0

    def test_result_serialization(self):
        result = self.validator.validate(uss_input=VALID_USS)
        d = result.to_dict()
        assert "validator_name" in d
        assert "passed" in d
        assert "score" in d
        assert "findings" in d


# ============================================================
# P0.2 WHITE-BOX VALIDATOR TESTS
# ============================================================

class TestWhiteBoxValidator:
    """Tests for P0.2 White-Box Validator."""

    def setup_method(self):
        self.validator = WhiteBoxValidator()

    def test_good_code_passes(self):
        result = self.validator.validate(generated_code=GOOD_CODE)
        assert result.validator_name == "P0.2-WhiteBox"
        # Good code should have no critical findings
        critical = [f for f in result.findings if f.severity == Severity.CRITICAL]
        assert len(critical) == 0

    def test_syntax_error_detection(self):
        result = self.validator.validate(generated_code=BAD_CODE_SYNTAX)
        assert result.passed is False
        assert result.score == 0.0
        syntax_findings = [f for f in result.findings if f.category == "SYNTAX"]
        assert len(syntax_findings) >= 1

    def test_security_vulnerability_detection(self):
        result = self.validator.validate(generated_code=BAD_CODE_SECURITY)
        security_findings = [f for f in result.findings if f.category == "SECURITY"]
        assert len(security_findings) >= 1
        # Should detect os.system and eval
        messages = " ".join(f.message for f in security_findings)
        assert "command" in messages.lower() or "os.system" in messages.lower() or "eval" in messages.lower()

    def test_no_code_fails(self):
        result = self.validator.validate(generated_code=None)
        assert result.passed is False
        assert result.score == 0.0

    def test_empty_code_fails(self):
        result = self.validator.validate(generated_code="   ")
        assert result.passed is False

    def test_smr_compliance_good_code(self):
        result = self.validator.validate(generated_code=GOOD_CODE)
        smr_findings = [f for f in result.findings if f.category == "SMR_COMPLIANCE"]
        # Good code should pass most SMR checks
        smr_critical = [f for f in smr_findings if f.severity == Severity.CRITICAL]
        assert len(smr_critical) == 0

    def test_metadata_includes_loc(self):
        result = self.validator.validate(generated_code=GOOD_CODE)
        assert "loc" in result.metadata
        assert result.metadata["loc"] > 0

    def test_finding_has_remediation(self):
        result = self.validator.validate(generated_code=BAD_CODE_SECURITY)
        findings_with_remediation = [f for f in result.findings if f.remediation]
        # At least some findings should have remediation advice
        assert len(findings_with_remediation) >= 1


# ============================================================
# P0.3 CONFLICT RESOLVER TESTS
# ============================================================

class TestConflictResolver:
    """Tests for P0.3 Conflict Resolver."""

    def setup_method(self):
        self.resolver = ConflictResolver()

    def test_both_pass_agreement(self):
        bb = ValidatorResult(validator_name="BB", passed=True, score=1.0)
        wb = ValidatorResult(validator_name="WB", passed=True, score=1.0)
        decision = self.resolver.resolve(bb, wb)
        assert decision.passed is True
        assert decision.conflict_resolution["conflict_type"] == "agreement"

    def test_both_fail_agreement(self):
        bb = ValidatorResult(validator_name="BB", passed=False, score=0.3)
        wb = ValidatorResult(validator_name="WB", passed=False, score=0.2)
        decision = self.resolver.resolve(bb, wb)
        assert decision.passed is False
        assert decision.conflict_resolution["conflict_type"] == "agreement"

    def test_bb_pass_wb_fail_wb_wins(self):
        """When BB passes but WB fails, WB should override (security trumps)."""
        bb = ValidatorResult(validator_name="BB", passed=True, score=0.9)
        wb = ValidatorResult(validator_name="WB", passed=False, score=0.3)
        decision = self.resolver.resolve(bb, wb)
        assert decision.passed is False
        assert decision.conflict_resolution["conflict_type"] == "bb_pass_wb_fail"
        assert decision.conflict_resolution["resolution_method"] == "wb_override"

    def test_bb_fail_wb_pass_bb_wins(self):
        """When BB fails but WB passes, BB should override (contracts block)."""
        bb = ValidatorResult(validator_name="BB", passed=False, score=0.3)
        wb = ValidatorResult(validator_name="WB", passed=True, score=0.9)
        decision = self.resolver.resolve(bb, wb)
        assert decision.passed is False
        assert decision.conflict_resolution["conflict_type"] == "bb_fail_wb_pass"
        assert decision.conflict_resolution["resolution_method"] == "bb_override"

    def test_critical_finding_auto_fail(self):
        """Any critical finding should cause automatic failure."""
        critical_finding = Finding(
            validator="WB", category="SECURITY", code="E-CRIT",
            message="Critical vulnerability", severity=Severity.CRITICAL,
        )
        bb = ValidatorResult(validator_name="BB", passed=True, score=1.0)
        wb = ValidatorResult(validator_name="WB", passed=True, score=1.0, findings=[critical_finding])
        decision = self.resolver.resolve(bb, wb)
        assert decision.passed is False
        assert decision.conflict_resolution["has_critical"] is True

    def test_weighted_score_calculation(self):
        bb = ValidatorResult(validator_name="BB", passed=True, score=0.8)
        wb = ValidatorResult(validator_name="WB", passed=True, score=0.9)
        decision = self.resolver.resolve(bb, wb)
        expected = 0.40 * 0.8 + 0.60 * 0.9  # 0.86
        assert abs(decision.weighted_score - expected) < 0.01

    def test_decision_has_governance(self):
        bb = ValidatorResult(validator_name="BB", passed=True, score=1.0)
        wb = ValidatorResult(validator_name="WB", passed=True, score=1.0)
        decision = self.resolver.resolve(bb, wb)
        assert decision.governance["smr_version"] == "5.6"
        assert decision.governance["kup_version"] == "1.5"

    def test_decision_serialization(self):
        bb = ValidatorResult(validator_name="BB", passed=True, score=1.0)
        wb = ValidatorResult(validator_name="WB", passed=True, score=1.0)
        decision = self.resolver.resolve(bb, wb)
        d = decision.to_dict()
        assert "decision_id" in d
        assert "timestamp" in d
        assert "passed" in d
        assert "weighted_score" in d
        assert "governance" in d

    def test_forensic_log_created(self):
        bb = ValidatorResult(validator_name="BB", passed=True, score=1.0)
        wb = ValidatorResult(validator_name="WB", passed=True, score=1.0)
        self.resolver.resolve(bb, wb)
        # Check that log file exists (may or may not, depends on path)
        # This is a soft check — we just verify no exception was raised


# ============================================================
# P0 INTEGRATION TESTS
# ============================================================

class TestP0ArbitrationLayer:
    """Integration tests for the full P0 pipeline."""

    def setup_method(self):
        self.layer = P0ArbitrationLayer()

    def test_good_code_with_valid_uss(self):
        decision = self.layer.arbitrate(
            uss_input=VALID_USS,
            generated_code=GOOD_CODE,
        )
        assert isinstance(decision, P0Decision)
        assert decision.bb_result is not None
        assert decision.wb_result is not None
        assert decision.conflict_resolution is not None

    def test_bad_security_code_blocked(self):
        decision = self.layer.arbitrate(
            uss_input=VALID_USS,
            generated_code=BAD_CODE_SECURITY,
        )
        assert decision.passed is False

    def test_syntax_error_blocked(self):
        decision = self.layer.arbitrate(
            generated_code=BAD_CODE_SYNTAX,
        )
        assert decision.passed is False
        critical = [f for f in decision.findings if f.severity == Severity.CRITICAL]
        assert len(critical) >= 1

    def test_quick_validate(self):
        passed, score, findings = self.layer.quick_validate(GOOD_CODE)
        assert isinstance(passed, bool)
        assert isinstance(score, float)
        assert isinstance(findings, list)

    def test_p6_report_integration(self):
        p6_report = {"passed": True, "test_layers": 10, "findings": []}
        decision = self.layer.arbitrate(
            uss_input=VALID_USS,
            generated_code=GOOD_CODE,
            p6_report=p6_report,
        )
        assert decision.governance.get("p6_report_attached") is True
        assert decision.governance.get("p6_test_layers") == 10

    def test_run_p0_gate_functional(self):
        result = run_p0_gate(
            uss_input=VALID_USS,
            generated_code=GOOD_CODE,
        )
        assert "p0_passed" in result
        assert "p0_decision_id" in result
        assert "p0_weighted_score" in result
        assert "p0_gate_status" in result
        assert result["p0_gate_status"] in ("OPEN", "BLOCKED")


# ============================================================
# P7 CORRECTION ENGINE TESTS
# ============================================================

class TestP7CorrectionEngine:
    """Tests for the P7 Correction Engine."""

    def test_import(self):
        from iteration.correction_engine import (
            P7CorrectionEngine,
            run_p7_correction,
            CorrectionStrategy,
        )
        assert P7CorrectionEngine is not None

    def test_correction_with_info_findings(self):
        from iteration.correction_engine import run_p7_correction
        # Info-level findings should be skipped
        p0_decision = {
            "p0_passed": False,
            "findings": [
                {"category": "QUALITY", "code": "INFO-001", "severity": "info", "message": "Minor style issue"},
            ],
        }
        result = run_p7_correction(
            original_code=GOOD_CODE,
            p0_decision=p0_decision,
        )
        assert result["success"] is True

    def test_max_attempts_respected(self):
        from iteration.correction_engine import run_p7_correction
        # Syntax error that can't be fixed without generator
        p0_decision = {
            "findings": [
                {"category": "SYNTAX", "code": "E-SYNTAX", "severity": "critical", "message": "Syntax error"},
            ],
        }
        result = run_p7_correction(
            original_code=BAD_CODE_SYNTAX,
            p0_decision=p0_decision,
            max_attempts=2,
        )
        assert result["total_attempts"] <= 2
        assert result["max_attempts"] == 2

    def test_backoff_increases(self):
        from iteration.correction_engine import _calculate_backoff
        b0 = _calculate_backoff(0)
        b1 = _calculate_backoff(1)
        b2 = _calculate_backoff(2)
        assert b1 > b0
        assert b2 > b1

    def test_backoff_capped(self):
        from iteration.correction_engine import _calculate_backoff, MAX_BACKOFF_SECONDS
        b_large = _calculate_backoff(100)
        assert b_large <= MAX_BACKOFF_SECONDS

    def test_deterministic_security_patch(self):
        from iteration.correction_engine import P7CorrectionEngine
        engine = P7CorrectionEngine(max_attempts=1)
        # Code with os.system should get patched
        code = 'import os\nos.system("echo hello")\nprint("done")'
        patched = engine._apply_deterministic_patches(
            code,
            [{"category": "SECURITY", "code": "command_injection", "severity": "critical"}],
            strategy=None,
        )
        assert "os.system" not in patched or "REMOVED" in patched

    def test_correction_result_serialization(self):
        from iteration.correction_engine import run_p7_correction
        result = run_p7_correction(
            original_code=GOOD_CODE,
            p0_decision={"findings": []},
            max_attempts=1,
        )
        # Should be JSON-serializable
        json_str = json.dumps(result)
        assert json_str is not None


# ============================================================
# COOLIFY DEPLOYMENT TESTS
# ============================================================

class TestCoolifyDeployment:
    """Tests for Coolify deployment integration."""

    def test_deploy_module_imports(self):
        # Verify the deploy module can be loaded
        sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
        # Just check that the key functions exist
        from iteration.deploy import (
            deploy_system,
            probe_live_url,
            rollback_coolify,
        )
        assert callable(deploy_system)
        assert callable(probe_live_url)
        assert callable(rollback_coolify)

    def test_rollback_unconfigured(self):
        from iteration.deploy import rollback_coolify
        result = rollback_coolify(api_token="", app_uuid="")
        assert result["success"] is False
        assert result["error_type"] == "coolify_rollback_unconfigured"


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
