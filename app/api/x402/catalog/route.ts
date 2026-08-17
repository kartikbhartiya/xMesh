import { NextResponse } from "next/server";

import { CATALOG, describeEntry } from "@/lib/x402/catalog";
import { FACILITATOR_URL, MERCHANT_ADDRESS, NETWORK, USDC_ASA_ID } from "@/lib/x402/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * x402 discovery: lists the resources this server sells and the exact terms a
 * paying agent will be quoted.
 *
 * @returns The resource catalogue.
 */
export async function GET(): Promise<NextResponse> {
  return NextResponse.json({
    network: NETWORK,
    networkLabel: "Algorand TestNet",
    asset: "USDC",
    assetId: USDC_ASA_ID,
    payTo: MERCHANT_ADDRESS,
    facilitator: FACILITATOR_URL,
    resources: CATALOG.map(describeEntry),
  });
}
