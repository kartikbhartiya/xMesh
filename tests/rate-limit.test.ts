import { describe, expect, it } from "vitest";

import { clientKey, consume } from "@/lib/security/rate-limit";

/** Unique bucket per test, since the limiter holds process-wide state. */
let counter = 0;
const bucket = () => `test-bucket-${counter++}`;

describe("rate limiter", () => {
  it("allows up to the limit then refuses", () => {
    const key = bucket();

    for (let i = 0; i < 5; i += 1) {
      expect(consume(key, 5, 60).allowed).toBe(true);
    }

    const blocked = consume(key, 5, 60);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfter).toBeGreaterThan(0);
  });

  it("counts down the remaining budget", () => {
    const key = bucket();

    expect(consume(key, 3, 60).remaining).toBe(2);
    expect(consume(key, 3, 60).remaining).toBe(1);
    expect(consume(key, 3, 60).remaining).toBe(0);
  });

  it("keeps buckets independent", () => {
    const a = bucket();
    const b = bucket();

    consume(a, 1, 60);
    expect(consume(a, 1, 60).allowed).toBe(false);
    expect(consume(b, 1, 60).allowed).toBe(true);
  });

  it("refills over time", async () => {
    const key = bucket();

    // A 2-token bucket over 1 second refills one token every ~500ms.
    expect(consume(key, 2, 1).allowed).toBe(true);
    expect(consume(key, 2, 1).allowed).toBe(true);
    expect(consume(key, 2, 1).allowed).toBe(false);

    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(consume(key, 2, 1).allowed).toBe(true);
  });

  it("reports the configured limit back to the caller", () => {
    expect(consume(bucket(), 42, 60).limit).toBe(42);
  });

  it("a zero-capacity bucket refuses immediately", () => {
    expect(consume(bucket(), 0, 60).allowed).toBe(false);
  });
});

describe("clientKey", () => {
  it("prefers the first x-forwarded-for entry", () => {
    const request = new Request("http://localhost/", {
      headers: { "x-forwarded-for": "203.0.113.7, 70.41.3.18" },
    });
    expect(clientKey(request)).toBe("203.0.113.7");
  });

  it("falls back to x-real-ip", () => {
    const request = new Request("http://localhost/", { headers: { "x-real-ip": "198.51.100.4" } });
    expect(clientKey(request)).toBe("198.51.100.4");
  });

  it("falls back to a constant when no proxy headers are present", () => {
    expect(clientKey(new Request("http://localhost/"))).toBe("local");
  });

  it("does not throw on a malformed header", () => {
    const request = new Request("http://localhost/", { headers: { "x-forwarded-for": "   ,  ," } });
    expect(() => clientKey(request)).not.toThrow();
  });
});
