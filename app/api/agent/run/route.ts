import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { PlanningError, planPurchase } from "@/lib/agent/planner";
import { append } from "@/lib/security/audit";
import { screenPrompt } from "@/lib/security/prompt-guard";
import { clientKey, consume } from "@/lib/security/rate-limit";
import { evaluate } from "@/lib/security/spend-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RequestSchema = z.object({
  task: z.string().trim().min(1, "task must not be empty").max(2_000),
  content: z.string().max(24_000).optional().default(""),
});

interface TraceStep {
  step: string;
  status: "ok" | "blocked" | "failed";
  ms: number;
  detail: string;
  data?: unknown;
}

/**
 * Runs the autonomous purchase loop: understand the task, choose a tool, check
 * the budget, pay for it on Algorand, return the result.
 *
 * Every stage is recorded in a trace so the decision — and the money — can be
 * audited after the fact.
 *
 * @param request - Request carrying `{ task, content }`.
 * @returns The trace, the settlement and the tool's output.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const rate = consume(`agent:${clientKey(request)}`, 10, 60);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded", retryAfter: rate.retryAfter },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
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

  const { task, content } = parsed.data;
  const trace: TraceStep[] = [];
  const startedAt = Date.now();

  const mark = (step: string, status: TraceStep["status"], detail: string, data?: unknown) => {
    trace.push({ step, status, ms: Date.now() - startedAt, detail, data });
  };

  // Stage 1 — screen the task itself. The task text steers tool selection, so
  // an injection here is an attempt to redirect the agent's spending.
  const taskVerdict = screenPrompt(task, true);
  if (taskVerdict.verdict === "block") {
    append("guard.blocked", { scope: "agent-task", riskScore: taskVerdict.riskScore });
    mark("guard", "blocked", `Task blocked by the prompt guardrail (risk ${taskVerdict.riskScore}/100).`, taskVerdict);
    return NextResponse.json(
      {
        error: "Task blocked by the prompt guardrail",
        verdict: taskVerdict,
        trace,
        totalSpentUsdc: 0,
      },
      { status: 400 },
    );
  }
  mark(
    "guard",
    "ok",
    taskVerdict.verdict === "flag"
      ? `Task flagged (risk ${taskVerdict.riskScore}/100) and treated as untrusted.`
      : "Task passed injection screening.",
    taskVerdict,
  );

  // Stage 2 — choose a tool.
  let plan;
  try {
    plan = await planPurchase(task, content);
    mark("plan", "ok", `Selected ${plan.entry.title} (${plan.entry.price} USDC).`, {
      slug: plan.slug,
      reasoning: plan.reasoning,
      alternatives: plan.alternatives,
      price: plan.entry.priceUsdc,
    });
  } catch (error) {
    const message = error instanceof PlanningError ? error.message : "Planning failed.";
    mark("plan", "failed", message);
    return NextResponse.json({ error: message, trace, totalSpentUsdc: 0 }, { status: 422 });
  }

  // Stage 3 — validate the planner's proposed body against the real schema.
  const validated = plan.entry.inputSchema.safeParse(plan.input);
  if (!validated.success) {
    const detail = validated.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    mark("validate", "failed", `Planner produced an invalid request body — ${detail}`);
    return NextResponse.json(
      { error: "The planner produced an invalid request body. No payment was attempted.", detail, trace, totalSpentUsdc: 0 },
      { status: 422 },
    );
  }
  mark("validate", "ok", "Request body satisfies the resource schema.");

  // Stage 4 — spend policy.
  const decision = evaluate(plan.slug);
  if (!decision.allowed) {
    append("policy.denied", { resource: plan.slug, reason: decision.reason ?? "denied" });
    mark("policy", "blocked", decision.reason ?? "Blocked by spend policy.", {
      spentInWindowUsdc: decision.spentInWindowUsdc,
      remainingBudgetUsdc: decision.remainingBudgetUsdc,
      policy: decision.policy,
    });
    return NextResponse.json(
      {
        error: "Blocked by spend policy — no payment was attempted",
        reason: decision.reason,
        plan: { slug: plan.slug, title: plan.entry.title, price: plan.entry.price },
        trace,
        totalSpentUsdc: 0,
      },
      { status: 403 },
    );
  }
  mark(
    "policy",
    "ok",
    `Within budget: ${decision.remainingBudgetUsdc.toFixed(4)} of ${decision.policy.dailyLimitUsdc} USDC remaining.`,
    { remainingBudgetUsdc: decision.remainingBudgetUsdc, policy: decision.policy },
  );

  // Stage 5 — pay. Delegated to the purchase route so there is exactly one
  // code path that moves money.
  const origin = new URL(request.url).origin;
  const paymentStartedAt = Date.now();

  const response = await fetch(`${origin}/api/x402/purchase`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug: plan.slug, input: validated.data }),
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok || !payload.txId) {
    mark(
      "pay",
      "failed",
      payload.error ?? `Payment failed with HTTP ${response.status}.`,
      { details: payload.details ?? null, hint: payload.hint ?? null },
    );
    return NextResponse.json(
      {
        error: payload.error ?? "Payment failed",
        details: payload.details ?? null,
        hint: payload.hint ?? null,
        plan: { slug: plan.slug, title: plan.entry.title, price: plan.entry.price },
        trace,
        totalSpentUsdc: 0,
      },
      { status: 502 },
    );
  }

  mark(
    "pay",
    "ok",
    `Settled ${plan.entry.priceUsdc} USDC on Algorand TestNet in ${Date.now() - paymentStartedAt}ms.`,
    { txId: payload.txId, explorerUrl: payload.explorerUrl, payer: payload.payer },
  );

  mark("result", "ok", "Tool output returned.");

  return NextResponse.json({
    task,
    plan: {
      slug: plan.slug,
      title: plan.entry.title,
      price: plan.entry.price,
      reasoning: plan.reasoning,
      alternatives: plan.alternatives,
      input: validated.data,
    },
    payment: {
      txId: payload.txId,
      explorerUrl: payload.explorerUrl,
      amountUsdc: plan.entry.priceUsdc,
      payer: payload.payer,
      payTo: payload.payTo,
    },
    budget: payload.budget,
    result: payload.result,
    trace,
    totalMs: Date.now() - startedAt,
    totalSpentUsdc: plan.entry.priceUsdc,
  });
}
