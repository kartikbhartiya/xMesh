from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Header, Response, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
import json
import uuid
import datetime

from app.database import get_db
from app.core.marketplace import ServiceMarketplaceEngine
from app.core.smart_router import SmartRouterEngine
from app.core.negotiation import NegotiationEngine
from app.core.spend_policy import SpendPolicyEngine
from app.core.payment_router import PaymentRouterEngine
from app.core.receipt_engine import ReceiptVerificationEngine
from app.core.fraud_detection import FraudDetectionEngine
from app.core.analytics import AnalyticsEngine

from app.models.models import Service, Provider, Agent, SpendPolicy, Transaction, Receipt, FraudEvent, APIKey

api_router = APIRouter()

# -------------------------------------------------------------
# 1. MARKETPLACE API
# -------------------------------------------------------------
@api_router.get("/marketplace/services")
def get_marketplace_services(
    category: Optional[str] = None,
    max_price: Optional[float] = None,
    min_reputation: Optional[float] = None,
    query: Optional[str] = None,
    db: Session = Depends(get_db)
):
    return ServiceMarketplaceEngine.search_services(
        db, category=category, max_price=max_price, min_reputation=min_reputation, query=query
    )

class CreateServiceSchema(BaseModel):
    title: str
    category: str
    endpoint_url: str
    cost_per_call_inr: float
    cost_per_token_inr: Optional[float] = 0.0
    description: str
    provider_id: Optional[str] = "prv_vision_labs"

@api_router.post("/marketplace/services")
def create_service(payload: CreateServiceSchema, db: Session = Depends(get_db)):
    provider = db.query(Provider).filter(Provider.id == payload.provider_id).first()
    if not provider:
        provider = db.query(Provider).first()
        if not provider:
            raise HTTPException(status_code=404, detail="No provider available")

    service_id = f"srv_{uuid.uuid4().hex[:10]}"
    service = Service(
        id=service_id,
        provider_id=provider.id,
        title=payload.title,
        category=payload.category,
        endpoint_url=payload.endpoint_url,
        cost_per_call_inr=payload.cost_per_call_inr,
        cost_per_token_inr=payload.cost_per_token_inr,
        uptime_percentage=99.9,
        sla_tier="Enterprise SLA",
        tags=json.dumps([payload.category, "API"]),
        description=payload.description,
        status="healthy"
    )

    db.add(service)
    db.commit()
    db.refresh(service)
    return {
        "success": True,
        "service_id": service.id,
        "title": service.title,
        "category": service.category,
        "provider_name": provider.name
    }

# -------------------------------------------------------------
# 2. SMART ROUTER API
# -------------------------------------------------------------
class SmartRouteRequest(BaseModel):
    category: str
    agent_id: str
    preferred_max_latency_ms: Optional[int] = 500

@api_router.post("/router/select")
def select_smart_route(payload: SmartRouteRequest, db: Session = Depends(get_db)):
    result = SmartRouterEngine.select_best_service(
        db, 
        category=payload.category, 
        agent_id=payload.agent_id,
        preferred_max_latency_ms=payload.preferred_max_latency_ms
    )
    if "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])
    return result

# -------------------------------------------------------------
# 3. AI NEGOTIATION API
# -------------------------------------------------------------
class NegotiateRequest(BaseModel):
    agent_id: str
    service_id: str
    expected_volume: int = 50000
    requested_discount_pct: float = 20.0

@api_router.post("/negotiation/negotiate")
def negotiate_bulk_contract(payload: NegotiateRequest, db: Session = Depends(get_db)):
    result = NegotiationEngine.negotiate_bulk_rate(
        db,
        agent_id=payload.agent_id,
        service_id=payload.service_id,
        expected_volume=payload.expected_volume,
        requested_discount_pct=payload.requested_discount_pct
    )
    if not result.get("success"):
        raise HTTPException(status_code=400, detail=result.get("reason"))
    return result

# -------------------------------------------------------------
# 4. SPEND POLICY API
# -------------------------------------------------------------
class SpendPolicyUpdateSchema(BaseModel):
    agent_id: str
    daily_limit_inr: float
    max_per_call_inr: float
    allowed_categories: List[str]
    allow_unverified_merchants: bool
    requires_human_approval_above_inr: float
    office_hours_only: bool

@api_router.get("/policies/{agent_id}")
def get_spend_policy(agent_id: str, db: Session = Depends(get_db)):
    policy = db.query(SpendPolicy).filter(SpendPolicy.agent_id == agent_id).first()
    if not policy:
        # Return default policy for agent
        return {
            "id": f"pol_{agent_id}",
            "agent_id": agent_id,
            "daily_limit_inr": 5000.0,
            "max_per_call_inr": 500.0,
            "allowed_categories": json.dumps(["OCR", "LLM", "Vision", "Scraping", "Translation", "Weather"]),
            "allow_unverified_merchants": False,
            "requires_human_approval_above_inr": 1000.0,
            "office_hours_only": False,
            "active": True
        }
    return policy

@api_router.post("/policies/update")
def update_spend_policy(payload: SpendPolicyUpdateSchema, db: Session = Depends(get_db)):
    policy = db.query(SpendPolicy).filter(SpendPolicy.agent_id == payload.agent_id).first()
    if not policy:
        policy = SpendPolicy(
            id=f"pol_{payload.agent_id}",
            agent_id=payload.agent_id
        )
        db.add(policy)
    
    policy.daily_limit_inr = payload.daily_limit_inr
    policy.max_per_call_inr = payload.max_per_call_inr
    policy.allowed_categories = json.dumps(payload.allowed_categories)
    policy.allow_unverified_merchants = payload.allow_unverified_merchants
    policy.requires_human_approval_above_inr = payload.requires_human_approval_above_inr
    policy.office_hours_only = payload.office_hours_only
    policy.active = True

    db.commit()
    db.refresh(policy)
    return {"success": True, "policy_id": policy.id}

# -------------------------------------------------------------
# 5. DEDICATED OFFICIAL X402 GATEWAY & PROTOCOL HANDSHAKE API
# -------------------------------------------------------------
class ExecutePaymentRequest(BaseModel):
    agent_id: str
    service_id: str
    amount_inr: float

@api_router.post("/payments/execute")
def execute_x402_payment(
    payload: ExecutePaymentRequest, 
    response: Response,
    payment_signature: Optional[str] = Header(None, alias="PAYMENT-SIGNATURE"),
    x402_authorization: Optional[str] = Header(None, alias="x402-Authorization"),
    db: Session = Depends(get_db)
):
    """
    Official x402 Payment Gateway Endpoint:
    Flow:
    1. If missing payment signature/auth header -> Returns HTTP 402 Payment Required + PAYMENT-REQUIRED header.
    2. Evaluates Spend Policy & Fraud Risk against Database.
    3. Executes micro-settlement against Agent DB Wallet.
    4. Mints cryptographic receipt and returns HTTP 200 OK + PAYMENT-RECEIPT header.
    """
    service = db.query(Service).filter(Service.id == payload.service_id).first()
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    provider = service.provider

    # Step 1: Check if payment signature/authorization header is present
    auth_header = payment_signature or x402_authorization
    if not auth_header:
        # Issue official x402 Payment Required Challenge
        challenge_data = PaymentRouterEngine.generate_x402_challenge(
            service_id=payload.service_id,
            amount_inr=payload.amount_inr,
            provider_wallet=provider.wallet_address
        )
        challenge_json = json.dumps(challenge_data)

        # Set official x402 protocol headers
        response.headers["PAYMENT-REQUIRED"] = challenge_json
        response.headers["x402-Payment-Required"] = challenge_json
        response.status_code = status.HTTP_402_PAYMENT_REQUIRED
        return {
            "status": 402,
            "error": "Payment Required",
            "message": "x402 Payment Required challenge issued. Please sign payload and retry with PAYMENT-SIGNATURE header.",
            "x402_challenge": challenge_data
        }

    # Step 2: Evaluate Spend Policy Rules
    policy_eval = SpendPolicyEngine.evaluate_transaction(
        db, agent_id=payload.agent_id, service_id=payload.service_id, amount_inr=payload.amount_inr
    )
    if not policy_eval.get("allowed"):
        response.status_code = status.HTTP_403_FORBIDDEN
        return {
            "success": False,
            "status": 403,
            "error_type": "SPEND_POLICY_VIOLATION",
            "details": policy_eval
        }

    # Step 3: Fraud Risk Analysis
    fraud_eval = FraudDetectionEngine.analyze_transaction_risk(
        db, agent_id=payload.agent_id, provider_id=provider.id, amount_inr=payload.amount_inr
    )
    if fraud_eval.get("blocked"):
        response.status_code = status.HTTP_403_FORBIDDEN
        return {
            "success": False,
            "status": 403,
            "error_type": "FRAUD_BLOCKED",
            "details": fraud_eval
        }

    # Step 4: Execute Micro-Settlement
    pay_result = PaymentRouterEngine.execute_payment(
        db, agent_id=payload.agent_id, service_id=payload.service_id, amount_inr=payload.amount_inr, risk_level=fraud_eval["risk_level"]
    )

    if not pay_result.get("success"):
        raise HTTPException(status_code=400, detail=pay_result.get("error"))

    # Step 5: Mint Cryptographic Receipt
    receipt_data = ReceiptVerificationEngine.mint_receipt(db, transaction_id=pay_result["transaction_id"])

    # Set official x402 success headers
    response.headers["PAYMENT-RECEIPT"] = receipt_data["formatted_header"]
    response.headers["x402-Receipt"] = receipt_data["formatted_header"]
    response.status_code = status.HTTP_200_OK

    return {
        "success": True,
        "status": 200,
        "x402_header": receipt_data["formatted_header"],
        "transaction": pay_result,
        "receipt": receipt_data,
        "policy_evaluation": policy_eval,
        "fraud_risk": fraud_eval
    }

# -------------------------------------------------------------
# 6. RECEIPT VERIFICATION API
# -------------------------------------------------------------
@api_router.get("/receipts/verify/{receipt_id}")
def verify_receipt_endpoint(receipt_id: str, db: Session = Depends(get_db)):
    return ReceiptVerificationEngine.verify_receipt(db, receipt_id)

@api_router.get("/receipts/list")
def list_receipts(db: Session = Depends(get_db)):
    return db.query(Receipt).order_by(Receipt.timestamp.desc()).limit(50).all()

# -------------------------------------------------------------
# 7. FRAUD & ANALYTICS API
# -------------------------------------------------------------
@api_router.get("/fraud/events")
def get_fraud_events(db: Session = Depends(get_db)):
    return db.query(FraudEvent).order_by(FraudEvent.timestamp.desc()).limit(50).all()

@api_router.get("/analytics/dashboard")
def get_analytics_dashboard(db: Session = Depends(get_db)):
    return AnalyticsEngine.get_dashboard_summary(db)

# -------------------------------------------------------------
# 8. AGENTS & PROVIDERS DIRECTORY API
# -------------------------------------------------------------
@api_router.get("/agents")
def get_agents(db: Session = Depends(get_db)):
    return db.query(Agent).all()

@api_router.get("/providers")
def get_providers(db: Session = Depends(get_db)):
    return db.query(Provider).all()
