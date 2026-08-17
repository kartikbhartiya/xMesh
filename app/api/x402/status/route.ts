import { NextResponse } from "next/server";

import { getAccountState } from "@/lib/x402/chain";
import {
  BUYER_ADDRESS,
  EXPLORER_BASE,
  FACILITATOR_URL,
  MERCHANT_ADDRESS,
  NETWORK,
  USDC_ASA_ID,
  explorerAccountUrl,
} from "@/lib/x402/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Reports whether this deployment can actually complete an x402 payment right
 * now: facilitator reachability, network support, and account funding.
 *
 * @returns A readiness report.
 */
export async function GET(): Promise<NextResponse> {
  const [buyer, merchant] = await Promise.all([
    getAccountState(BUYER_ADDRESS),
    getAccountState(MERCHANT_ADDRESS),
  ]);

  let facilitatorReachable = false;
  let supportsAlgorandTestnet = false;
  let feePayer: string | null = null;

  try {
    const response = await fetch(`${FACILITATOR_URL}/supported`, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (response.ok) {
      facilitatorReachable = true;
      const supported = (await response.json()) as {
        kinds?: Array<{ network?: string; extra?: { feePayer?: string } }>;
      };
      const match = (supported.kinds ?? []).find((kind) => kind.network === NETWORK);
      supportsAlgorandTestnet = Boolean(match);
      feePayer = match?.extra?.feePayer ?? null;
    }
  } catch {
    facilitatorReachable = false;
  }

  const blockers: string[] = [];
  if (!MERCHANT_ADDRESS) blockers.push("MERCHANT_ADDRESS is not set.");
  if (!BUYER_ADDRESS) blockers.push("BUYER_ADDRESS is not set.");
  if (!process.env.AVM_PRIVATE_KEY) blockers.push("AVM_PRIVATE_KEY is not set — the buyer cannot sign.");
  if (!facilitatorReachable) blockers.push("GoPlausible facilitator is unreachable.");
  else if (!supportsAlgorandTestnet) blockers.push("Facilitator does not advertise Algorand TestNet.");
  if (BUYER_ADDRESS && buyer.algo === 0) blockers.push("Buyer has no TestNet ALGO — fund at bank.testnet.algorand.network.");
  if (MERCHANT_ADDRESS && merchant.algo === 0) blockers.push("Merchant has no TestNet ALGO — fund at bank.testnet.algorand.network.");
  if (BUYER_ADDRESS && buyer.algo > 0 && !buyer.optedIntoUsdc) blockers.push("Buyer is not opted into USDC — run scripts/optin-usdc.mjs.");
  if (MERCHANT_ADDRESS && merchant.algo > 0 && !merchant.optedIntoUsdc) blockers.push("Merchant is not opted into USDC — run scripts/optin-usdc.mjs.");
  if (BUYER_ADDRESS && buyer.optedIntoUsdc && (buyer.usdc ?? 0) <= 0) blockers.push("Buyer has no TestNet USDC — fund at faucet.circle.com.");

  return NextResponse.json({
    ready: blockers.length === 0,
    blockers,
    network: NETWORK,
    networkLabel: "Algorand TestNet",
    assetId: USDC_ASA_ID,
    facilitator: {
      url: FACILITATOR_URL,
      reachable: facilitatorReachable,
      supportsAlgorandTestnet,
      feePayer,
    },
    explorer: EXPLORER_BASE,
    buyer: { ...buyer, explorerUrl: BUYER_ADDRESS ? explorerAccountUrl(BUYER_ADDRESS) : null },
    merchant: { ...merchant, explorerUrl: MERCHANT_ADDRESS ? explorerAccountUrl(MERCHANT_ADDRESS) : null },
    checkedAt: new Date().toISOString(),
  });
}
