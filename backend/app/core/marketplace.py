from typing import List, Optional
from sqlalchemy.orm import Session
from app.models.models import Service, Provider, Review

class ServiceMarketplaceEngine:
    """Core Service Marketplace & Discovery Layer (AWS-style catalog for AI Services)."""

    @staticmethod
    def search_services(
        db: Session,
        category: Optional[str] = None,
        max_price: Optional[float] = None,
        min_reputation: Optional[float] = None,
        query: Optional[str] = None
    ) -> List[dict]:
        q = db.query(Service).join(Provider)

        if category and category.lower() != "all":
            q = q.filter(Service.category.ilike(f"%{category}%"))
        
        if max_price:
            q = q.filter(Service.cost_per_call_inr <= max_price)
            
        if min_reputation:
            q = q.filter(Provider.reputation_score >= min_reputation)
            
        if query:
            q = q.filter(
                (Service.title.ilike(f"%{query}%")) | 
                (Service.description.ilike(f"%{query}%")) |
                (Service.tags.ilike(f"%{query}%"))
            )

        results = q.all()
        out = []
        for s in results:
            p = s.provider
            out.append({
                "id": s.id,
                "provider_id": s.provider_id,
                "provider_name": p.name,
                "verified_status": p.verified_status,
                "reputation_score": p.reputation_score,
                "trust_score": p.trust_score,
                "fraud_score": p.fraud_score,
                "avg_latency_ms": p.avg_latency_ms,
                "title": s.title,
                "category": s.category,
                "endpoint_url": s.endpoint_url,
                "cost_per_call_inr": s.cost_per_call_inr,
                "cost_per_token_inr": s.cost_per_token_inr,
                "uptime_percentage": s.uptime_percentage,
                "sla_tier": s.sla_tier,
                "description": s.description,
                "status": s.status
            })
        return out
