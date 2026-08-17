/**
 * Browser-side client for XMesh's real x402 endpoints.
 *
 * Every method here hits a live route backed by the GoPlausible facilitator or
 * the Algorand TestNet indexer. There are no hardcoded fallbacks: if the
 * network is unavailable the caller gets an error and the UI says so, rather
 * than showing invented numbers.
 */

const BASE = "/api/x402";

export interface FacilitatorResource {
  slug: string;
  title: string;
  tagline: string;
  category: string;
  description: string;
  price: string;
  priceUsdc: number;
  /** A working example request body. */
  inputExample: Record<string, unknown>;
  /** JSON Schema derived from the resource's zod contract. */
  inputSchema: Record<string, unknown>;
  /** Plain description of the response shape. */
  returns: string;
  tags: string[];
  endpoint: string;
  payTo: string;
  network: string;
  networkLabel: string;
  asset: string;
  assetId: string;
  scheme: string;
}

export interface AccountState {
  address: string;
  exists: boolean;
  algo: number;
  usdc: number | null;
  optedIntoUsdc: boolean;
  explorerUrl?: string | null;
}

export interface FacilitatorStatus {
  ready: boolean;
  blockers: string[];
  network: string;
  networkLabel: string;
  assetId: string;
  facilitator: {
    url: string;
    reachable: boolean;
    supportsAlgorandTestnet: boolean;
    feePayer: string | null;
  };
  explorer: string;
  buyer: AccountState;
  merchant: AccountState;
  checkedAt: string;
}

export interface OnChainTotals {
  totalVolumeUsdc: number;
  totalTransactions: number;
  uniqueBuyers: number;
  lastSettledAt: string | null;
  buyer: AccountState;
  merchant: AccountState;
  network: string;
  assetId: string;
}

export interface SettledTransaction {
  txId: string;
  sender: string;
  receiver: string;
  amountUsdc: number;
  round: number;
  timestamp: string;
  feeAlgo: number;
  explorerUrl: string;
  senderUrl: string;
}

export interface FacilitatorReceipt {
  txId: string;
  confirmedRound: number;
  timestamp: string;
  sender: string;
  receiver: string | null;
  amountUsdc: number | null;
  assetId: string | null;
  feeAlgo: number;
  groupId: string | null;
  note: string | null;
  genesisId: string;
  verified: boolean;
  explorerUrl: string;
}

export interface SupportedNetwork {
  id: string;
  name: string;
  family: string;
  scheme: string;
  x402Version: number;
  feePayer: string | null;
  isActiveNetwork: boolean;
}

export interface SupportedResponse {
  facilitator: string;
  activeNetwork: string;
  networks: SupportedNetwork[];
  signers: Record<string, string[]>;
  fetchedAt: string;
  error?: string;
}

export interface PurchaseResponse {
  resource: { slug: string; title: string; price: string; priceUsdc: number };
  settled: boolean;
  txId: string | null;
  explorerUrl: string | null;
  network: string;
  payer: string;
  payTo: string;
  asset: string;
  elapsedMs: number;
  result: unknown;
  settlementError: string | null;
  error?: string;
  details?: string;
  hint?: string;
}

/**
 * Fetches JSON from an XMesh API route.
 *
 * @param path - Path relative to /api/x402.
 * @param init - Optional fetch init.
 * @returns The parsed JSON body.
 * @throws {Error} If the request fails or returns a non-OK status.
 */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, { cache: "no-store", ...init });
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      (data && typeof data === "object" && "error" in data && String((data as { error: unknown }).error)) ||
      `Request failed with HTTP ${response.status}`;
    throw new Error(message);
  }
  return data as T;
}

export class FacilitatorClient {
  /**
   * Lists the resources this server sells over x402.
   *
   * @param category - Optional category filter.
   * @returns The catalogue entries.
   */
  static async getResources(category?: string): Promise<FacilitatorResource[]> {
    const data = await request<{ resources: FacilitatorResource[] }>("/catalog");
    const resources = data.resources ?? [];

    if (category && category.toLowerCase() !== "all") {
      return resources.filter((resource) => resource.category.toLowerCase() === category.toLowerCase());
    }
    return resources;
  }

  /**
   * Reports whether a payment can complete right now.
   *
   * @returns The readiness report.
   */
  static async getStatus(): Promise<FacilitatorStatus> {
    return request<FacilitatorStatus>("/status");
  }

  /**
   * Reads settled payments and aggregate totals from the Algorand indexer.
   *
   * @param limit - Maximum transactions to return.
   * @returns Totals and settled transactions.
   */
  static async getTransactions(
    limit = 25,
  ): Promise<{ totals: OnChainTotals; transactions: SettledTransaction[] }> {
    return request(`/transactions?limit=${limit}`);
  }

  /**
   * Reads aggregate on-chain totals.
   *
   * @returns The totals.
   */
  static async getTotals(): Promise<OnChainTotals> {
    const data = await this.getTransactions(100);
    return data.totals;
  }

  /**
   * Looks up an on-chain receipt for a settled payment.
   *
   * @param txId - The Algorand transaction id.
   * @returns The receipt.
   */
  static async getReceipt(txId: string): Promise<FacilitatorReceipt> {
    return request<FacilitatorReceipt>(`/receipt/${encodeURIComponent(txId)}`);
  }

  /**
   * Lists the networks the facilitator actually supports.
   *
   * @returns The supported networks document.
   */
  static async getSupported(): Promise<SupportedResponse> {
    return request<SupportedResponse>("/supported");
  }

  /**
   * Executes a real x402 purchase as the demo buyer agent.
   *
   * @param slug - The resource slug to buy.
   * @param input - The JSON body to send to the resource.
   * @returns The settlement details and the resource response.
   */
  static async purchase(slug: string, input: Record<string, unknown>): Promise<PurchaseResponse> {
    const response = await fetch(`${BASE}/purchase`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, input }),
    });
    return (await response.json()) as PurchaseResponse;
  }
}
