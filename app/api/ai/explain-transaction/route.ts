import { NextRequest, NextResponse } from "next/server";
import { GroqService } from "@/lib/groq";

export const runtime = "nodejs";

/**
 * Produces a short plain-English explanation of a settled x402 payment.
 *
 * Only facts supplied by the caller are used; when no LLM key is configured the
 * response is a factual restatement rather than invented detail.
 *
 * @param request - Request carrying the settlement details.
 * @returns The explanation.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const { txId, amount, asset, network, payer, payTo } = await request
    .json()
    .catch(() => ({}) as Record<string, unknown>);

  const factual = `Transaction ${txId} settled ${amount} ${asset} on ${network}, paid by ${payer} to ${payTo}. It is verifiable on the Lora explorer.`;

  if (!GroqService.isConfigured()) {
    return NextResponse.json({ explanation: factual });
  }

  try {
    const explanation = await GroqService.completeRaw(
      "You explain blockchain payments to developers. Use only the facts given. Do not invent block numbers, hashes, latencies or fees. Reply with two sentences of plain markdown.",
      `Explain this settled x402 payment on Algorand TestNet:
Transaction ID: ${txId}
Amount: ${amount} ${asset}
Network: ${network}
Payer: ${payer}
Paid to: ${payTo}

Describe what the x402 protocol did: the 402 challenge, the signed ASA transfer, and settlement through the GoPlausible facilitator.`,
    );

    return NextResponse.json({ explanation: explanation || factual });
  } catch {
    return NextResponse.json({ explanation: factual });
  }
}
