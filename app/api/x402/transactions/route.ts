import { NextRequest, NextResponse } from "next/server";

import { getSettledPayments, getTotals } from "@/lib/x402/chain";
import { explorerAccountUrl, explorerTxUrl } from "@/lib/x402/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Returns the real settled x402 payments read from the Algorand TestNet
 * indexer, together with aggregate totals.
 *
 * @param request - Request, optionally carrying a `limit` query parameter.
 * @returns Settled payments and totals.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const limitParam = Number(request.nextUrl.searchParams.get("limit") ?? 25);
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 100) : 25;

  const [payments, totals] = await Promise.all([getSettledPayments(limit), getTotals()]);

  return NextResponse.json({
    totals,
    transactions: payments.map((payment) => ({
      ...payment,
      explorerUrl: explorerTxUrl(payment.txId),
      senderUrl: explorerAccountUrl(payment.sender),
    })),
  });
}
