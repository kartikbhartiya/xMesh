from sqlalchemy.orm import Session
from app.models.models import Provider

class ReputationEngine:
    """Calculates & updates provider trust and reputation dynamically after each transaction."""

    @staticmethod
    def update_provider_metrics(
        db: Session,
        provider_id: str,
        success: bool,
        latency_ms: int,
        fraud_flag: bool = False
    ):
        provider = db.query(Provider).filter(Provider.id == provider_id).first()
        if not provider:
            return

        provider.total_transactions += 1
        
        # Exponential moving average for latency
        provider.avg_latency_ms = int(provider.avg_latency_ms * 0.9 + latency_ms * 0.1)

        if fraud_flag:
            provider.fraud_score = min(100.0, provider.fraud_score + 15.0)
            provider.trust_score = max(0.0, provider.trust_score - 20.0)
            provider.reputation_score = max(1.0, round(provider.reputation_score - 0.5, 1))
        elif success:
            provider.success_rate = round(min(100.0, provider.success_rate * 0.99 + 100.0 * 0.01), 1)
            provider.trust_score = min(100.0, provider.trust_score + 0.1)
            if provider.fraud_score > 0.5:
                provider.fraud_score = max(0.0, provider.fraud_score - 0.1)
        else:
            provider.success_rate = round(max(0.0, provider.success_rate * 0.95), 1)
            provider.trust_score = max(0.0, provider.trust_score - 2.0)

        db.commit()
        db.refresh(provider)
        return provider
