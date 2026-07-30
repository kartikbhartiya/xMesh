import json
import datetime
from sqlalchemy.orm import Session
from app.models.models import SpendPolicy, Agent, Service, Provider, Transaction

class SpendPolicyEngine:
    """Security Layer: Enforces strict multi-tenant governance rules on agent transactions."""

    @staticmethod
    def evaluate_transaction(
        db: Session,
        agent_id: str,
        service_id: str,
        amount_inr: float
    ) -> dict:
        agent = db.query(Agent).filter(Agent.id == agent_id).first()
        if not agent:
            return {"allowed": False, "reason": f"Agent {agent_id} not registered"}

        if agent.status != "active":
            return {"allowed": False, "reason": f"Agent {agent.name} is currently suspended/restricted"}

        if agent.wallet_balance_inr < amount_inr:
            return {
                "allowed": False, 
                "reason": f"Insufficient wallet balance. Balance: ₹{agent.wallet_balance_inr}, Required: ₹{amount_inr}"
            }

        service = db.query(Service).filter(Service.id == service_id).first()
        if not service:
            return {"allowed": False, "reason": "Target service not found"}

        provider = service.provider

        policy = db.query(SpendPolicy).filter(
            SpendPolicy.agent_id == agent_id,
            SpendPolicy.active == True
        ).first()

        # If no custom policy exists, apply default safe policy
        daily_limit = policy.daily_limit_inr if policy else 5000.0
        max_per_call = policy.max_per_call_inr if policy else 500.0
        allow_unverified = policy.allow_unverified_merchants if policy else False
        requires_human_above = policy.requires_human_approval_above_inr if policy else 1000.0
        office_hours_only = policy.office_hours_only if policy else False
        
        try:
            allowed_categories = json.loads(policy.allowed_categories) if policy else ["OCR", "LLM", "Vision", "Scraping", "Translation", "Weather"]
        except Exception:
            allowed_categories = ["OCR", "LLM", "Vision", "Scraping", "Translation", "Weather"]

        # Rule 1: Max Cost Per Call
        if amount_inr > max_per_call:
            return {
                "allowed": False,
                "reason": f"Transaction amount ₹{amount_inr} exceeds policy max per-call limit (₹{max_per_call})"
            }

        # Rule 2: Allowed Categories
        if service.category not in allowed_categories:
            return {
                "allowed": False,
                "reason": f"Service category '{service.category}' is prohibited by spend policy. Allowed: {allowed_categories}"
            }

        # Rule 3: Unverified Merchant Check
        if not provider.verified_status and not allow_unverified:
            return {
                "allowed": False,
                "reason": f"Merchant '{provider.name}' is unverified. Policy blocks transactions with unverified merchants."
            }

        # Rule 4: Human Approval Threshold
        if amount_inr >= requires_human_above:
            return {
                "allowed": False,
                "requires_human_approval": True,
                "reason": f"Transaction amount ₹{amount_inr} exceeds human approval threshold (₹{requires_human_above}). Pending human approval."
            }

        # Rule 5: Office Hours Only Check (9 AM to 6 PM)
        if office_hours_only:
            current_hour = datetime.datetime.utcnow().hour
            if current_hour < 3.5 or current_hour > 12.5: # UTC adjustment for Indian Standard Time 9 AM - 6 PM
                return {
                    "allowed": False,
                    "reason": "Policy restricts purchases outside office hours (09:00 AM - 06:00 PM IST)."
                }

        # Rule 6: Daily Spend Limit Check
        today_start = datetime.datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
        today_spend = db.query(Transaction).filter(
            Transaction.agent_id == agent_id,
            Transaction.status == "SUCCESS",
            Transaction.timestamp >= today_start
        ).all()
        total_today_inr = sum(t.amount_inr for t in today_spend)

        if (total_today_inr + amount_inr) > daily_limit:
            return {
                "allowed": False,
                "reason": f"Daily budget limit exceeded. Spent today: ₹{total_today_inr}, Daily Limit: ₹{daily_limit}"
            }

        return {
            "allowed": True,
            "reason": "All spend policy governance checks passed",
            "daily_budget_remaining_inr": round(daily_limit - (total_today_inr + amount_inr), 2)
        }
