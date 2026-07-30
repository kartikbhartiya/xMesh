import json
import uuid
import datetime
from sqlalchemy.orm import Session
from app.database import engine, Base, SessionLocal
from app.models.models import (
    User, Agent, Provider, Service, SpendPolicy, NegotiatedContract, Transaction, Receipt, FraudEvent
)

def seed_database(db: Session):
    # Check if already seeded
    if db.query(User).first():
        return

    print("Seeding XMesh database with realistic agentic commerce data...")

    # 1. Users
    user = User(
        id="usr_admin_001",
        email="karti@xmesh.ai",
        name="Kartik Bhartiya",
        role="admin"
    )
    db.add(user)

    # 2. Agents
    agents = [
        Agent(
            id="agt_travel_ai",
            name="TravelAgent-AI",
            description="Autonomous multi-modal booking & itinerary agent",
            owner_id="usr_admin_001",
            wallet_balance_inr=15450.00,
            reputation_score=4.9,
            status="active"
        ),
        Agent(
            id="agt_research_zero",
            name="ResearchAgent-Zero",
            description="Deep web research and data extraction bot",
            owner_id="usr_admin_001",
            wallet_balance_inr=8200.50,
            reputation_score=4.7,
            status="active"
        ),
        Agent(
            id="agt_codegen_x",
            name="CodeGen-X",
            description="Automated full-stack code synthesis agent",
            owner_id="usr_admin_001",
            wallet_balance_inr=450.00,
            reputation_score=4.5,
            status="active"
        )
    ]
    db.add_all(agents)

    # 3. Providers
    providers = [
        Provider(
            id="prv_vision_labs",
            name="VisionLabs OCR & Document AI",
            category="OCR",
            verified_status=True,
            reputation_score=5.0,
            trust_score=99.5,
            fraud_score=0.2,
            avg_latency_ms=45,
            success_rate=99.9,
            total_transactions=1420,
            wallet_address="0x71C...A82F"
        ),
        Provider(
            id="prv_text_extract",
            name="FastOCR Tech",
            category="OCR",
            verified_status=True,
            reputation_score=4.2,
            trust_score=85.0,
            fraud_score=1.8,
            avg_latency_ms=110,
            success_rate=95.2,
            total_transactions=830,
            wallet_address="0x34B...C109"
        ),
        Provider(
            id="prv_cheap_ocr",
            name="CheapScan Unverified",
            category="OCR",
            verified_status=False,
            reputation_score=3.4,
            trust_score=52.0,
            fraud_score=18.5,
            avg_latency_ms=280,
            success_rate=81.0,
            total_transactions=120,
            wallet_address="0x99A...F001"
        ),
        Provider(
            id="prv_deep_llm",
            name="HyperScale LLM Inference",
            category="LLM",
            verified_status=True,
            reputation_score=4.9,
            trust_score=98.0,
            fraud_score=0.5,
            avg_latency_ms=65,
            success_rate=99.8,
            total_transactions=5400,
            wallet_address="0x882...D91A"
        ),
        Provider(
            id="prv_scrape_ninja",
            name="ScrapeNinja Proxies & Browser",
            category="Scraping",
            verified_status=True,
            reputation_score=4.8,
            trust_score=96.0,
            fraud_score=0.9,
            avg_latency_ms=130,
            success_rate=98.5,
            total_transactions=2100,
            wallet_address="0x11D...E773"
        ),
        Provider(
            id="prv_global_translate",
            name="PolyGlot Neural Translator",
            category="Translation",
            verified_status=True,
            reputation_score=4.7,
            trust_score=94.5,
            fraud_score=1.1,
            avg_latency_ms=80,
            success_rate=99.1,
            total_transactions=940,
            wallet_address="0x44E...B311"
        )
    ]
    db.add_all(providers)

    # 4. Services
    services = [
        # OCR Services
        Service(
            id="srv_ocr_premium",
            provider_id="prv_vision_labs",
            title="Enterprise Document OCR Pro",
            category="OCR",
            endpoint_url="https://api.visionlabs.ai/v1/ocr",
            cost_per_call_inr=1.10,
            uptime_percentage=99.99,
            sla_tier="Enterprise SLA",
            tags=json.dumps(["OCR", "Passport", "PDF", "High Accuracy"]),
            description="Ultra-high accuracy multi-lingual OCR with 99.99% SLA uptime.",
            status="healthy"
        ),
        Service(
            id="srv_ocr_standard",
            provider_id="prv_text_extract",
            title="Standard Image Text Extractor",
            category="OCR",
            endpoint_url="https://api.fastocr.io/v1/extract",
            cost_per_call_inr=0.80,
            uptime_percentage=95.0,
            sla_tier="Standard",
            tags=json.dumps(["OCR", "Fast", "Basic"]),
            description="Budget-friendly OCR for simple receipt and invoice scans.",
            status="healthy"
        ),
        Service(
            id="srv_ocr_cheap",
            provider_id="prv_cheap_ocr",
            title="Bulk Cheap Scan API",
            category="OCR",
            endpoint_url="https://cheapscan.xyz/api/v1/scan",
            cost_per_call_inr=0.25,
            uptime_percentage=81.0,
            sla_tier="No SLA",
            tags=json.dumps(["Unverified", "Low Cost"]),
            description="Unverified discount scanner. High latency and no uptime guarantees.",
            status="healthy"
        ),

        # LLM Services
        Service(
            id="srv_llm_fast",
            provider_id="prv_deep_llm",
            title="HyperScale Llama-3-70B Turbo",
            category="LLM",
            endpoint_url="https://api.hyperscale.ai/v1/chat/completions",
            cost_per_call_inr=0.50,
            cost_per_token_inr=0.0001,
            uptime_percentage=99.8,
            sla_tier="Enterprise SLA",
            tags=json.dumps(["LLM", "Llama3", "Fast", "Open Source"]),
            description="Sub-100ms LLM completion endpoint for autonomous decision agents.",
            status="healthy"
        ),

        # Scraping Services
        Service(
            id="srv_scrape_headless",
            provider_id="prv_scrape_ninja",
            title="Stealth Headless Browser Scraper",
            category="Scraping",
            endpoint_url="https://api.scrapeninja.io/v1/render",
            cost_per_call_inr=1.50,
            uptime_percentage=98.9,
            sla_tier="Pro SLA",
            tags=json.dumps(["Puppeteer", "Anti-Bot Bypass", "DOM"]),
            description="Render complex JavaScript single page apps with residential IP rotation.",
            status="healthy"
        ),

        # Translation Services
        Service(
            id="srv_polyglot_translate",
            provider_id="prv_global_translate",
            title="PolyGlot Neural Translator",
            category="Translation",
            endpoint_url="https://api.polyglot.ai/v1/translate",
            cost_per_call_inr=0.60,
            uptime_percentage=99.5,
            sla_tier="Enterprise SLA",
            tags=json.dumps(["Translation", "Neural", "100+ Languages"]),
            description="Instant neural text and speech translation across 100+ languages.",
            status="healthy"
        )
    ]
    db.add_all(services)

    # 5. Spend Policy
    policies = [
        SpendPolicy(
            id="pol_agt_travel_ai",
            agent_id="agt_travel_ai",
            daily_limit_inr=5000.0,
            max_per_call_inr=500.0,
            allowed_categories=json.dumps(["OCR", "LLM", "Vision", "Scraping", "Translation", "Weather"]),
            allow_unverified_merchants=False,
            requires_human_approval_above_inr=1000.0,
            office_hours_only=False,
            active=True
        ),
        SpendPolicy(
            id="pol_agt_research_zero",
            agent_id="agt_research_zero",
            daily_limit_inr=3000.0,
            max_per_call_inr=200.0,
            allowed_categories=json.dumps(["Scraping", "LLM", "Translation"]),
            allow_unverified_merchants=False,
            requires_human_approval_above_inr=500.0,
            office_hours_only=False,
            active=True
        )
    ]
    db.add_all(policies)

    # 6. Negotiated Bulk Contracts
    contracts = [
        NegotiatedContract(
            id="cnt_travel_vision",
            agent_id="agt_travel_ai",
            service_id="srv_ocr_premium",
            original_rate_inr=1.10,
            contracted_rate_inr=0.88,
            discount_percentage=20.0,
            volume_commitment=50000,
            status="active"
        )
    ]
    db.add_all(contracts)

    # 7. Initial Transactions & Receipts
    tx1 = Transaction(
        id="tx_seed_001",
        agent_id="agt_travel_ai",
        service_id="srv_ocr_premium",
        provider_id="prv_vision_labs",
        amount_inr=0.88,
        status="SUCCESS",
        latency_ms=42,
        risk_level="Low",
        timestamp=datetime.datetime.utcnow() - datetime.timedelta(minutes=15)
    )
    db.add(tx1)

    tx2 = Transaction(
        id="tx_seed_002",
        agent_id="agt_travel_ai",
        service_id="srv_llm_fast",
        provider_id="prv_deep_llm",
        amount_inr=0.50,
        status="SUCCESS",
        latency_ms=68,
        risk_level="Low",
        timestamp=datetime.datetime.utcnow() - datetime.timedelta(minutes=10)
    )
    db.add(tx2)

    # Cryptographic receipts
    rcpt1 = Receipt(
        id="rcpt_seed_001",
        transaction_id="tx_seed_001",
        buyer_id="agt_travel_ai",
        provider_id="prv_vision_labs",
        amount_inr=0.88,
        signature="8f9a2c1e4b5d6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a",
        payload_hash="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        verified=True,
        timestamp=datetime.datetime.utcnow() - datetime.timedelta(minutes=15)
    )
    db.add(rcpt1)

    # Fraud Event
    fraud1 = FraudEvent(
        id="frd_seed_001",
        agent_id="agt_codegen_x",
        provider_id="prv_cheap_ocr",
        risk_score="High",
        event_type="UNVERIFIED_MERCHANT; HIGH_PROVIDER_FRAUD_HISTORY",
        details="Attempted payment to unverified merchant CheapScan Unverified (Fraud score: 18.5%). Blocked by Spend Policy Engine.",
        timestamp=datetime.datetime.utcnow() - datetime.timedelta(hours=2)
    )
    db.add(fraud1)

    db.commit()
    print("XMesh database seed complete!")

if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    seed_database(db)
    db.close()
