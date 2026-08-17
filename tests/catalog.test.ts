import { describe, expect, it } from "vitest";

import { CATALOG, describeEntry, getEntry } from "@/lib/x402/catalog";

describe("catalogue integrity", () => {
  it("exposes the eight tools named in the brief", () => {
    expect(CATALOG.map((entry) => entry.slug).sort()).toEqual([
      "bug-triage",
      "code-review",
      "contract-risk",
      "meeting-actions",
      "pitch-deck",
      "prompt-guard",
      "regex-gen",
      "resume-match",
    ]);
  });

  it("has unique slugs", () => {
    const slugs = CATALOG.map((entry) => entry.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  // If a worked example does not satisfy its own schema, the marketplace's
  // prefilled body is rejected the moment anyone presses buy.
  it.each(CATALOG.map((entry) => [entry.slug, entry] as const))(
    "%s: the worked example satisfies its own schema",
    (_slug, entry) => {
      const result = entry.inputSchema.safeParse(entry.inputExample);
      expect(result.success, JSON.stringify(result.error?.issues)).toBe(true);
    },
  );

  // The agent maps free-form material into this field, so it must be a real,
  // required field on the schema.
  it.each(CATALOG.map((entry) => [entry.slug, entry] as const))(
    "%s: primaryField is required by the schema",
    (_slug, entry) => {
      expect(entry.inputExample).toHaveProperty(entry.primaryField);

      const withoutPrimary = { ...entry.inputExample };
      delete withoutPrimary[entry.primaryField];
      expect(entry.inputSchema.safeParse(withoutPrimary).success).toBe(false);
    },
  );

  it.each(CATALOG.map((entry) => [entry.slug, entry] as const))(
    "%s: price string and numeric price agree",
    (_slug, entry) => {
      expect(entry.price).toBe(`$${entry.priceUsdc}`);
      expect(entry.priceUsdc).toBeGreaterThan(0);
      expect(entry.priceUsdc).toBeLessThanOrEqual(0.1);
    },
  );

  it("rejects empty strings in the primary field", () => {
    for (const entry of CATALOG) {
      const empty = { ...entry.inputExample, [entry.primaryField]: "   " };
      expect(entry.inputSchema.safeParse(empty).success).toBe(false);
    }
  });

  it("rejects oversized input", () => {
    const entry = getEntry("code-review")!;
    expect(entry.inputSchema.safeParse({ code: "x".repeat(24_001) }).success).toBe(false);
  });

  it("getEntry returns undefined for unknown slugs", () => {
    expect(getEntry("does-not-exist")).toBeUndefined();
  });
});

describe("describeEntry", () => {
  it("emits JSON Schema and never leaks the zod object", () => {
    const described = describeEntry(getEntry("code-review")!);

    expect(described.inputSchema).toMatchObject({ type: "object" });
    // A zod schema would serialise to something unusable over the wire.
    expect(() => JSON.stringify(described)).not.toThrow();
    expect(JSON.parse(JSON.stringify(described)).inputSchema.properties).toHaveProperty("code");
  });

  it("carries the payment terms an agent needs to plan", () => {
    const described = describeEntry(getEntry("contract-risk")!);

    expect(described.asset).toBe("USDC");
    expect(described.assetId).toBe("10458941");
    expect(described.network).toContain("algorand:");
    expect(described.endpoint).toBe("/api/x402/resources/contract-risk");
  });
});
