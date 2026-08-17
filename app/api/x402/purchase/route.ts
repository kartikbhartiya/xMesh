import { NextRequest, NextResponse } from "next/server";
import { decodePaymentRequiredHeader, decodePaymentResponseHeader } from "@x402-avm/core/http";

import { append } from "@/lib/security/audit";
import { clientKey, consume } from "@/lib/security/rate-limit";
import { evaluate, record } from "@/lib/security/spend-policy";
import { BuyerNotConfiguredError, getPayingFetch } from "@/lib/x402/buyer";
import { CATALOG, getEntry } from "@/lib/x402/catalog";
import { BUYER_ADDRESS, MERCHANT_ADDRESS, NETWORK, explorerTxUrl } from "@/lib/x402/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Purchases move real value, so they are limited harder than challenges. */
const PURCHASE_LIMIT = 20;
const PURCHASE_WINDOW_SECONDS = 60;

/**
 * Extracts the rejection reason the resource server puts in the
 * PAYMENT-REQUIRED header when a submitted payment fails verification.
 *
 * @param response - The 402 response.
 * @returns The reason, or null if absent.
 */
function readRejectionReason(response: Response): string | null {
  const header =
    response.headers.get("PAYMENT-REQUIRED") ?? response.headers.get("X-PAYMENT-REQUIRED");
  if (!header) return null;

  try {
    const challenge = decodePaymentRequiredHeader(header) as { error?: string };
    return challenge.error ?? null;
  } catch {
    return null;
  }
}

/**
 * Reads the settlement header from a response, tolerating both the v2 and v1
 * header spellings.
 *
 * @param response - The response from the protected endpoint.
 * @returns The decoded settlement, or null if absent/unparseable.
 */
function readSettlement(response: Response) {
  const header =
    response.headers.get("PAYMENT-RESPONSE") ?? response.headers.get("X-PAYMENT-RESPONSE");
  if (!header) return null;

  try {
    return decodePaymentResponseHeader(header);
  } catch {
    return null;
  }
}

/**
 * Executes a real x402 purchase as the demo buyer agent.
 *
 * The full protocol runs here: the agent requests the resource, receives HTTP
 * 402 with payment requirements, signs an Algorand USDC transfer, retries, and
 * the GoPlausible facilitator settles it on TestNet.
 *
 * Two gates run before anything is signed — schema validation and the spend
 * policy — so a bad or over-budget request never becomes an on-chain payment.
 *
 * @param request - Request carrying `{ slug, input }`.
 * @returns The resource result plus the on-chain settlement details.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const rate = consume(`purchase:${clientKey(request)}`, PURCHASE_LIMIT, PURCHASE_WINDOW_SECONDS);
  if (!rate.allowed) {
    append("ratelimit.throttled", { scope: "purchase" });
    return NextResponse.json(
      { error: "Rate limit exceeded", retryAfter: rate.retryAfter },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    slug?: string;
    input?: Record<string, unknown>;
  };

  const entry = getEntry(body.slug ?? "");
  if (!entry) {
    return NextResponse.json({ error: `Unknown resource '${body.slug ?? ""}'` }, { status: 400 });
  }

  // Gate 1: the payload must satisfy the resource contract.
  const parsed = entry.inputSchema.safeParse(body.input ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid input — no payment was attempted",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
        example: entry.inputExample,
      },
      { status: 400 },
    );
  }

  // Gate 2: the agent must be within its spend policy.
  const decision = evaluate(entry.slug);
  if (!decision.allowed) {
    append("policy.denied", { resource: entry.slug, reason: decision.reason ?? "denied" });
    return NextResponse.json(
      {
        error: "Blocked by spend policy — no payment was attempted",
        reason: decision.reason,
        policy: decision.policy,
        spentInWindowUsdc: decision.spentInWindowUsdc,
        remainingBudgetUsdc: decision.remainingBudgetUsdc,
      },
      { status: 403 },
    );
  }

  let payingFetch: ReturnType<typeof getPayingFetch>;
  try {
    payingFetch = getPayingFetch();
  } catch (error) {
    if (error instanceof BuyerNotConfiguredError) {
      return NextResponse.json({ error: error.message, code: "BUYER_NOT_CONFIGURED" }, { status: 503 });
    }
    throw error;
  }

  const target = new URL(`/api/x402/resources/${entry.slug}`, new URL(request.url).origin);
  const startedAt = Date.now();

  try {
    const response = await payingFetch(target, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });

    const payload = await response.json().catch(() => ({}));
    const settlement = readSettlement(response);
    const elapsedMs = Date.now() - startedAt;

    if (!response.ok) {
      const reason = readRejectionReason(response);
      return NextResponse.json(
        {
          error: response.status === 402 ? "Payment was rejected" : "Resource request failed",
          status: response.status,
          details:
            reason ?? (typeof payload === "object" ? JSON.stringify(payload) : String(payload)),
          hint:
            response.status === 402
              ? "Check the buyer holds TestNet USDC, is opted into ASA 10458941, and has ALGO for the minimum balance. Run `npm run wallet:check`."
              : undefined,
          elapsedMs,
        },
        { status: 502 },
      );
    }

    const txId = settlement?.transaction ?? null;

    // Budget is consumed only by a payment that actually settled.
    if (txId && settlement?.success) {
      record(entry.slug, entry.priceUsdc);
      append("payment.settled", {
        resource: entry.slug,
        amountUsdc: entry.priceUsdc,
        txId,
        ms: elapsedMs,
      });
    }

    return NextResponse.json({
      resource: {
        slug: entry.slug,
        title: entry.title,
        price: entry.price,
        priceUsdc: entry.priceUsdc,
      },
      settled: Boolean(settlement?.success),
      txId,
      explorerUrl: txId ? explorerTxUrl(txId) : null,
      network: settlement?.network ?? NETWORK,
      payer: settlement?.payer ?? BUYER_ADDRESS,
      payTo: MERCHANT_ADDRESS,
      asset: "USDC",
      elapsedMs,
      result: payload,
      budget: {
        spentInWindowUsdc: decision.spentInWindowUsdc + (txId ? entry.priceUsdc : 0),
        remainingBudgetUsdc: Math.max(
          0,
          decision.remainingBudgetUsdc - (txId ? entry.priceUsdc : 0),
        ),
        dailyLimitUsdc: decision.policy.dailyLimitUsdc,
      },
      settlementError:
        settlement?.success === false ? (settlement.errorMessage ?? settlement.errorReason) : null,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "x402 payment failed",
        details: error instanceof Error ? error.message : String(error),
        hint: "Check the buyer account is funded with TestNet ALGO and USDC and opted into ASA 10458941 (npm run wallet:check).",
      },
      { status: 502 },
    );
  }
}

/**
 * Returns the agent's current budget position, plus a per-resource affordability
 * check, so a client can plan before spending.
 *
 * @returns Budget state and which resources are currently purchasable.
 */
export async function GET(): Promise<NextResponse> {
  const decisions = CATALOG.map((entry) => {
    const decision = evaluate(entry.slug);
    return {
      slug: entry.slug,
      priceUsdc: entry.priceUsdc,
      allowed: decision.allowed,
      reason: decision.reason,
    };
  });

  const current = evaluate(CATALOG[0].slug);

  return NextResponse.json({
    budget: {
      policy: current.policy,
      spentInWindowUsdc: current.spentInWindowUsdc,
      callsInWindow: current.callsInWindow,
      remainingBudgetUsdc: current.remainingBudgetUsdc,
    },
    resources: decisions,
  });
}
