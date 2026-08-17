import { NextRequest, NextResponse } from "next/server";

import { getReceipt } from "@/lib/x402/chain";
import { explorerTxUrl } from "@/lib/x402/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Returns the on-chain receipt for a settled x402 payment, read back from the
 * Algorand indexer rather than from local state.
 *
 * @param _request - Unused.
 * @param context - Route context carrying the transaction id.
 * @returns The receipt, or 404 if the transaction is not on chain.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ txId: string }> },
): Promise<NextResponse> {
  const { txId } = await context.params;
  const receipt = await getReceipt(txId);

  if (!receipt) {
    return NextResponse.json(
      { error: `Transaction '${txId}' not found on Algorand TestNet.`, txId },
      { status: 404 },
    );
  }

  return NextResponse.json({ ...receipt, explorerUrl: explorerTxUrl(txId) });
}
