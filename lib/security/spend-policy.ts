import "server-only";

import { CATALOG, getEntry } from "@/lib/x402/catalog";

/**
 * Server-enforced spend policy for the built-in buyer agent.
 *
 * This is the control that stops an autonomous agent — or a prompt-injected
 * one — from draining its own wallet. It is checked *before* a payment is
 * signed, so a rejected call costs nothing. The agent cannot raise its own
 * limits: the policy lives server-side and the agent never sees the setter.
 */

export interface SpendPolicy {
  /** Maximum USDC for any single call. */
  maxPerCallUsdc: number;
  /** Maximum USDC across the rolling window. */
  dailyLimitUsdc: number;
  /** Maximum number of calls in the rolling window. */
  maxCallsPerDay: number;
  /** Resources the agent may buy. Empty means all. */
  allowedResources: string[];
  /** Rolling window length in hours. */
  windowHours: number;
}

export interface SpendRecord {
  slug: string;
  amountUsdc: number;
  at: number;
}

export interface PolicyDecision {
  allowed: boolean;
  reason: string | null;
  spentInWindowUsdc: number;
  callsInWindow: number;
  remainingBudgetUsdc: number;
  policy: SpendPolicy;
}

const DEFAULT_POLICY: SpendPolicy = {
  maxPerCallUsdc: 0.1,
  dailyLimitUsdc: 1.0,
  maxCallsPerDay: 100,
  allowedResources: [],
  windowHours: 24,
};

let policy: SpendPolicy = { ...DEFAULT_POLICY };
const ledger: SpendRecord[] = [];

/**
 * Returns the active policy.
 *
 * @returns A copy of the current policy.
 */
export function getPolicy(): SpendPolicy {
  return { ...policy };
}

/**
 * Updates the policy, clamping every field to a safe range.
 *
 * Clamping matters because this is reachable from the dashboard: a bad value
 * should narrow the blast radius, never widen it beyond the hard ceiling.
 *
 * @param update - Partial policy to merge.
 * @returns The resulting policy.
 */
export function setPolicy(update: Partial<SpendPolicy>): SpendPolicy {
  const clamp = (value: number, min: number, max: number) =>
    Number.isFinite(value) ? Math.min(Math.max(value, min), max) : min;

  const known = new Set(CATALOG.map((entry) => entry.slug));

  policy = {
    maxPerCallUsdc: clamp(update.maxPerCallUsdc ?? policy.maxPerCallUsdc, 0, 1),
    dailyLimitUsdc: clamp(update.dailyLimitUsdc ?? policy.dailyLimitUsdc, 0, 10),
    maxCallsPerDay: Math.round(clamp(update.maxCallsPerDay ?? policy.maxCallsPerDay, 0, 1000)),
    allowedResources: (update.allowedResources ?? policy.allowedResources).filter((slug) =>
      known.has(slug),
    ),
    windowHours: Math.round(clamp(update.windowHours ?? policy.windowHours, 1, 168)),
  };

  return getPolicy();
}

/** Spend records inside the current rolling window. */
function recordsInWindow(): SpendRecord[] {
  const cutoff = Date.now() - policy.windowHours * 3600_000;
  return ledger.filter((record) => record.at >= cutoff);
}

/**
 * Decides whether a purchase is permitted, without recording it.
 *
 * @param slug - The resource being bought.
 * @returns The decision and the current budget position.
 */
export function evaluate(slug: string): PolicyDecision {
  const window = recordsInWindow();
  const spent = window.reduce((sum, record) => sum + record.amountUsdc, 0);
  const remaining = Math.max(0, policy.dailyLimitUsdc - spent);

  const base = {
    spentInWindowUsdc: Number(spent.toFixed(6)),
    callsInWindow: window.length,
    remainingBudgetUsdc: Number(remaining.toFixed(6)),
    policy: getPolicy(),
  };

  const entry = getEntry(slug);
  if (!entry) {
    return { ...base, allowed: false, reason: `Unknown resource '${slug}'.` };
  }

  if (policy.allowedResources.length > 0 && !policy.allowedResources.includes(slug)) {
    return { ...base, allowed: false, reason: `Policy does not allow purchasing '${slug}'.` };
  }

  if (entry.priceUsdc > policy.maxPerCallUsdc) {
    return {
      ...base,
      allowed: false,
      reason: `Price ${entry.priceUsdc} USDC exceeds the per-call cap of ${policy.maxPerCallUsdc} USDC.`,
    };
  }

  if (window.length >= policy.maxCallsPerDay) {
    return {
      ...base,
      allowed: false,
      reason: `Call cap reached (${policy.maxCallsPerDay} per ${policy.windowHours}h).`,
    };
  }

  if (spent + entry.priceUsdc > policy.dailyLimitUsdc) {
    return {
      ...base,
      allowed: false,
      reason: `Budget exhausted: ${remaining.toFixed(6)} USDC left, this call costs ${entry.priceUsdc}.`,
    };
  }

  return { ...base, allowed: true, reason: null };
}

/**
 * Records a settled purchase against the budget.
 *
 * Called only after settlement, so rejected or failed calls never consume
 * budget.
 *
 * @param slug - The resource bought.
 * @param amountUsdc - The amount actually settled.
 */
export function record(slug: string, amountUsdc: number): void {
  ledger.push({ slug, amountUsdc, at: Date.now() });
}

/**
 * Returns the spend history inside the current window, newest first.
 *
 * @returns The spend records.
 */
export function history(): SpendRecord[] {
  return [...recordsInWindow()].reverse();
}

/** Resets policy and ledger. Used by the dashboard's reset control. */
export function reset(): void {
  policy = { ...DEFAULT_POLICY };
  ledger.length = 0;
}
