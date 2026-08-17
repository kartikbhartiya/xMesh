import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { append } from "@/lib/security/audit";
import { screenPrompt } from "@/lib/security/prompt-guard";
import { clientKey, consume } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RequestSchema = z.object({
  input: z.string().min(1).max(24_000),
  strict: z.boolean().optional(),
});

/**
 * Free internal screening endpoint used by the security console.
 *
 * The paid `prompt-guard` resource runs the same logic; this route exists so
 * operators can test their own guardrail without spending USDC on every check.
 *
 * @param request - Request carrying `{ input, strict }`.
 * @returns The guard verdict.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const rate = consume(`guard:${clientKey(request)}`, 60, 60);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded", retryAfter: rate.retryAfter },
      { status: 429 },
    );
  }

  const parsed = RequestSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid request",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const verdict = screenPrompt(parsed.data.input, parsed.data.strict ?? false);

  if (verdict.verdict === "block") {
    append("guard.blocked", { scope: "console", riskScore: verdict.riskScore });
  }

  return NextResponse.json(verdict);
}
