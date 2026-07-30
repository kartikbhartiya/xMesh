from typing import List, Dict, Any
from sqlalchemy.orm import Session
from app.models.models import Service, Provider, NegotiatedContract

class SmartRouterEngine:
    """AI Value-Based Smart Router.
    Selects optimal provider based on Price, Latency, Uptime, Reputation, and Contracted Rates.
    """

    @staticmethod
    def select_best_service(
        db: Session,
        category: str,
        agent_id: str,
        preferred_max_latency_ms: int = 500,
        importance_weights: Dict[str, float] = None
    ) -> Dict[str, Any]:
        """
        Weights default:
        - Price: 35%
        - Reputation: 30%
        - Latency: 20%
        - Uptime: 15%
        """
        if not importance_weights:
            importance_weights = {
                "price": 0.35,
                "reputation": 0.30,
                "latency": 0.20,
                "uptime": 0.15
            }

        candidates = db.query(Service).join(Provider).filter(
            Service.category.ilike(f"%{category}%"),
            Service.status == "healthy"
        ).all()

        if not candidates:
            return {"error": f"No active service providers found for category '{category}'"}

        scored_candidates = []

        for service in candidates:
            provider = service.provider
            
            # Check for negotiated bulk contract
            contract = db.query(NegotiatedContract).filter(
                NegotiatedContract.agent_id == agent_id,
                NegotiatedContract.service_id == service.id,
                NegotiatedContract.status == "active"
            ).first()

            effective_price = contract.contracted_rate_inr if contract else service.cost_per_call_inr

            # Normalize Price Score (lower price = higher score 0 to 100)
            # Baseline benchmark: 10 INR
            price_score = max(0.0, 100.0 - (effective_price * 10.0))

            # Normalize Reputation Score (0 to 5 -> 0 to 100)
            reputation_score = (provider.reputation_score / 5.0) * 100.0

            # Normalize Latency Score (lower latency = higher score)
            latency_score = max(0.0, 100.0 - (provider.avg_latency_ms / 5.0))

            # Uptime Score (0 to 100)
            uptime_score = service.uptime_percentage

            # Composite Score calculation
            composite_value_score = round(
                (price_score * importance_weights["price"]) +
                (reputation_score * importance_weights["reputation"]) +
                (latency_score * importance_weights["latency"]) +
                (uptime_score * importance_weights["uptime"]),
                2
            )

            scored_candidates.append({
                "service": service,
                "provider": provider,
                "effective_price_inr": effective_price,
                "has_negotiated_contract": contract is not None,
                "contract_discount": contract.discount_percentage if contract else 0.0,
                "value_score": composite_value_score,
                "metrics": {
                    "price_score": round(price_score, 1),
                    "reputation_score": round(reputation_score, 1),
                    "latency_score": round(latency_score, 1),
                    "uptime_score": round(uptime_score, 1),
                    "avg_latency_ms": provider.avg_latency_ms,
                    "trust_score": provider.trust_score
                }
            })

        # Sort by best value score
        scored_candidates.sort(key=lambda x: x["value_score"], reverse=True)
        best = scored_candidates[0]

        return {
            "selected_service_id": best["service"].id,
            "selected_provider_id": best["provider"].id,
            "provider_name": best["provider"].name,
            "service_title": best["service"].title,
            "endpoint_url": best["service"].endpoint_url,
            "effective_price_inr": best["effective_price_inr"],
            "has_negotiated_contract": best["has_negotiated_contract"],
            "value_score": best["value_score"],
            "all_evaluated_options": [
                {
                    "service_id": c["service"].id,
                    "provider_name": c["provider"].name,
                    "effective_price_inr": c["effective_price_inr"],
                    "avg_latency_ms": c["metrics"]["avg_latency_ms"],
                    "reputation_score": c["provider"].reputation_score,
                    "uptime_percentage": c["service"].uptime_percentage,
                    "value_score": c["value_score"]
                }
                for c in scored_candidates
            ]
        }
