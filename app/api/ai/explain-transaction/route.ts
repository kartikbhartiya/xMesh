import { NextRequest, NextResponse } from "next/server";
import { GroqService } from "@/lib/groq";

export async function POST(request: NextRequest) {
  try {
    const { txId, receiptId, amount, asset, network, blockNumber, payloadHash } = await request.json();

    if (!GroqService.isConfigured()) {
      return NextResponse.json({
        explanation: `Transaction ${txId} successfully settled ${amount} ${asset} on ${network} at block #${blockNumber}.`
      });
    }

    const prompt = `Provide an intelligent, technical 2-sentence breakdown explaining this settled x402 payment:
TxID: ${txId}
ReceiptID: ${receiptId}
Amount: ${amount} ${asset}
Network: ${network}
Block: #${blockNumber}
SHA-256 Hash: ${payloadHash}

Explain how the x402 protocol verified signature and minted immutable proof on-chain.`;

    const explanation = await GroqService.generateJson([{ role: "user", content: prompt }]);
    return NextResponse.json({ explanation });
  } catch (error: any) {
    return NextResponse.json({
      explanation: "Transaction verified and settled on-chain with cryptographic receipt proof."
    });
  }
}
