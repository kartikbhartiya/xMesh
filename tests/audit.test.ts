import { describe, expect, it } from "vitest";

import { append, hashOf, recent, verify } from "@/lib/security/audit";

describe("audit chain", () => {
  it("verifies an empty chain", () => {
    // Module state is shared across this file, so this only holds on first use.
    const verification = verify();
    expect(verification.valid).toBe(true);
  });

  it("links each entry to its predecessor", () => {
    const first = append("challenge.issued", { resource: "code-review" });
    const second = append("payment.settled", { resource: "code-review", amountUsdc: 0.02 });

    expect(second.prevHash).toBe(first.hash);
    expect(second.seq).toBe(first.seq + 1);
  });

  it("produces a 64-character hex digest", () => {
    const entry = append("resource.executed", { resource: "regex-gen" });
    expect(entry.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("gives different hashes to otherwise identical events", () => {
    const a = append("challenge.issued", { resource: "bug-triage" });
    const b = append("challenge.issued", { resource: "bug-triage" });
    expect(a.hash).not.toBe(b.hash);
  });

  it("verifies a populated chain", () => {
    append("policy.denied", { resource: "contract-risk", reason: "over cap" });

    const verification = verify();
    expect(verification.valid).toBe(true);
    expect(verification.brokenAtSeq).toBeNull();
    expect(verification.checked).toBeGreaterThan(0);
  });

  it("returns entries newest first, respecting the limit", () => {
    append("guard.blocked", { scope: "test-a" });
    append("guard.blocked", { scope: "test-b" });

    const entries = recent(2);
    expect(entries).toHaveLength(2);
    expect(entries[0].seq).toBeGreaterThan(entries[1].seq);
    expect(entries[0].detail.scope).toBe("test-b");
  });

  // Regression: an array replacer in JSON.stringify is an allowlist applied at
  // every nesting depth, which previously stripped `detail` from the digest and
  // left a tampered amount undetectable. The commitment must cover it.
  it("commits the contents of detail to the digest", () => {
    const entry = append("payment.settled", { resource: "pitch-deck", amountUsdc: 0.04 });

    expect(hashOf(entry)).toBe(entry.hash);

    const tampered = { ...entry, detail: { ...entry.detail, amountUsdc: 0.0001 } };
    expect(hashOf(tampered)).not.toBe(entry.hash);
  });

  it("commits every field of the entry", () => {
    const entry = append("payment.settled", { resource: "code-review", amountUsdc: 0.02 });

    expect(hashOf({ ...entry, seq: entry.seq + 1 })).not.toBe(entry.hash);
    expect(hashOf({ ...entry, at: "1999-01-01T00:00:00.000Z" })).not.toBe(entry.hash);
    expect(hashOf({ ...entry, event: "policy.denied" })).not.toBe(entry.hash);
    expect(hashOf({ ...entry, prevHash: "0".repeat(64) })).not.toBe(entry.hash);
  });

  it("is insensitive to key insertion order in detail", () => {
    const forward = append("resource.executed", { resource: "regex-gen", ms: 12 });
    const reordered = { ...forward, detail: { ms: 12, resource: "regex-gen" } };

    expect(hashOf(reordered)).toBe(forward.hash);
  });

  it("does not hand out references that could corrupt the chain", () => {
    append("guard.blocked", { scope: "isolation-check" });

    const [copy] = recent(1);
    copy.detail.scope = "mutated";
    copy.hash = "0".repeat(64);

    expect(verify().valid).toBe(true);
    expect(recent(1)[0].detail.scope).toBe("isolation-check");
  });
});
