/**
 * Shared x402 / Algorand configuration.
 *
 * Every value here is real: the network identifiers and USDC ASA id come from
 * @x402-avm/avm, and the facilitator is GoPlausible's public deployment.
 */
import {
  ALGORAND_TESTNET_CAIP2,
  USDC_TESTNET_ASA_ID,
  USDC_DECIMALS,
  DEFAULT_ALGOD_TESTNET,
} from "@x402-avm/avm";

/** CAIP-2 identifier for Algorand TestNet. */
export const NETWORK = ALGORAND_TESTNET_CAIP2;

/** TestNet USDC asset id (ASA 10458941). */
export const USDC_ASA_ID = USDC_TESTNET_ASA_ID;

export { USDC_DECIMALS };

/** GoPlausible x402 facilitator — performs verification and on-chain settlement. */
export const FACILITATOR_URL =
  process.env.FACILITATOR_URL ??
  process.env.NEXT_PUBLIC_FACILITATOR_URL ??
  "https://facilitator.goplausible.xyz";

/** Algorand TestNet algod endpoint. */
export const ALGOD_SERVER = process.env.NEXT_PUBLIC_ALGOD_SERVER ?? DEFAULT_ALGOD_TESTNET;

/** Algorand TestNet indexer endpoint, used to read settled transaction history. */
export const INDEXER_SERVER =
  process.env.NEXT_PUBLIC_INDEXER_SERVER ?? "https://testnet-idx.algonode.cloud";

/** Lora explorer base URL — judges verify transactions here. */
export const EXPLORER_BASE =
  process.env.NEXT_PUBLIC_ALGO_EXPLORER ?? "https://lora.algokit.io/testnet";

/** Address that receives x402 payments for the resources this app sells. */
export const MERCHANT_ADDRESS =
  process.env.MERCHANT_ADDRESS ?? process.env.NEXT_PUBLIC_MERCHANT_ADDRESS ?? "";

/** Address of the built-in demo buyer agent. */
export const BUYER_ADDRESS =
  process.env.BUYER_ADDRESS ?? process.env.NEXT_PUBLIC_BUYER_ADDRESS ?? "";

/** Base64-encoded Ed25519 private key for the demo buyer agent (server-side only). */
export const BUYER_PRIVATE_KEY = process.env.AVM_PRIVATE_KEY ?? "";

/**
 * Builds a Lora explorer link for a transaction id.
 *
 * @param txId - The Algorand transaction id.
 * @returns Absolute URL to the transaction on Lora.
 */
export function explorerTxUrl(txId: string): string {
  return `${EXPLORER_BASE}/transaction/${txId}`;
}

/**
 * Builds a Lora explorer link for an account address.
 *
 * @param address - The Algorand address.
 * @returns Absolute URL to the account on Lora.
 */
export function explorerAccountUrl(address: string): string {
  return `${EXPLORER_BASE}/account/${address}`;
}

/**
 * Converts a micro-denominated on-chain amount to a decimal USDC figure.
 *
 * @param microAmount - Amount in the asset's smallest unit.
 * @returns The decimal amount.
 */
export function fromMicroUsdc(microAmount: bigint | number | string): number {
  return Number(microAmount) / 10 ** USDC_DECIMALS;
}
