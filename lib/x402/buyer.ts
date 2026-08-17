import "server-only";

import { toClientAvmSigner } from "@x402-avm/avm";
import { registerExactAvmScheme } from "@x402-avm/avm/exact/client";
import { x402Client } from "@x402-avm/core/client";
import { wrapFetchWithPayment } from "@x402-avm/fetch";

import { ALGOD_SERVER, BUYER_PRIVATE_KEY } from "./config";

let cachedFetch: ReturnType<typeof wrapFetchWithPayment> | null = null;

/**
 * Thrown when the demo buyer agent has no key configured, so no payment can be
 * signed. Surfaced to the UI as a setup error rather than a crash.
 */
export class BuyerNotConfiguredError extends Error {
  constructor() {
    super(
      "No AVM_PRIVATE_KEY configured. Run `node scripts/generate-wallet.mjs`, put the key in .env.local, then fund and opt the account into USDC.",
    );
    this.name = "BuyerNotConfiguredError";
  }
}

/**
 * Returns a fetch function that automatically satisfies x402 challenges by
 * signing an Algorand USDC transfer with the demo buyer's key.
 *
 * This is the agent side of the protocol: it makes the request, receives the
 * 402 with payment requirements, builds and signs the payment, and retries.
 *
 * @returns A payment-enabled fetch.
 * @throws {BuyerNotConfiguredError} If no buyer private key is configured.
 */
export function getPayingFetch(): ReturnType<typeof wrapFetchWithPayment> {
  if (!BUYER_PRIVATE_KEY) throw new BuyerNotConfiguredError();

  if (!cachedFetch) {
    const signer = toClientAvmSigner(BUYER_PRIVATE_KEY);
    const client = new x402Client();
    registerExactAvmScheme(client, {
      signer,
      algodConfig: { algodUrl: ALGOD_SERVER },
    });
    cachedFetch = wrapFetchWithPayment(fetch, client);
  }
  return cachedFetch;
}
