<div align="center">

# ⚡ XMesh

**Eight professional AI tools, metered per request with x402 micropayments on Algorand — and an autonomous agent that buys them itself.**

[![Next.js](https://img.shields.io/badge/Next.js-16.2.12-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![x402-avm](https://img.shields.io/badge/@x402--avm-2.6.1-2563eb?style=flat-square)](https://www.npmjs.com/package/@x402-avm/core)
[![Algorand](https://img.shields.io/badge/Algorand-TestNet-000000?style=flat-square)](https://lora.algokit.io/testnet)
[![Facilitator](https://img.shields.io/badge/Facilitator-GoPlausible-16a34a?style=flat-square)](https://facilitator.goplausible.xyz)
[![MCP](https://img.shields.io/badge/MCP-2024--11--05-7c3aed?style=flat-square)](https://modelcontextprotocol.io)

</div>

---

## The idea

Subscriptions are the wrong shape for agents. An agent that needs one contract review this month should pay for one contract review — not a seat, not a plan, not an API key someone has to provision and rotate.

XMesh is a marketplace of **eight real AI services**, each priced per call in USDC and gated by **HTTP 402**. Any agent can discover them, pay for exactly what it uses, and get a verifiable on-chain receipt. No account, no key, no invoice.

The part that makes it more than a paywall: **the buyer is itself an agent**. Give XMesh a task in English and it screens the input, picks the right tool, checks its own budget, signs an Algorand USDC transfer, and returns the result — with every decision on the record.

---

## The services

| Tool | Price | Does |
| :--- | ---: | :--- |
| `code-review` | $0.02 | Severity-ranked findings on a diff or file, with concrete fixes |
| `contract-risk` | $0.05 | Flags unfavourable clauses with suggested redlines |
| `prompt-guard` | $0.01 | Detects prompt injection before it reaches your model |
| `resume-match` | $0.03 | Scores a resume against a job description, with evidence |
| `meeting-actions` | $0.015 | Turns notes into owned, dated action items |
| `regex-gen` | $0.005 | Natural language to a regex, **executed against your samples** |
| `bug-triage` | $0.01 | Compresses a noisy report into a clean ticket |
| `pitch-deck` | $0.04 | README to a slide-by-slide deck outline |

Prices ladder with real compute cost — which is the point of per-request billing, and impossible under a flat subscription.

Two are worth calling out. `regex-gen` doesn't trust the model: the generated pattern is **executed server-side against your samples** (with a ReDoS guard) so the response reports what the regex actually does. `prompt-guard` is deterministic signature matching, so it can't be argued out of a verdict — and it runs internally on every free-text field as well as being sold.

---

## Architecture

```mermaid
sequenceDiagram
    autonumber
    participant User as Task
    participant Agent as XMesh agent
    participant Server as Resource server
    participant Fac as GoPlausible facilitator
    participant Chain as Algorand TestNet

    User->>Agent: "Review this code for security problems"
    Agent->>Agent: 1. Screen for prompt injection
    Agent->>Agent: 2. Choose tool from catalogue
    Agent->>Agent: 3. Validate body against schema
    Agent->>Agent: 4. Check spend policy

    Agent->>Server: POST /api/x402/resources/code-review
    Server-->>Agent: 402 + PAYMENT-REQUIRED (amount, ASA 10458941, payTo)

    Agent->>Agent: Sign USDC transfer (facilitator pays the fee)
    Agent->>Server: Retry + PAYMENT-SIGNATURE
    Server->>Fac: verify
    Fac->>Chain: simulate
    Fac-->>Server: valid

    Server->>Server: Run the review
    Note over Server: Settles only if the work succeeded
    Server->>Fac: settle
    Fac->>Chain: submit atomic group
    Chain-->>Fac: confirmed
    Server-->>Agent: 200 + PAYMENT-RESPONSE (txId) + findings
```

Four gates run **before** any money moves — injection screening, tool selection, schema validation, spend policy. A malformed or over-budget request never reaches the facilitator and costs nothing. And because settlement is wired through `withX402`, a request whose work *fails* is never charged either.

---

## Security

Autonomous spending is the interesting risk in x402, so these are load-bearing, not decoration.

| Control | Where | What it stops |
| :--- | :--- | :--- |
| **Prompt-injection guard** | `lib/security/prompt-guard.ts` | Injected instructions redirecting the agent's spending. Deterministic — 12 weighted signature rules across 6 categories |
| **Enforced spend policy** | `lib/security/spend-policy.ts` | A runaway or hijacked agent draining its wallet. Per-call cap, rolling budget, call cap, resource allowlist |
| **Server-side clamping** | `setPolicy()` | Policy edits widening authority past the hard ceiling. Values clamp toward *narrower* |
| **Schema validation first** | zod, on every route | Paying for a request that was never going to work |
| **Settle-after-success** | `withX402` | Being charged for a failed execution |
| **Rate limiting** | `lib/security/rate-limit.ts` | Abuse of the free challenge path. Token bucket, tiered per surface |
| **ReDoS guard** | `resource-runner.ts` | Catastrophic backtracking from a generated regex |
| **Hash-chained audit log** | `lib/security/audit.ts` | Silent tampering with the record of what was spent and why |
| **Body size limits** | 128 KB cap | Memory and token-spend abuse |
| **Server-only secrets** | `server-only` imports | Keys reaching the browser bundle |

The audit log is a real chain: each entry commits to the hash of the previous one, and `GET /api/security/audit` recomputes the whole thing and tells you whether it verifies.

Try it: the **Security Console** (`/dashboard/security`) lets you tighten the budget and watch the next purchase get refused, and screen text against the guardrail live.

> **Scope note.** Rate-limit buckets, the spend ledger and the audit chain are in-process, which is correct for a single instance and resets on restart. Behind multiple replicas they belong in Redis or Durable Objects — each is one file behind a narrow interface.

---

## MCP: any agent can buy these tools

XMesh speaks the **Model Context Protocol**, so an MCP-capable agent discovers these services as tools and pays per call:

```bash
curl -s localhost:3000/api/mcp -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Each tool advertises its price in `_meta`, so a budget-aware agent can plan before it spends. `tools/call` runs the full x402 purchase and returns the result plus the transaction id. Methods: `initialize`, `tools/list`, `tools/call`, `ping`.

This is the scalability story — XMesh doesn't need its own UI to be useful. It's a priced tool server any agent runtime can point at.

---

## Quickstart

```bash
npm install
npm run wallet:new     # run twice — once for the buyer, once for the merchant
```

Put the values in `.env.local` (see `.env.example`), then fund and opt in:

- **ALGO** (both accounts) — https://bank.testnet.algorand.network/
- **USDC** (buyer) — https://faucet.circle.com/ → Algorand TestNet

```bash
npm run wallet:optin
npm run wallet:check   # confirms funding and opt-in
npm run dev
```

> An Algorand account cannot receive an ASA before opting in. Skipping this gives
> `asset 10458941 missing from <address>` at verification time. `GET /api/x402/status`
> lists every blocker at once.

Set `GROQ_API_KEY` for live inference and semantic tool routing. Without it the agent falls back to lexical routing and says so in its trace.

### Demo paths

| | |
| :--- | :--- |
| **Autonomous agent** | `/dashboard/agent` — task in, tool chosen, paid, result out. Includes a blocked-injection preset |
| **Raw protocol** | `/dashboard/x402` — pick a tool, edit the JSON body, watch the four steps |
| **Security** | `/dashboard/security` — tighten the budget, watch a purchase get refused, verify the audit chain |
| **CLI** | `npm run x402:demo -- contract-risk` — standalone x402 client, prints a Lora link |

---

## Configuration

| Value | Setting |
| :--- | :--- |
| Network (CAIP-2) | `algorand:SGO1GKSzyE7IEPItTxCByw9x8FmnrCDexi9/cOUJOiI=` |
| Asset | TestNet USDC, ASA `10458941`, 6 decimals |
| Facilitator | `https://facilitator.goplausible.xyz` |
| Scheme | `exact` |
| Explorer | `https://lora.algokit.io/testnet` |

The facilitator supplies a **fee payer**, so payments travel as a 2-transaction atomic group: its fee transaction plus the buyer's signed USDC transfer.

---

## API

| Endpoint | Description |
| :--- | :--- |
| `POST /api/x402/resources/{slug}` | **Paid.** 402 without payment; runs and settles with it |
| `GET /api/x402/resources/{slug}` | Payment terms + JSON Schema, free |
| `GET /api/x402/catalog` | Discovery — everything for sale, with terms |
| `POST /api/agent/run` | Autonomous purchase loop, returns the full decision trace |
| `POST /api/mcp` | MCP JSON-RPC endpoint |
| `GET/POST /api/security/policy` | Read or tighten the enforced spend policy |
| `POST /api/security/guard` | Screen text for prompt injection (free, internal) |
| `GET /api/security/audit` | Hash-chained audit log + verification |
| `GET /api/x402/status` | Readiness: facilitator health, balances, blockers |
| `GET /api/x402/transactions` | Settled payments from the Algorand indexer |
| `GET /api/x402/receipt/{txId}` | On-chain receipt |
| `GET /api/x402/supported` | What the facilitator actually supports |

Paying from any x402 client:

```ts
import { toClientAvmSigner } from "@x402-avm/avm";
import { registerExactAvmScheme } from "@x402-avm/avm/exact/client";
import { x402Client } from "@x402-avm/core/client";
import { wrapFetchWithPayment } from "@x402-avm/fetch";

const client = new x402Client();
registerExactAvmScheme(client, {
  signer: toClientAvmSigner(process.env.AVM_PRIVATE_KEY),
  algodConfig: { algodUrl: "https://testnet-api.algonode.cloud" },
});

const pay = wrapFetchWithPayment(fetch, client);
const response = await pay("http://localhost:3000/api/x402/resources/code-review", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ language: "typescript", code: "…" }),
});
```

---

## Implementation map

| File | Role |
| :--- | :--- |
| `lib/x402/catalog.ts` | The eight services, their prices and zod contracts |
| `lib/x402/server.ts` | `x402ResourceServer` + facilitator client + AVM scheme |
| `lib/x402/buyer.ts` | Buyer agent — signer + `wrapFetchWithPayment` |
| `lib/x402/resource-runner.ts` | The actual tool implementations |
| `lib/agent/planner.ts` | Tool selection, constrained to real slugs |
| `lib/security/*` | Guard, rate limit, spend policy, audit chain |
| `app/api/x402/resources/[slug]/route.ts` | **The paid endpoints** (`withX402`) |
| `app/api/agent/run/route.ts` | The autonomous loop |
| `app/api/mcp/route.ts` | MCP server |

Dependencies: `@x402-avm/core`, `@x402-avm/avm`, `@x402-avm/next`, `@x402-avm/fetch`, `algosdk`, `zod`.

### Everything here is real

There is no mock data anywhere in this repo. Every page reads from Algorand TestNet or
the facilitator, every price is a real quote, every transaction id resolves on Lora.
Earlier revisions carried seven simulated dashboards; they were deleted rather than
labelled, so that anything you click is load-bearing.

### Tests

```bash
npm test        # 116 tests
```

The suite covers the parts where a silent failure would be expensive: that every tool's
worked example satisfies its own schema (otherwise the marketplace's prefilled body is
rejected the moment anyone presses buy), that the guardrail blocks real attacks without
firing on ordinary code and contracts, that the spend policy clamps toward *narrower*
and fails closed on `Infinity`, and that the audit chain's digest actually covers the
contents of `detail`.

Two of those tests earned their keep immediately — see the commit history for the
jailbreak-persona gap and the audit-chain hashing bug they caught.

`npm test`, `npx tsc --noEmit` and `npm run lint` all pass clean.

---

## Troubleshooting

| Symptom | Cause |
| :--- | :--- |
| `asset 10458941 missing from …` | Payer not opted into USDC — `npm run wallet:optin` |
| `overspend` / balance errors | No TestNet USDC — faucet.circle.com |
| `account does not exist` | No TestNet ALGO — bank.testnet.algorand.network |
| 402 twice | Payment rejected; reason is in the `PAYMENT-REQUIRED` header |
| 403 `Blocked by spend policy` | Working as designed — raise the cap in the Security Console |
| `BUYER_NOT_CONFIGURED` | `AVM_PRIVATE_KEY` missing from `.env.local` |

---

## License

MIT. TestNet accounts hold valueless test assets — do not reuse them on MainNet.
