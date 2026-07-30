import uuid
import datetime
from sqlalchemy.orm import Session
from app.models.models import Transaction, FraudEvent, Provider, Agent

class FraudDetectionEngine:
    """Security Layer: AI Anomaly & Fraud Risk Detector."""

    @staticmethod
    def analyze_transaction_risk(
        db: Session,
        agent_id: str,
        provider_id: str,
        amount_inr: float
    ) -> dict:
        risk_flags = []
        risk_score = 0  # 0 to 100

        # Check 1: Unverified or High Fraud Score Merchant
        provider = db.query(Provider).filter(Provider.id == provider_id).first()
        if provider:
            if not provider.verified_status:
                risk_flags.append("UNVERIFIED_MERCHANT")
                risk_score += 35
            if provider.fraud_score > 20.0:
                risk_flags.append("HIGH_PROVIDER_FRAUD_HISTORY")
                risk_score += 40
            if provider.trust_score < 40.0:
                risk_flags.append("LOW_TRUST_SCORE")
                risk_score += 25

        # Check 2: Transaction Velocity (Velocity Spikes in last 60 seconds)
        one_min_ago = datetime.datetime.utcnow() - datetime.timedelta(seconds=60)
        recent_txs = db.query(Transaction).filter(
            Transaction.agent_id == agent_id,
            Transaction.timestamp >= one_min_ago
        ).count()

        if recent_txs > 10:
            risk_flags.append("RAPID_REPEATED_PAYMENTS_VELOCITY_SPIKE")
            risk_score += 45

        # Check 3: Large Transaction Amount Anomaly
        if amount_inr > 2500.0:
            risk_flags.append("HIGH_VALUE_TRANSACTION_ANOMALY")
            risk_score += 30

        # Risk Classification
        if risk_score >= 70:
            risk_level = "Critical"
        elif risk_score >= 45:
            risk_level = "High"
        elif risk_score >= 20:
            risk_level = "Medium"
        else:
            risk_level = "Low"

        # Log Fraud Event if Risk Level is High or Critical
        if risk_level in ["High", "Critical"]:
            fraud_event = FraudEvent(
                id=f"frd_{uuid.uuid4().hex[:10]}",
                agent_id=agent_id,
                provider_id=provider_id,
                risk_score=risk_level,
                event_type="; ".join(risk_flags),
                details=f"Transaction risk score evaluated at {risk_score}/100. Amount: ₹{amount_inr}",
                timestamp=datetime.datetime.utcnow()
            )
            db.add(fraud_event)
            db.commit()

        return {
            "risk_score_numeric": risk_score,
            "risk_level": risk_level,
            "risk_flags": risk_flags,
            "blocked": risk_level == "Critical"
        }
