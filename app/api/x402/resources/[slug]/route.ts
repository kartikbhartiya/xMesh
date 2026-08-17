import { NextRequest, NextResponse } from "next/server";
import { withX402, type RouteConfig } from "@x402-avm/next";

import { append } from "@/lib/security/audit";
import { clientKey, consume } from "@/lib/security/rate-limit";
import { describeEntry, getEntry } from "@/lib/x402/catalog";
import { MERCHANT_ADDRESS, NETWORK, USDC_ASA_ID } from "@/lib/x402/config";
import { ResourceExecutionError, runResource } from "@/lib/x402/resource-runner";
import { getResourceServer } from "@/lib/x402/server";

/** algosdk and the AVM signer need the Node runtime, not Edge. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Reject oversized bodies before parsing them. */
const MAX_BODY_BYTES = 128 * 1024;

/** Unpaid challenge requests are cheap but not free — cap them per client. */
const CHALLENGE_LIMIT = 60;
const CHALLENGE_WINDOW_SECONDS = 60;

/**
 * Extracts the resource slug from a request path.
 *
 * @param pathname - The request pathname.
 * @returns The trailing slug segment.
 */
function slugFromPath(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  return segments[segments.length - 1] ?? "";
}

/**
 * The protected work. This only runs once the caller has presented a valid
 * x402 payment; settlement happens after it returns successfully.
 *
 * @param request - The incoming request.
 * @returns The resource result as JSON.
 */
async function paidHandler(request: NextRequest): Promise<NextResponse> {
  const slug = slugFromPath(new URL(request.url).pathname);
  const entry = getEntry(slug);

  if (!entry) {
    return NextResponse.json({ error: "Unknown resource" }, { status: 404 });
  }

  const raw = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const parsed = entry.inputSchema.safeParse(raw);

  if (!parsed.success) {
    // Should be unreachable: the outer handler validates before quoting.
    return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 });
  }

  const startedAt = Date.now();

  try {
    const result = await runResource(entry, parsed.data as Record<string, unknown>);
    append("resource.executed", {
      resource: slug,
      ms: Date.now() - startedAt,
      llmBacked: result.llmBacked,
    });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    append("resource.failed", { resource: slug, reason: message.slice(0, 200) });

    // Returning >=400 prevents settlement, so the caller is not charged for a
    // request the server could not fulfil.
    return NextResponse.json(
      {
        error: error instanceof ResourceExecutionError ? "Resource could not be produced" : "Resource execution failed",
        details: message,
        charged: false,
      },
      { status: 502 },
    );
  }
}

const routeConfig: RouteConfig = {
  accepts: {
    scheme: "exact",
    network: NETWORK,
    payTo: MERCHANT_ADDRESS,
    // Price varies per resource, resolved from the request path.
    price: (context) => getEntry(slugFromPath(context.path))?.price ?? "$0.01",
    maxTimeoutSeconds: 120,
  },
  description: "XMesh paid AI resource, settled in USDC on Algorand TestNet",
  mimeType: "application/json",
  // Without this the 402 body is an empty object, which makes a rejected
  // payment indistinguishable from a missing one.
  unpaidResponseBody: (context) => {
    const entry = getEntry(slugFromPath(context.path));
    const attemptedPayment = Boolean(context.paymentHeader);

    if (attemptedPayment) {
      append("payment.rejected", { resource: entry?.slug ?? "unknown" });
    } else {
      append("challenge.issued", { resource: entry?.slug ?? "unknown", price: entry?.priceUsdc ?? 0 });
    }

    return {
      contentType: "application/json",
      body: {
        error: attemptedPayment ? "Payment was rejected by the facilitator" : "Payment required",
        resource: entry?.slug ?? null,
        price: entry?.price ?? null,
        asset: "USDC",
        assetId: USDC_ASA_ID,
        network: NETWORK,
        payTo: MERCHANT_ADDRESS,
        hint: attemptedPayment
          ? "The signed transfer did not verify. Common causes: the payer holds no TestNet USDC, is not opted into ASA 10458941, or has too little ALGO for the minimum balance. Run `npm run wallet:check`."
          : "Retry with a PAYMENT-SIGNATURE header, or use an x402 client such as @x402-avm/fetch.",
      },
    };
  },
  settlementFailedResponseBody: (_context, settleResult) => {
    append("payment.rejected", { reason: settleResult.errorReason ?? "settlement-failed" });
    return {
      contentType: "application/json",
      body: {
        error: "Settlement failed",
        reason: settleResult.errorReason ?? null,
        message: settleResult.errorMessage ?? null,
      },
    };
  },
};

let cachedHandler: ((request: NextRequest) => Promise<NextResponse>) | null = null;

/**
 * Builds (once) the x402-wrapped handler.
 *
 * @returns The payment-protected route handler.
 */
function getProtectedHandler() {
  if (!cachedHandler) {
    cachedHandler = withX402(paidHandler, routeConfig, getResourceServer());
  }
  return cachedHandler;
}

/**
 * Paid resource endpoint.
 *
 * Order matters here: the request is size-checked, rate-limited and validated
 * against the resource schema *before* any payment is quoted, so a malformed
 * request costs the caller nothing and never reaches the facilitator.
 *
 * @param request - The incoming request.
 * @param context - Route context carrying the dynamic slug.
 * @returns The 402 challenge, a validation error, or the paid result.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
): Promise<NextResponse> {
  const { slug } = await context.params;
  const entry = getEntry(slug);

  if (!entry) {
    return NextResponse.json({ error: `Unknown resource '${slug}'` }, { status: 404 });
  }
  if (!MERCHANT_ADDRESS) {
    return NextResponse.json(
      { error: "MERCHANT_ADDRESS is not configured. See .env.example." },
      { status: 500 },
    );
  }

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "Request body too large", maxBytes: MAX_BODY_BYTES },
      { status: 413 },
    );
  }

  const rate = consume(`resource:${clientKey(request)}`, CHALLENGE_LIMIT, CHALLENGE_WINDOW_SECONDS);
  if (!rate.allowed) {
    append("ratelimit.throttled", { resource: slug, scope: "resource" });
    return NextResponse.json(
      { error: "Rate limit exceeded", retryAfter: rate.retryAfter },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
    );
  }

  const body = await request.text();
  if (body.length > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "Request body too large", maxBytes: MAX_BODY_BYTES },
      { status: 413 },
    );
  }

  let json: unknown;
  try {
    json = body ? JSON.parse(body) : {};
  } catch {
    return NextResponse.json({ error: "Body must be valid JSON" }, { status: 400 });
  }

  const parsed = entry.inputSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid input — no payment was requested",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
        expected: describeEntry(entry).inputSchema,
        example: entry.inputExample,
      },
      { status: 400 },
    );
  }

  // The body stream was consumed above, so hand the x402 layer a fresh request
  // carrying the same payload and headers.
  const replay = new NextRequest(request.url, {
    method: "POST",
    headers: request.headers,
    body,
  });

  const response = await getProtectedHandler()(replay);

  response.headers.set("X-RateLimit-Limit", String(rate.limit));
  response.headers.set("X-RateLimit-Remaining", String(rate.remaining));
  return response;
}

/**
 * Returns the payment terms and input schema for a resource without attempting
 * a purchase, so clients and agents can plan before spending.
 *
 * @param _request - Unused.
 * @param context - Route context carrying the dynamic slug.
 * @returns The resource description.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
): Promise<NextResponse> {
  const { slug } = await context.params;
  const entry = getEntry(slug);

  if (!entry) {
    return NextResponse.json({ error: `Unknown resource '${slug}'` }, { status: 404 });
  }
  return NextResponse.json(describeEntry(entry));
}
