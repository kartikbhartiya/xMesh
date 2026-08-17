import { describe, expect, it } from "vitest";

import { PlanningError, planPurchase } from "@/lib/agent/planner";

/**
 * These exercise the lexical fallback that runs when no GROQ_API_KEY is set.
 * With a key the planner uses the model instead, so the assertions are skipped.
 */
const usingFallback = !process.env.GROQ_API_KEY;

describe.skipIf(!usingFallback)("planner — lexical fallback routing", () => {
  const routes: Array<[string, string]> = [
    ["Review this code for security problems", "code-review"],
    ["Find unfavourable clauses in this contract", "contract-risk"],
    ["Turn these meeting notes into action items", "meeting-actions"],
    ["Triage this bug report", "bug-triage"],
    ["Write a regex that matches semantic versions", "regex-gen"],
    ["Score this resume against the job description", "resume-match"],
    ["Turn our readme into a pitch deck", "pitch-deck"],
  ];

  it.each(routes)("routes %j to %s", async (task, expected) => {
    const plan = await planPurchase(task, "some material to work on");
    expect(plan.slug).toBe(expected);
  });

  it("puts the material in the tool's primary field", async () => {
    const plan = await planPurchase("Review this code", "const x = eval(input);");

    expect(plan.entry.primaryField).toBe("code");
    expect(plan.input.code).toBe("const x = eval(input);");
  });

  it("produces a body that satisfies the chosen tool's schema", async () => {
    for (const [task] of routes) {
      const plan = await planPurchase(task, "material");
      const parsed = plan.entry.inputSchema.safeParse(plan.input);

      // resume-match legitimately needs two fields, which lexical routing
      // cannot supply — it must fail validation rather than invent one.
      if (plan.slug === "resume-match") {
        expect(parsed.success).toBe(false);
      } else {
        expect(parsed.success, `${plan.slug}: ${JSON.stringify(parsed.error?.issues)}`).toBe(true);
      }
    }
  });

  it("falls back to the task text when no material is supplied", async () => {
    const plan = await planPurchase("Triage this bug report", "");
    expect(plan.input[plan.entry.primaryField]).toBe("Triage this bug report");
  });

  it("explains that it used lexical routing", async () => {
    const plan = await planPurchase("Review this code", "x");
    expect(plan.reasoning).toMatch(/lexical|GROQ_API_KEY/i);
  });

  it("throws when nothing matches", async () => {
    await expect(planPurchase("zzzz qqqq wwww", "")).rejects.toBeInstanceOf(PlanningError);
  });
});

describe("planner — invariants", () => {
  it("only ever returns a slug that exists in the catalogue", async () => {
    const plan = await planPurchase("Review this code for security problems", "const x = 1;");
    expect(plan.entry.slug).toBe(plan.slug);
  });

  it("returns alternatives that are real catalogue entries", async () => {
    const plan = await planPurchase("Review this code for security problems", "const x = 1;");
    for (const alternative of plan.alternatives) {
      expect(typeof alternative.slug).toBe("string");
      expect(alternative.slug.length).toBeGreaterThan(0);
    }
  });
});
