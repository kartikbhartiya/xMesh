import { beforeEach, describe, expect, it } from "vitest";

import { evaluate, getPolicy, history, record, reset, setPolicy } from "@/lib/security/spend-policy";

beforeEach(() => {
  reset();
});

describe("spend policy — defaults", () => {
  it("starts with a conservative default policy", () => {
    const policy = getPolicy();
    expect(policy.maxPerCallUsdc).toBe(0.1);
    expect(policy.dailyLimitUsdc).toBe(1);
    expect(policy.maxCallsPerDay).toBe(100);
    expect(policy.allowedResources).toEqual([]);
  });

  it("allows an affordable purchase by default", () => {
    const decision = evaluate("code-review");
    expect(decision.allowed).toBe(true);
    expect(decision.reason).toBeNull();
  });

  it("returns a copy, so callers cannot mutate the live policy", () => {
    const policy = getPolicy();
    policy.dailyLimitUsdc = 999;
    expect(getPolicy().dailyLimitUsdc).toBe(1);
  });
});

describe("spend policy — enforcement", () => {
  it("refuses a call priced above the per-call cap", () => {
    setPolicy({ maxPerCallUsdc: 0.01 });

    const decision = evaluate("contract-risk"); // $0.05
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toContain("per-call cap");
  });

  it("refuses an unknown resource", () => {
    const decision = evaluate("nope");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toContain("Unknown resource");
  });

  it("enforces the resource allowlist when set", () => {
    setPolicy({ allowedResources: ["regex-gen"] });

    expect(evaluate("regex-gen").allowed).toBe(true);
    expect(evaluate("code-review").allowed).toBe(false);
    expect(evaluate("code-review").reason).toContain("does not allow");
  });

  it("drops unknown slugs from the allowlist rather than trusting them", () => {
    setPolicy({ allowedResources: ["regex-gen", "not-a-real-tool"] });
    expect(getPolicy().allowedResources).toEqual(["regex-gen"]);
  });

  it("exhausts the rolling budget and then refuses", () => {
    setPolicy({ dailyLimitUsdc: 0.05 });

    record("code-review", 0.02);
    record("code-review", 0.02);

    const decision = evaluate("code-review"); // needs 0.02, only 0.01 left
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toContain("Budget exhausted");
    expect(decision.remainingBudgetUsdc).toBeCloseTo(0.01, 6);
  });

  it("enforces the call cap independently of the budget", () => {
    setPolicy({ maxCallsPerDay: 2, dailyLimitUsdc: 10 });

    record("regex-gen", 0.005);
    record("regex-gen", 0.005);

    const decision = evaluate("regex-gen");
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toContain("Call cap reached");
  });

  it("tracks spend and call counts accurately", () => {
    record("code-review", 0.02);
    record("regex-gen", 0.005);

    const decision = evaluate("code-review");
    expect(decision.spentInWindowUsdc).toBeCloseTo(0.025, 6);
    expect(decision.callsInWindow).toBe(2);
  });
});

describe("spend policy — clamping", () => {
  // The dashboard can post here, so a bad value must narrow authority, never
  // widen it past the hard ceiling.
  it("clamps values above the hard ceiling", () => {
    const policy = setPolicy({
      maxPerCallUsdc: 999,
      dailyLimitUsdc: 999,
      maxCallsPerDay: 999_999,
      windowHours: 99_999,
    });

    expect(policy.maxPerCallUsdc).toBe(1);
    expect(policy.dailyLimitUsdc).toBe(10);
    expect(policy.maxCallsPerDay).toBe(1000);
    expect(policy.windowHours).toBe(168);
  });

  it("clamps negative values to the floor", () => {
    const policy = setPolicy({ maxPerCallUsdc: -5, dailyLimitUsdc: -1, maxCallsPerDay: -10 });

    expect(policy.maxPerCallUsdc).toBe(0);
    expect(policy.dailyLimitUsdc).toBe(0);
    expect(policy.maxCallsPerDay).toBe(0);
  });

  // Fails closed: a non-finite value collapses to the floor, not the ceiling,
  // so asking for an infinite budget yields no budget at all.
  it("falls back to the floor for non-finite values", () => {
    const policy = setPolicy({ maxPerCallUsdc: Number.NaN, dailyLimitUsdc: Number.POSITIVE_INFINITY });

    expect(policy.maxPerCallUsdc).toBe(0);
    expect(policy.dailyLimitUsdc).toBe(0);
    expect(evaluate("regex-gen").allowed).toBe(false);
  });

  it("a zero budget blocks everything", () => {
    setPolicy({ maxPerCallUsdc: 0 });
    expect(evaluate("regex-gen").allowed).toBe(false);
  });
});

describe("spend policy — ledger", () => {
  it("returns history newest first", () => {
    record("code-review", 0.02);
    record("regex-gen", 0.005);

    const entries = history();
    expect(entries[0].slug).toBe("regex-gen");
    expect(entries[1].slug).toBe("code-review");
  });

  it("reset clears the ledger and restores defaults", () => {
    setPolicy({ dailyLimitUsdc: 0.01 });
    record("code-review", 0.02);

    reset();

    expect(history()).toHaveLength(0);
    expect(getPolicy().dailyLimitUsdc).toBe(1);
  });
});
