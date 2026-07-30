# XMesh — The Marketplace & Commerce Hub for x402 AI Services

> **Track 2 — Agentic Commerce & Payment Infrastructure**  
> Premium White Light-Theme SaaS Commerce Hub built on top of the official Algorand x402 Payment Facilitator API.

---

## 🎨 Design Philosophy
- **Pure White Light Theme** (Inspired by Apple, Stripe, Vercel, Linear, Arc, Notion, OpenAI).
- No dark mode, no cyberpunk, no neon. Clean white backgrounds (`#f8fafc`, `#ffffff`), slate borders (`#e2e8f0`), soft shadows, and indigo typography.

---

## ⚡ Official Facilitator Integration Matrix

```mermaid
sequenceDiagram
    autonumber
    participant Agent as AI Agent Client
    participant XMesh as XMesh SaaS Hub
    participant Fac as Algorand x402 Facilitator API

    Agent->>XMesh: Search Discovery Bazaar (`GET /discovery/resources`)
    XMesh->>Fac: Query Facilitator Bazaar Catalog
    Fac-->>XMesh: Returns Active Resources & Pricing
    Agent->>XMesh: Select Resource & Initiate Purchase
    XMesh->>Fac: Verify Payment Signature (`POST /verify`)
    Fac-->>XMesh: Signature Validated
    XMesh->>Fac: Settle Micro-Payment (`POST /settle`)
    Fac-->>XMesh: Settled On-Chain (Returns txId)
    XMesh->>Fac: Fetch Cryptographic Receipt (`GET /api/receipt/{txId}`)
    Fac-->>Agent: Returns Signed Receipt + Proof Payload
```

---

## 🛠️ Official Endpoints Consumed

### 1. Core Commerce Handshake
- `POST /verify`: Verifies payment authorization signatures.
- `POST /settle`: Executes micro-settlement on Algorand/Base/Solana/EVM networks.
- `GET /supported`: Returns supported chains, native assets (USDC, ALGO, ETH), and block finalities.

### 2. Discovery Bazaar
- `GET /discovery/resources`: Paid API resources catalog with pricing, SLAs, and tags.
- `GET /discovery/merchants`: Directory of verified merchants, volume settled, and trust metrics.

### 3. Receipts & Telemetry
- `GET /api/receipt/{txId}`: Cryptographically signed receipt lookup.
- `GET /data/totals`: Real-time volume, transactions, and settlement success rate (99.94%).
- `GET /data/timeseries`: Volume and throughput timeseries for Recharts graphs.

### 4. AI Commerce Assistant
- `POST /agent/query`: Chat interface answering natural language telemetry questions.

---

## 🚀 Quickstart Local Execution

### 1. Backend (FastAPI Python)
```powershell
cd backend
python main.py
```
- **Facilitator API Server:** `http://127.0.0.1:8008`
- **Swagger Interactive API Docs:** `http://127.0.0.1:8008/docs`

### 2. Frontend (Next.js 15 Light Theme)
```powershell
npm run dev
```
- **SaaS Platform:** `http://localhost:3000`

---

## 🐳 Docker Deployment

```bash
docker-compose up --build
```
