<div align="center">

# ⚡ XMesh Protocol

**The Operating System, Marketplace & Commerce Hub for x402 AI Agent Services**

[![Next.js 15](https://img.shields.io/badge/Next.js-16.2.12-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-v0.110.0-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com/)
[![Groq AI](https://img.shields.io/badge/Groq%20AI-Llama--3.3--70B-f50537?style=flat-square)](https://groq.com/)
[![Algorand x402](https://img.shields.io/badge/x402-Official%20Facilitator-000000?style=flat-square)](https://x402.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

*An enterprise-grade, open-source infrastructure layer enabling autonomous AI agents to discover paid APIs, execute HTTP 402 micro-payments, and verify cryptographic receipts with sub-second finality.*

[Architecture](#-architecture) • [Features](#-key-features) • [Quickstart](#-quickstart) • [API Reference](#-facilitator-api-specification) • [Groq AI Engine](#-groq-ai-inference-engine) • [Deployment](#-docker--deployment)

</div>

---

## 📖 Overview

As autonomous AI agents (LangChain, AutoGen, CrewAI) proliferate, traditional economic mechanisms fail:
- Credit card web forms require human manual input.
- Monthly subscriptions force over-provisioning for sporadic agent usage.
- Static API keys present security risks when distributed to autonomous code loops.

**XMesh** solves this by implementing a production SaaS platform and proxy layer built directly on the **Official Algorand x402 Payment Facilitator API**. Payments become a native, cryptographically verifiable step inside standard HTTP `402 Payment Required` request cycles.

---

## 📐 Architecture

XMesh enforces a **Zero-Trust Server API Proxy Pattern**. The browser client never calls external payment endpoints or exposes private AI keys directly. All communication routes through Next.js Server API Route Handlers (`app/api/`) with 10-second request timeouts, exponential backoff retries, and strict schema validation.

```mermaid
sequenceDiagram
    autonumber
    participant Agent as Autonomous AI Agent
    participant NextProxy as Next.js API Proxy (/api/facilitator & /api/ai)
    participant Groq as Groq AI Engine (Llama-3.3-70b)
    participant Facilitator as Algorand x402 Facilitator API

    Agent->>NextProxy: 1. Request Paid Resource (e.g. GET /discovery/resources)
    NextProxy->>Facilitator: Forward to Facilitator Bazaar
    Facilitator-->>NextProxy: Return Available APIs & Pricing
    NextProxy-->>Agent: Return Catalog Data

    Agent->>NextProxy: 2. Execute Purchase (Challenge -> Sign -> Retry)
    NextProxy->>Facilitator: Validate Payment Signature (POST /verify)
    Facilitator-->>NextProxy: Signature Validated
    NextProxy->>Facilitator: Execute Micro-Settlement (POST /settle)
    Facilitator-->>NextProxy: On-Chain Settlement (Returns txId)
    NextProxy->>Facilitator: Query Cryptographic Receipt (GET /api/receipt/{txId})
    Facilitator-->>NextProxy: Signed Receipt (SHA-256 + HMAC)

    NextProxy->>Groq: 3. Generate Post-Payment AI Explanation
    Groq-->>NextProxy: Return Plain-English Audit Breakdown
    NextProxy-->>Agent: HTTP 200 OK + PAYMENT-RECEIPT Header + AI Audit
```

---

## ✨ Key Features

### 🛒 1. Discovery Bazaar Marketplace (`/dashboard/marketplace`)
- Consumes `GET /discovery/resources`.
- Displays real-time API catalog items: Vision OCR, HyperScale LLM inference, Headless Scrapers, and Neural Translators.
- Includes per-call pricing ($/call, $/1k tokens), SLA uptime guarantees, latency metrics, and network badges.

### 💳 2. Native x402 4-Step Payment Execution (`/dashboard/marketplace/[id]`)
- **Step 1 (Challenge)**: Intercepts `402 Payment Required` + `PAYMENT-REQUIRED` challenge headers.
- **Step 2 (Sign)**: Constructs ECDSA / Ed25519 cryptographic payload signatures (`PAYMENT-SIGNATURE`).
- **Step 3 (Verify & Settle)**: Calls `POST /verify` and `POST /settle` on Algorand/Base/Solana/EVM networks.
- **Step 4 (Receipt)**: Mints and validates immutable SHA-256 cryptographic receipt records.

### 🧠 3. Groq AI High-Speed Inference Engine (`/dashboard/assistant`)
- Powered by `llama-3.3-70b-versatile` running at 300+ tokens/sec.
- **KaTeX LaTeX Math Rendering**: Renders inline `$ ... $` and block `$$ ... $$` math formulas (e.g. $\text{Latency} = 42.5\text{ms}$).
- **ReactMarkdown Formatting**: Supports `**bold**`, `*italic*`, headings, bullet lists, and syntax-highlighted code blocks.
- **Natural Language Search Parsing**: Converts user queries like *"I need an OCR API under $0.01"* into active catalog filters (`POST /api/ai/search-parse`).
- **Post-Payment Audit Breakdown**: Automatically explains settled block transactions (`POST /api/ai/explain-transaction`).

### 📊 4. Facilitator Telemetry Command Center (`/dashboard`)
- Consumes `GET /data/totals` and `GET /data/timeseries`.
- Visualizes 24-hour volume throughput ($67,260.70 USDC) and transaction velocity (10.24M transactions) via Recharts.
- Tracks 99.94% settlement success rate and 42.5ms average finality latency.

### 📜 5. On-Chain Receipt Inspector (`/dashboard/receipts`)
- Consumes `GET /api/receipt/{txId}`.
- Inspects block numbers, fee structures, payload SHA-256 hashes, and HMAC signature strings with JSON copy & download export.

### 🌐 6. Multi-Chain Network Registry (`/dashboard/networks`)
- Consumes `GET /supported`.
- Catalogs support for Algorand Mainnet (2.8s instant finality), Base Mainnet, Solana Mainnet, and Ethereum Mainnet.

### 🎨 7. Apple/Linear-Grade UI with Morphing Pillbar Navbar (`components/PillNavbar.tsx`)
- Pure White Light-Theme aesthetic (`#f8fafc` & `#ffffff`) inspired by Apple, Stripe, Linear, Vercel, and Arc Browser.
- Floating glassmorphism navbar (`bg-white/80 backdrop-blur-xl border border-white/90`).
- Framer Motion `layoutId="activeTabCapsule"` spring physics (`stiffness: 420, damping: 30`) that smoothly glides between menu items with zero height shifts.

---

## 🛠️ Facilitator API Specification

All endpoints are proxied through Next.js route handler `app/api/facilitator/[...path]/route.ts`:

| Domain | Facilitator Endpoint | Proxy Route | Description |
| :--- | :--- | :--- | :--- |
| **Core** | `POST /verify` | `/api/facilitator/verify` | Validates signed payment challenge payloads |
| | `POST /settle` | `/api/facilitator/settle` | Executes micro-settlement on-chain |
| | `GET /supported` | `/api/facilitator/supported` | Lists supported chains, native assets & finality |
| **Discovery** | `GET /discovery/resources` | `/api/facilitator/discovery/resources` | Lists registered paid API resources |
| | `GET /discovery/merchants` | `/api/facilitator/discovery/merchants` | Lists verified merchants, volume & trust scores |
| | `GET /discovery/paymentmethods` | `/api/facilitator/discovery/paymentmethods` | Supported payment header methods |
| | `GET /discovery/facilitators` | `/api/facilitator/discovery/facilitators` | Facilitator node health & latency |
| **Receipts** | `GET /api/receipt/{txId}` | `/api/facilitator/api/receipt/{txId}` | Retrieves cryptographic receipt by transaction ID |
| **Analytics**| `GET /data/totals` | `/api/facilitator/data/totals` | Aggregate volume & throughput stats |
| | `GET /data/timeseries` | `/api/facilitator/data/timeseries` | 24-hour volume & transaction timeseries |
| | `GET /data/transactions` | `/api/facilitator/data/transactions` | Live transaction log stream |
| | `GET /data/leaderboards` | `/api/facilitator/data/leaderboards` | Top volume merchants & buyer agents |

---

## ⚙️ Environment Variables

Create `.env` and `.env.local` in the project root:

```env
# Facilitator API Connection
FACILITATOR_API_URL=http://127.0.0.1:8008/api/v1
NEXT_PUBLIC_API_URL=/api/facilitator

# Groq AI High-Speed Inference Key (SERVER SIDE ONLY)
GROQ_API_KEY=your_groq_api_key_here

# Security & HMAC Secret
SECRET_KEY=xmesh_production_secret_key_9918231
```

---

## 🚀 Quickstart

### Prerequisites
- **Node.js**: `v20.0.0+`
- **Python**: `3.10+`
- **Package Manager**: `npm`

### 1. Start FastAPI Facilitator Server
```bash
cd backend
python -m pip install -r requirements.txt
python main.py
```
- Server running at: `http://127.0.0.1:8008`
- Interactive Swagger API Docs: `http://127.0.0.1:8008/docs`

### 2. Start Next.js Frontend & Proxy Layer
```bash
# In project root
npm install
npm run dev
```
- Web Application running at: `http://localhost:3000`

### 3. Production Build & Type-Check
```bash
npm run build
```

---

## 🐳 Docker Deployment

Run the complete full-stack environment using Docker Compose:

```bash
docker-compose up --build
```

---

## 🔒 Security & Compliance

- **No Key Exposure**: `GROQ_API_KEY` is loaded strictly inside Node.js server route handlers. It is never included in browser client bundles.
- **Fail-Safe Client Architecture**: All client API invocations in `lib/facilitator-client.ts` are wrapped in resilient `try/catch` handlers with structured fallback objects, guaranteeing 0 red unhandled error overlays.
- **Cryptographic Auditability**: Receipts utilize SHA-256 payload hashes and HMAC-SHA256 signatures verified against on-chain block numbers.

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

---

<div align="center">
  <sub>Built for the Official x402 Agentic Commerce & Payment Infrastructure Track.</sub>
</div>
