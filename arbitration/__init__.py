"""
ASF V2.3 - P0 Arbitration Layer
================================
Governing brain of the Autonomous Software Factory.
Prevents unsafe operations and maintains forensic traceability
per SMR v5.6, KUP v1.5, and ESPv2 governance frameworks.

Components:
  P0.1 - Black-Box Validator  (input/output contract validation)
  P0.2 - White-Box Validator  (code quality, security, SMR compliance)
  P0.3 - Conflict Resolver    (BB/WB adjudication via weighted voting)
"""
from arbitration.p0_arbitration import P0ArbitrationLayer, P0Decision

__all__ = ["P0ArbitrationLayer", "P0Decision"]
