import "server-only";

import { HTTPFacilitatorClient, x402ResourceServer } from "@x402-avm/core/server";
import { registerExactAvmScheme } from "@x402-avm/avm/exact/server";

import { FACILITATOR_URL } from "./config";

let cachedServer: x402ResourceServer | null = null;

/**
 * Returns the shared x402 resource server, wired to the GoPlausible facilitator
 * with the Algorand exact-payment scheme registered.
 *
 * The instance is cached so route handlers reuse one facilitator client rather
 * than re-syncing supported kinds on every request.
 *
 * @returns The configured x402 resource server.
 */
export function getResourceServer(): x402ResourceServer {
  if (!cachedServer) {
    const facilitatorClient = new HTTPFacilitatorClient({ url: FACILITATOR_URL });
    cachedServer = registerExactAvmScheme(new x402ResourceServer(facilitatorClient), {});
  }
  return cachedServer;
}
