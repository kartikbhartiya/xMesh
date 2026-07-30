import hashlib
import hmac
import uuid
import datetime
from sqlalchemy.orm import Session
from app.config import settings
from app.models.models import Receipt, Transaction

class ReceiptVerificationEngine:
    """Cryptographic Receipt Minter and Authenticity Verifier."""

    @staticmethod
    def generate_receipt_hash(buyer_id: str, provider_id: str, amount_inr: float, tx_id: str, timestamp_str: str) -> str:
        raw_payload = f"{buyer_id}:{provider_id}:{amount_inr}:{tx_id}:{timestamp_str}"
        return hashlib.sha256(raw_payload.encode('utf-8')).hexdigest()

    @staticmethod
    def generate_signature(payload_hash: str) -> str:
        return hmac.new(
            settings.SECRET_KEY.encode('utf-8'),
            payload_hash.encode('utf-8'),
            hashlib.sha256
        ).hexdigest()

    @classmethod
    def mint_receipt(cls, db: Session, transaction_id: str) -> dict:
        tx = db.query(Transaction).filter(Transaction.id == transaction_id).first()
        if not tx:
            return {"error": "Transaction not found"}

        timestamp_str = tx.timestamp.isoformat()
        payload_hash = cls.generate_receipt_hash(tx.agent_id, tx.provider_id, tx.amount_inr, tx.id, timestamp_str)
        signature = cls.generate_signature(payload_hash)

        receipt_id = f"rcpt_{uuid.uuid4().hex[:12]}"
        receipt = Receipt(
            id=receipt_id,
            transaction_id=tx.id,
            buyer_id=tx.agent_id,
            provider_id=tx.provider_id,
            amount_inr=tx.amount_inr,
            signature=signature,
            payload_hash=payload_hash,
            verified=True,
            timestamp=tx.timestamp
        )

        db.add(receipt)
        db.commit()
        db.refresh(receipt)

        return {
            "receipt_id": receipt.id,
            "transaction_id": tx.id,
            "buyer_id": tx.agent_id,
            "provider_id": tx.provider_id,
            "amount_inr": tx.amount_inr,
            "payload_hash": payload_hash,
            "signature": signature,
            "verified": True,
            "formatted_header": f"x402-Receipt receipt_id={receipt.id}; hash={payload_hash[:16]}...; sig={signature[:16]}...",
            "timestamp": timestamp_str
        }

    @classmethod
    def verify_receipt(cls, db: Session, receipt_id: str) -> dict:
        receipt = db.query(Receipt).filter(Receipt.id == receipt_id).first()
        if not receipt:
            return {"valid": False, "reason": "Receipt ID not found in ledger"}

        expected_hash = cls.generate_receipt_hash(
            receipt.buyer_id,
            receipt.provider_id,
            receipt.amount_inr,
            receipt.transaction_id,
            receipt.timestamp.isoformat()
        )

        expected_sig = cls.generate_signature(expected_hash)

        is_hash_match = (expected_hash == receipt.payload_hash)
        is_sig_match = (expected_sig == receipt.signature)

        return {
            "valid": is_hash_match and is_sig_match,
            "receipt_id": receipt.id,
            "transaction_id": receipt.transaction_id,
            "buyer_id": receipt.buyer_id,
            "provider_id": receipt.provider_id,
            "amount_inr": receipt.amount_inr,
            "payload_hash": receipt.payload_hash,
            "is_hash_valid": is_hash_match,
            "is_signature_valid": is_sig_match,
            "timestamp": receipt.timestamp.isoformat()
        }
