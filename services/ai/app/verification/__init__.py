"""Verification layer — extracts numeric tokens from LLM output and confirms
each is grounded in a tool result. See PRD §6.3.

Phase 0 ships the contract (number_verifier signature). Phase 2 lands the real
implementation alongside the chat chain.
"""

from app.verification.number_verifier import VerificationResult, verify_numbers_in_response

__all__ = ["VerificationResult", "verify_numbers_in_response"]
