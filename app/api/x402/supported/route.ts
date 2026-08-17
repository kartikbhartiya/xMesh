import { NextResponse } from "next/server";

import { FACILITATOR_URL, NETWORK } from "@/lib/x402/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface SupportedKind {
  x402Version: number;
  scheme: string;
  network: string;
  extra?: { feePayer?: string };
}

/** Human-readable labels for the CAIP-2 network ids the facilitator advertises. */
const NETWORK_LABELS: Record<string, { name: string; family: string }> = {
  "algorand:wGHE2Pwdvd7S12BL5FaOP20EGYesN73ktiC1qzkkit8=": { name: "Algorand MainNet", family: "AVM" },
  "algorand:SGO1GKSzyE7IEPItTxCByw9x8FmnrCDexi9/cOUJOiI=": { name: "Algorand TestNet", family: "AVM" },
  "eip155:8453": { name: "Base MainNet", family: "EVM" },
  "eip155:84532": { name: "Base Sepolia", family: "EVM" },
  "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp": { name: "Solana MainNet", family: "SVM" },
  "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1": { name: "Solana Devnet", family: "SVM" },
};

/**
 * Proxies the facilitator's /supported document, so the networks page shows the
 * chains the facilitator genuinely supports rather than a hardcoded list.
 *
 * @returns The supported networks, annotated with display labels.
 */
export async function GET(): Promise<NextResponse> {
  try {
    const response = await fetch(`${FACILITATOR_URL}/supported`, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Facilitator returned HTTP ${response.status}`, networks: [] },
        { status: 502 },
      );
    }

    const data = (await response.json()) as { kinds?: SupportedKind[]; signers?: Record<string, string[]> };

    const networks = (data.kinds ?? []).map((kind) => {
      const label = NETWORK_LABELS[kind.network];
      return {
        id: kind.network,
        name: label?.name ?? kind.network,
        family: label?.family ?? "unknown",
        scheme: kind.scheme,
        x402Version: kind.x402Version,
        feePayer: kind.extra?.feePayer ?? null,
        isActiveNetwork: kind.network === NETWORK,
      };
    });

    return NextResponse.json({
      facilitator: FACILITATOR_URL,
      activeNetwork: NETWORK,
      networks,
      signers: data.signers ?? {},
      fetchedAt: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Facilitator unreachable",
        details: error instanceof Error ? error.message : String(error),
        networks: [],
      },
      { status: 502 },
    );
  }
}
