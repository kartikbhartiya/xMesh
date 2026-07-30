import uuid
import datetime
from sqlalchemy.orm import Session
from app.models.models import Transaction, Agent, Provider, Service
from app.core.reputation import ReputationEngine

class PaymentRouterEngine:
    """Core Payment Execution & Protocol Gateway handling x402 handshakes."""

    @staticmethod
    def generate_x402_challenge(
        service_id: str,
        amount_inr: float,
        provider_wallet: str
    ) -> dict:
        """Returns standard x402 Payment Required challenge structure."""
        challenge_id = f"chal_{uuid.uuid4().hex[:12]}"
        return {
            "version": "x402-v1.0",
            "challenge_id": challenge_id,
            "status": 402,
            "status_text": "Payment Required",
            "pricing": {
                "amount": amount_inr,
                "currency": "INR",
                "scheme": "x402-micro-settle"
            },
            "recipient": {
                "provider_wallet": provider_wallet,
                "service_id": service_id
            },
            "expires_at": (datetime.datetime.utcnow() + datetime.timedelta(minutes=5)).isoformat()
        }

    @staticmethod
    def execute_payment(
        db: Session,
        agent_id: str,
        service_id: str,
        amount_inr: float,
        risk_level: str = "Low"
    ) -> dict:
        agent = db.query(Agent).filter(Agent.id == agent_id).first()
        service = db.query(Service).filter(Service.id == service_id).first()
        
        if not agent or not service:
            return {"success": False, "error": "Agent or Service not found"}

        provider = service.provider

        # Atomic Settlement: Deduct agent wallet
        agent.wallet_balance_inr = round(agent.wallet_balance_inr - amount_inr, 2)

        # Create Transaction
        tx_id = f"tx_{uuid.uuid4().hex[:12]}"
        tx = Transaction(
            id=tx_id,
            agent_id=agent_id,
            service_id=service_id,
            provider_id=provider.id,
            amount_inr=amount_inr,
            status="SUCCESS",
            latency_ms=service.provider.avg_latency_ms,
            risk_level=risk_level,
            timestamp=datetime.datetime.utcnow()
        )

        db.add(tx)
        
        # Update Reputation metrics
        ReputationEngine.update_provider_metrics(db, provider.id, success=True, latency_ms=tx.latency_ms)

        db.commit()
        db.refresh(tx)

        return {
            "success": True,
            "transaction_id": tx.id,
            "agent_id": agent_id,
            "provider_id": provider.id,
            "provider_name": provider.name,
            "service_title": service.title,
            "amount_inr": amount_inr,
            "new_agent_balance_inr": agent.wallet_balance_inr,
            "latency_ms": tx.latency_ms,
            "status": "SUCCESS",
            "timestamp": tx.timestamp.isoformat()
        }
