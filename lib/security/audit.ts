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
  // Sorted keys keep the digest stable regardless of insertion order.
  const canonical = JSON.stringify({ seq, at, event, detail }, Object.keys({ seq, at, event, detail }).sort());
  return createHash("sha256").update(prevHash).update(canonical).digest("hex");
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
  return [...chain].reverse().slice(0, limit);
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
