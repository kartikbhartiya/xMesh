import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text, JSON
from sqlalchemy.orm import relationship
from app.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    role = Column(String, default="developer")  # developer, admin, merchant
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    agents = relationship("Agent", back_populates="owner")
    apikeys = relationship("APIKey", back_populates="user")

class Agent(Base):
    __tablename__ = "agents"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    description = Column(String)
    owner_id = Column(String, ForeignKey("users.id"))
    wallet_balance_inr = Column(Float, default=10000.0)
    reputation_score = Column(Float, default=5.0)
    status = Column(String, default="active")  # active, suspended, restricted
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    owner = relationship("User", back_populates="agents")
    policies = relationship("SpendPolicy", back_populates="agent")
    transactions = relationship("Transaction", back_populates="agent")

class Provider(Base):
    __tablename__ = "providers"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    category = Column(String, nullable=False)  # OCR, LLM, Vision, Scraping, Translation
    verified_status = Column(Boolean, default=True)
    reputation_score = Column(Float, default=4.8)
    trust_score = Column(Float, default=95.0)  # 0 to 100
    fraud_score = Column(Float, default=1.2)   # 0 to 100 (lower is better)
    avg_latency_ms = Column(Integer, default=120)
    success_rate = Column(Float, default=99.2)
    total_transactions = Column(Integer, default=0)
    wallet_address = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    services = relationship("Service", back_populates="provider")

class Service(Base):
    __tablename__ = "services"

    id = Column(String, primary_key=True, index=True)
    provider_id = Column(String, ForeignKey("providers.id"), nullable=False)
    title = Column(String, nullable=False)
    category = Column(String, nullable=False)
    endpoint_url = Column(String, nullable=False)
    cost_per_call_inr = Column(Float, nullable=False)
    cost_per_token_inr = Column(Float, default=0.0)
    uptime_percentage = Column(Float, default=99.9)
    sla_tier = Column(String, default="Enterprise")
    tags = Column(String, default="[]")  # JSON string array
    description = Column(Text, nullable=False)
    status = Column(String, default="healthy")  # healthy, degraded, offline
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    provider = relationship("Provider", back_populates="services")
    reviews = relationship("Review", back_populates="service")

class SpendPolicy(Base):
    __tablename__ = "spend_policies"

    id = Column(String, primary_key=True, index=True)
    agent_id = Column(String, ForeignKey("agents.id"), nullable=False)
    daily_limit_inr = Column(Float, default=5000.0)
    max_per_call_inr = Column(Float, default=500.0)
    allowed_categories = Column(Text, default="[\"OCR\", \"LLM\", \"Vision\", \"Scraping\", \"Translation\", \"Weather\"]")
    allow_unverified_merchants = Column(Boolean, default=False)
    requires_human_approval_above_inr = Column(Float, default=1000.0)
    office_hours_only = Column(Boolean, default=False)
    active = Column(Boolean, default=True)

    agent = relationship("Agent", back_populates="policies")

class NegotiatedContract(Base):
    __tablename__ = "negotiated_contracts"

    id = Column(String, primary_key=True, index=True)
    agent_id = Column(String, ForeignKey("agents.id"), nullable=False)
    service_id = Column(String, ForeignKey("services.id"), nullable=False)
    original_rate_inr = Column(Float, nullable=False)
    contracted_rate_inr = Column(Float, nullable=False)
    discount_percentage = Column(Float, nullable=False)
    volume_commitment = Column(Integer, default=10000)
    status = Column(String, default="active")  # active, expired, pending
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(String, primary_key=True, index=True)
    agent_id = Column(String, ForeignKey("agents.id"), nullable=False)
    service_id = Column(String, ForeignKey("services.id"), nullable=False)
    provider_id = Column(String, ForeignKey("providers.id"), nullable=False)
    amount_inr = Column(Float, nullable=False)
    status = Column(String, default="SUCCESS")  # SUCCESS, FAILED_POLICY, FAILED_402, FRAUD_FLAGGED
    x402_challenge = Column(Text, nullable=True)
    latency_ms = Column(Integer, default=85)
    risk_level = Column(String, default="Low")  # Low, Medium, High, Critical
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

    agent = relationship("Agent", back_populates="transactions")
    receipt = relationship("Receipt", uselist=False, back_populates="transaction")

class Receipt(Base):
    __tablename__ = "receipts"

    id = Column(String, primary_key=True, index=True)
    transaction_id = Column(String, ForeignKey("transactions.id"), nullable=False)
    buyer_id = Column(String, nullable=False)
    provider_id = Column(String, nullable=False)
    amount_inr = Column(Float, nullable=False)
    signature = Column(Text, nullable=False)
    payload_hash = Column(String, nullable=False)
    verified = Column(Boolean, default=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

    transaction = relationship("Transaction", back_populates="receipt")

class FraudEvent(Base):
    __tablename__ = "fraud_events"

    id = Column(String, primary_key=True, index=True)
    agent_id = Column(String, nullable=False)
    provider_id = Column(String, nullable=False)
    transaction_id = Column(String, nullable=True)
    risk_score = Column(String, default="High")  # Low, Medium, High, Critical
    event_type = Column(String, nullable=False)  # RAPID_REPEATED_PAYMENT, UNTRUSTED_MERCHANT, PRICE_ANOMALY, INVALID_RECEIPT
    details = Column(Text, nullable=False)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

class Review(Base):
    __tablename__ = "reviews"

    id = Column(String, primary_key=True, index=True)
    service_id = Column(String, ForeignKey("services.id"), nullable=False)
    agent_id = Column(String, nullable=False)
    rating = Column(Float, default=5.0)
    comment = Column(Text)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

    service = relationship("Service", back_populates="reviews")

class APIKey(Base):
    __tablename__ = "api_keys"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    key_hash = Column(String, nullable=False)
    label = Column(String, nullable=False)
    active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="apikeys")

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String, primary_key=True, index=True)
    entity_type = Column(String, nullable=False)
    entity_id = Column(String, nullable=False)
    action = Column(String, nullable=False)
    details = Column(Text)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, nullable=False)
    title = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    read = Column(Boolean, default=False)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
