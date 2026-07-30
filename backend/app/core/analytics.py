from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.models import Transaction, Provider, Service, Agent, FraudEvent, Receipt

class AnalyticsEngine:
    """Aggregates system-wide telemetry, performance metrics, and analytics graphs."""

    @staticmethod
    def get_dashboard_summary(db: Session) -> dict:
        total_txs = db.query(Transaction).count()
        successful_txs = db.query(Transaction).filter(Transaction.status == "SUCCESS").count()
        
        total_spend_inr = db.query(func.sum(Transaction.amount_inr)).filter(Transaction.status == "SUCCESS").scalar() or 0.0
        avg_latency = db.query(func.avg(Transaction.latency_ms)).filter(Transaction.status == "SUCCESS").scalar() or 85.0
        
        active_agents = db.query(Agent).filter(Agent.status == "active").count()
        total_providers = db.query(Provider).count()
        total_services = db.query(Service).count()
        total_receipts = db.query(Receipt).count()
        fraud_alerts = db.query(FraudEvent).count()

        recent_transactions = db.query(Transaction).order_by(Transaction.timestamp.desc()).limit(10).all()
        
        return {
            "metrics": {
                "total_transactions": total_txs,
                "successful_transactions": successful_txs,
                "success_rate_percentage": round((successful_txs / total_txs * 100) if total_txs > 0 else 100.0, 1),
                "total_spend_inr": round(total_spend_inr, 2),
                "avg_latency_ms": round(avg_latency, 1),
                "active_agents": active_agents,
                "total_providers": total_providers,
                "total_services": total_services,
                "total_receipts_verified": total_receipts,
                "fraud_alerts_count": fraud_alerts
            },
            "recent_stream": [
                {
                    "id": tx.id,
                    "agent_id": tx.agent_id,
                    "provider_id": tx.provider_id,
                    "amount_inr": tx.amount_inr,
                    "status": tx.status,
                    "latency_ms": tx.latency_ms,
                    "risk_level": tx.risk_level,
                    "timestamp": tx.timestamp.isoformat()
                }
                for tx in recent_transactions
            ]
        }
