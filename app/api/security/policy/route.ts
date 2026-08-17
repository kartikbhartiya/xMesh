import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { append } from "@/lib/security/audit";
import { clientKey, consume } from "@/lib/security/rate-limit";
import { evaluate, getPolicy, history, reset, setPolicy } from "@/lib/security/spend-policy";
import { CATALOG } from "@/lib/x402/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PolicySchema = z.object({
  maxPerCallUsdc: z.number().min(0).max(1).optional(),
  dailyLimitUsdc: z.number().min(0).max(10).optional(),
  maxCallsPerDay: z.number().int().min(0).max(1000).optional(),
  allowedResources: z.array(z.string()).max(50).optional(),
  windowHours: z.number().int().min(1).max(168).optional(),
  /** Set to true to restore defaults and clear the spend ledger. */
  reset: z.boolean().optional(),
});

/**
 * Returns the active spend policy, current window usage, and whether each
 * resource is currently affordable.
 *
 * @returns The policy state.
 */
export async function GET(): Promise<NextResponse> {
  const current = evaluate(CATALOG[0].slug);

  return NextResponse.json({
    policy: getPolicy(),
    usage: {
      spentInWindowUsdc: current.spentInWindowUsdc,
      callsInWindow: current.callsInWindow,
      remainingBudgetUsdc: current.remainingBudgetUsdc,
    },
    resources: CATALOG.map((entry) => {
      const decision = evaluate(entry.slug);
      return {
        slug: entry.slug,
        title: entry.title,
        priceUsdc: entry.priceUsdc,
        allowed: decision.allowed,
        reason: decision.reason,
      };
    }),
    history: history().slice(0, 50),
  });
}

/**
 * Updates the spend policy. Values are clamped server-side, so a bad input can
 * only narrow the agent's authority, never widen it past the hard ceiling.
 *
 * @param request - Request carrying a partial policy.
 * @returns The resulting policy.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const rate = consume(`policy:${clientKey(request)}`, 20, 60);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded", retryAfter: rate.retryAfter },
      { status: 429 },
    );
  }

  const parsed = PolicySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid policy",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  if (parsed.data.reset) {
    reset();
    append("policy.updated", { action: "reset" });
    return NextResponse.json({ policy: getPolicy(), reset: true });
  }

  const update = { ...parsed.data };
  delete update.reset;
  const policy = setPolicy(update);

  append("policy.updated", {
    maxPerCallUsdc: policy.maxPerCallUsdc,
    dailyLimitUsdc: policy.dailyLimitUsdc,
    maxCallsPerDay: policy.maxCallsPerDay,
    allowedResources: policy.allowedResources.join(",") || "all",
  });

  return NextResponse.json({ policy });
}
