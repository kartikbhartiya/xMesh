/**
 * Runs a real x402 payment from the command line, independently of the web UI.
 *
 * This is a standalone x402 client: it requests a protected resource, receives
 * the HTTP 402 challenge, signs an Algorand USDC transfer, retries, and prints
 * the settled transaction id with a Lora explorer link.
 *
 * Usage:
 *   npm run dev            # in another terminal
 *   npm run x402:demo             -> buys the code reviewer
 *   npm run x402:demo -- contract-risk
 */
import { toClientAvmSigner } from "@x402-avm/avm";
import { registerExactAvmScheme } from "@x402-avm/avm/exact/client";
import { x402Client } from "@x402-avm/core/client";
import { decodePaymentRequiredHeader, decodePaymentResponseHeader } from "@x402-avm/core/http";
import { wrapFetchWithPayment } from "@x402-avm/fetch";

process.loadEnvFile(".env.local");

const SLUG = process.argv[2] ?? "code-review";
const BASE_URL = process.env.DEMO_BASE_URL ?? "http://localhost:3000";
const ALGOD = process.env.NEXT_PUBLIC_ALGOD_SERVER ?? "https://testnet-api.algonode.cloud";
const EXPLORER = process.env.NEXT_PUBLIC_ALGO_EXPLORER ?? "https://lora.algokit.io/testnet";
const PRIVATE_KEY = process.env.AVM_PRIVATE_KEY;

if (!PRIVATE_KEY) {
  console.error("AVM_PRIVATE_KEY is not set in .env.local. Run: npm run wallet:new");
  process.exit(1);
}

const target = `${BASE_URL}/api/x402/resources/${SLUG}`;
// Use the resource's own worked example so the demo always sends a valid body.
const catalog = await fetch(`${BASE_URL}/api/x402/catalog`).then((response) => response.json());
const entry = (catalog.resources ?? []).find((resource) => resource.slug === SLUG);

if (!entry) {
  const available = (catalog.resources ?? []).map((resource) => resource.slug).join(", ");
  console.error(`Unknown resource '${SLUG}'. Available: ${available}`);
  process.exit(1);
}

const body = JSON.stringify(entry.inputExample);

console.log(`\nx402 demo — ${target}\n`);

// Step 1: unpaid request, to show the challenge the server issues.
const challengeResponse = await fetch(target, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body,
});

console.log(`1. Unpaid request      -> HTTP ${challengeResponse.status}`);

const challengeHeader =
  challengeResponse.headers.get("PAYMENT-REQUIRED") ?? challengeResponse.headers.get("X-PAYMENT-REQUIRED");

if (challengeHeader) {
  const challenge = decodePaymentRequiredHeader(challengeHeader);
  const accepts = challenge.accepts?.[0] ?? {};
  console.log(`2. Challenge received  -> ${accepts.amount} units of asset ${accepts.asset}`);
  console.log(`                          network ${accepts.network}`);
  console.log(`                          payTo   ${accepts.payTo}`);
}

// Step 2: pay and retry, handled by the x402 client.
const signer = toClientAvmSigner(PRIVATE_KEY);
const client = new x402Client();
registerExactAvmScheme(client, { signer, algodConfig: { algodUrl: ALGOD } });
const payingFetch = wrapFetchWithPayment(fetch, client);

console.log("3. Signing and paying  -> submitting to the GoPlausible facilitator…");

const startedAt = Date.now();

try {
  const paidResponse = await payingFetch(target, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });

  const elapsed = Date.now() - startedAt;
  const payload = await paidResponse.json().catch(() => ({}));

  if (!paidResponse.ok) {
    // On a rejected payment the reason travels in the PAYMENT-REQUIRED header,
    // not the body.
    const rejectionHeader =
      paidResponse.headers.get("PAYMENT-REQUIRED") ?? paidResponse.headers.get("X-PAYMENT-REQUIRED");
    let reason = null;
    if (rejectionHeader) {
      try {
        reason = decodePaymentRequiredHeader(rejectionHeader).error ?? null;
      } catch {
        reason = null;
      }
    }

    console.error(`\nFailed: HTTP ${paidResponse.status}`);
    if (reason) console.error(`Reason: ${reason}`);
    if (Object.keys(payload).length > 0) console.error(JSON.stringify(payload, null, 2));
    console.error("\nCheck funding and opt-in with: npm run wallet:check");
    process.exit(1);
  }

  const settlementHeader =
    paidResponse.headers.get("PAYMENT-RESPONSE") ?? paidResponse.headers.get("X-PAYMENT-RESPONSE");
  const settlement = settlementHeader ? decodePaymentResponseHeader(settlementHeader) : null;

  console.log(`4. Settled             -> HTTP ${paidResponse.status} in ${elapsed}ms\n`);

  if (settlement?.transaction) {
    console.log(`   Transaction: ${settlement.transaction}`);
    console.log(`   Payer:       ${settlement.payer ?? "—"}`);
    console.log(`   Explorer:    ${EXPLORER}/transaction/${settlement.transaction}\n`);
  } else {
    console.log("   No settlement header returned.\n");
  }

  console.log("   Resource response:");
  console.log(JSON.stringify(payload, null, 2));
} catch (error) {
  console.error(`\nPayment failed: ${error?.message ?? error}`);
  console.error("Check funding and opt-in with: npm run wallet:check");
  process.exit(1);
}
