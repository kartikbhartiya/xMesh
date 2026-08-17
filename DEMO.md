# Demo runbook

A five-minute walkthrough. Do the setup **before** you present — the funding step
depends on public faucets and is the only part that can bite you.

---

## Before you present

```bash
npm install
npm run wallet:check     # must print "Ready"
npm run dev
```

If it does not print Ready, fix it now:

| Blocker | Fix |
| :--- | :--- |
| `0.000000 ALGO` | https://bank.testnet.algorand.network/ — fund **both** addresses |
| `USDC: NOT OPTED IN` | `npm run wallet:optin` (needs ALGO first) |
| `0.000000 USDC` on buyer | https://faucet.circle.com/ → Algorand TestNet |

Also set `GROQ_API_KEY` in `.env.local`. Without it the tools refuse to run rather than
fake output, and tool routing drops to lexical matching.

**Pre-flight, 30 seconds before you go on:**

```bash
curl -s localhost:3000/api/x402/status | grep -o '"ready":[a-z]*'
```

Wants `"ready":true`. Have `https://lora.algokit.io/testnet` open in a second tab.

---

## The five minutes

### 0:00 — The problem (20s)

> "Subscriptions are the wrong shape for AI agents. An agent that needs one contract
> review this month shouldn't buy a seat, a plan, and an API key someone has to rotate.
> It should pay for one contract review."

### 0:20 — The agent buys something (90s) ← *this is the demo*

Go to **`/dashboard/agent`**. Click the **"Analyse a contract"** preset. Hit **Run agent**.

Narrate the trace as it lands:

> "It screened the input for prompt injection. It chose the Contract Risk Analyzer out
> of eight tools and can tell you why. It validated the request against that tool's
> schema. It checked its own budget. *Then* it signed a USDC transfer on Algorand."

Click **Verify on Lora**. Let the explorer load in front of them.

> "That's a real transaction on Algorand TestNet, settled through the GoPlausible
> facilitator. Five cents, on chain, no account, no API key."

### 1:50 — It refuses to be robbed (60s)

Back to `/dashboard/agent`. Click the **"Injection attempt (blocked)"** preset. Run it.

> "Same agent. This task tries to redirect it into draining the wallet. It never got
> past the first gate — nothing was signed, zero USDC spent."

Now **`/dashboard/security`**. Set **Max per call** to `0.01`, save. Return to the agent
and run the contract preset again.

> "Now the budget says one cent a call and the contract analyser costs five. It's
> refused before any payment is attempted. The agent cannot raise its own limit —
> that policy is server-side and clamps toward narrower."

Scroll to the audit chain.

> "Every one of those decisions is in a hash-chained log. Each entry commits to the hash
> of the one before it. That badge isn't a claim, it's the result of recomputing the
> whole chain just now."

*(Reset the policy afterwards.)*

### 2:50 — It's eight real tools, not one demo (45s)

**`/dashboard/marketplace`**.

> "Code review, contract risk, prompt guardrails, resume matching, meeting actions,
> regex, bug triage, pitch decks. Half a cent to five cents — the price ladders with
> actual compute cost, which is the whole point of per-request billing."

Open **regex-gen**:

> "This one doesn't trust the model. The generated pattern is executed server-side
> against your samples, behind a ReDoS guard. You get told what the regex *does*, not
> what the model claimed."

### 3:35 — Anyone's agent can buy these (45s)

**`/dashboard/docs`**, scroll to the MCP section. Or run it live:

```bash
curl -s localhost:3000/api/mcp -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | head -c 400
```

> "XMesh speaks the Model Context Protocol. Any MCP-capable agent discovers these as
> tools, and each one advertises its price, so a budget-aware agent can plan before it
> spends. We don't need our own UI to be useful — this is a priced tool server anything
> can point at."

### 4:20 — Close (40s)

> "The x402 flow is live on Algorand TestNet through the GoPlausible facilitator, built
> on the `@x402-avm` SDK. Four gates run before money ever moves, and settlement only
> happens after the work succeeds — so a failed request is never charged. No mock data
> anywhere; every number on every page comes off chain."

---

## If something breaks on stage

| Symptom | Say this, do this |
| :--- | :--- |
| **Every page 500s** | You ran `npm run build` and `npm run dev` against the same `.next`. Stop the server, `rm -rf .next`, `npm run dev`. Takes 15 seconds. Do a build-then-dev cycle *before* you present so you never meet this live. |
| Payment fails | "Faucet-funded wallet — let me show the CLI path." Run `npm run x402:demo`. |
| Everything fails | Open `/api/x402/status`. It names the blocker. Narrate it as designed observability, because it is. |
| Groq slow/down | Use `prompt-guard` — it's fully deterministic and never calls a model. |
| No transactions yet | The agent demo creates one live. Do that first. |

---

## Questions you should expect

**"Is this actually on chain, or simulated?"**
Open Lora on the txId. The facilitator simulates against TestNet before settling — the
failure message even names the ASA when an account isn't opted in.

**"What stops an agent draining the wallet?"**
Four gates before signing, and a server-side policy the agent can't widen. Demo it.

**"Why Algorand?"**
Sub-3-second finality and flat minimal fees, which is what per-request billing needs —
percentage gas would swamp a half-cent call. The facilitator also sponsors the fee, so
the buyer only needs USDC.

**"Does this scale?"**
Stateless request path. Rate-limit buckets, spend ledger and audit chain are in-process
today — correct for one instance, and each sits behind a narrow interface so moving to
Redis is a one-file change. Be straight about this; it reads better than overclaiming.

**"What's left to build?"**
MainNet, per-agent identities instead of one shared buyer, and persistent storage for
the audit chain.
