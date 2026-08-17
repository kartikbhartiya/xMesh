import "server-only";

import { createHash } from "node:crypto";

/**
 * Tamper-evident audit log.
 *
 * Each entry commits to the hash of the previous one, so any edit or deletion
 * inside the chain invalidates every hash after it. This gives a verifiable
 * record of what the agent did and why — which matters once software is
 * spending money without a human in the loop.
 */

export type AuditEvent =
  | "challenge.issued"
  | "payment.verified"
  | "payment.settled"
  | "payment.rejected"
  | "policy.denied"
  | "policy.updated"
  | "guard.blocked"
  | "ratelimit.throttled"
  | "resource.executed"
  | "resource.failed";

export interface AuditEntry {
  seq: number;
  at: string;
  event: AuditEvent;
  /** Non-sensitive structured detail. Never contains keys or full payloads. */
  detail: Record<string, string | number | boolean | null>;
  prevHash: string;
  hash: string;
}

const GENESIS = "0".repeat(64);
const MAX_ENTRIES = 500;

const chain: AuditEntry[] = [];

/**
 * Serialises a value with object keys sorted at every level, so the digest is
 * stable regardless of insertion order.
 *
 * This is deliberately hand-rolled. `JSON.stringify(value, keyArray)` looks like
 * it would do the job, but an array replacer is an allowlist applied at *every*
 * nesting depth — it would silently drop the contents of `detail` and leave them
 * uncommitted, which would make the whole chain unable to detect a tampered
 * amount.
 *
 * @param value - The value to serialise.
 * @returns A canonical string form.
 */
function canonicalize(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;

  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalize(item)}`).join(",")}}`;
}

/**
 * Computes the hash commitment for an entry.
 *
 * @param seq - Entry sequence number.
 * @param at - ISO timestamp.
 * @param event - Event name.
 * @param detail - Structured detail.
 * @param prevHash - Hash of the previous entry.
 * @returns Hex-encoded SHA-256 digest.
 */
function computeHash(
  seq: number,
  at: string,
  event: AuditEvent,
  detail: AuditEntry["detail"],
  prevHash: string,
): string {
  const canonical = canonicalize({ seq, at, event, detail });
  return createHash("sha256").update(prevHash).update(canonical).digest("hex");
}

/**
 * Recomputes the commitment for an entry as it currently stands.
 *
 * Exposed so callers — and tests — can prove that a specific field is covered
 * by the digest.
 *
 * @param entry - The entry to hash.
 * @returns Hex-encoded SHA-256 digest.
 */
export function hashOf(entry: Omit<AuditEntry, "hash">): string {
  return computeHash(entry.seq, entry.at, entry.event, entry.detail, entry.prevHash);
}

/**
 * Appends an event to the audit chain.
 *
 * @param event - The event name.
 * @param detail - Non-sensitive structured detail.
 * @returns The appended entry.
 */
export function append(event: AuditEvent, detail: AuditEntry["detail"] = {}): AuditEntry {
  const prev = chain[chain.length - 1];
  const prevHash = prev?.hash ?? GENESIS;
  const seq = (prev?.seq ?? 0) + 1;
  const at = new Date().toISOString();

  const entry: AuditEntry = {
    seq,
    at,
    event,
    detail,
    prevHash,
    hash: computeHash(seq, at, event, detail, prevHash),
  };

  chain.push(entry);

  // Trimming the head breaks verification of the removed span, which is why
  // verify() reports the range it actually checked.
  if (chain.length > MAX_ENTRIES) chain.shift();

  return entry;
}

/**
 * Returns the most recent entries, newest first.
 *
 * @param limit - Maximum entries to return.
 * @returns The audit entries.
 */
export function recent(limit = 50): AuditEntry[] {
  // Deep copies, so a caller cannot corrupt the retained chain by mutating a
  // returned entry.
  return [...chain]
    .reverse()
    .slice(0, limit)
    .map((entry) => ({ ...entry, detail: { ...entry.detail } }));
}

export interface ChainVerification {
  valid: boolean;
  checked: number;
  brokenAtSeq: number | null;
  from: number | null;
  to: number | null;
}

/**
 * Recomputes every hash in the retained chain.
 *
 * @returns Whether the retained chain is internally consistent.
 */
export function verify(): ChainVerification {
  if (chain.length === 0) {
    return { valid: true, checked: 0, brokenAtSeq: null, from: null, to: null };
  }

  for (let index = 0; index < chain.length; index += 1) {
    const entry = chain[index];
    const expectedPrev = index === 0 ? entry.prevHash : chain[index - 1].hash;

    if (entry.prevHash !== expectedPrev) {
      return {
        valid: false,
        checked: index + 1,
        brokenAtSeq: entry.seq,
        from: chain[0].seq,
        to: chain[chain.length - 1].seq,
      };
    }

    const recomputed = computeHash(entry.seq, entry.at, entry.event, entry.detail, entry.prevHash);
    if (recomputed !== entry.hash) {
      return {
        valid: false,
        checked: index + 1,
        brokenAtSeq: entry.seq,
        from: chain[0].seq,
        to: chain[chain.length - 1].seq,
      };
    }
  }

  return {
    valid: true,
    checked: chain.length,
    brokenAtSeq: null,
    from: chain[0].seq,
    to: chain[chain.length - 1].seq,
  };
}
