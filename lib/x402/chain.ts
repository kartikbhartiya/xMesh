import "server-only";

import algosdk from "algosdk";

import {
  ALGOD_SERVER,
  BUYER_ADDRESS,
  INDEXER_SERVER,
  MERCHANT_ADDRESS,
  USDC_ASA_ID,
  fromMicroUsdc,
} from "./config";

const USDC_ASA = BigInt(USDC_ASA_ID);

let algodClient: algosdk.Algodv2 | null = null;
let indexerClient: algosdk.Indexer | null = null;

/**
 * Returns a shared algod client for Algorand TestNet.
 *
 * @returns The algod client.
 */
export function getAlgod(): algosdk.Algodv2 {
  if (!algodClient) algodClient = new algosdk.Algodv2("", ALGOD_SERVER, "");
  return algodClient;
}

/**
 * Returns a shared indexer client for Algorand TestNet.
 *
 * @returns The indexer client.
 */
export function getIndexer(): algosdk.Indexer {
  if (!indexerClient) indexerClient = new algosdk.Indexer("", INDEXER_SERVER, "");
  return indexerClient;
}

export interface AccountState {
  address: string;
  exists: boolean;
  algo: number;
  usdc: number | null;
  optedIntoUsdc: boolean;
}

/**
 * Reads the live on-chain state of an account.
 *
 * @param address - The Algorand address to inspect.
 * @returns The account's ALGO and USDC balances.
 */
export async function getAccountState(address: string): Promise<AccountState> {
  const empty: AccountState = { address, exists: false, algo: 0, usdc: null, optedIntoUsdc: false };
  if (!address) return empty;

  try {
    const info = await getAlgod().accountInformation(address).do();
    const holding = (info.assets ?? []).find((asset) => BigInt(asset.assetId) === USDC_ASA);

    return {
      address,
      exists: true,
      algo: Number(info.amount) / 1e6,
      usdc: holding ? fromMicroUsdc(holding.amount) : null,
      optedIntoUsdc: Boolean(holding),
    };
  } catch {
    return empty;
  }
}

export interface SettledTransfer {
  txId: string;
  sender: string;
  receiver: string;
  amountUsdc: number;
  round: number;
  timestamp: string;
  feeAlgo: number;
}

/**
 * Fetches USDC transfers received by the merchant account — i.e. the real
 * settled x402 payments this deployment has taken.
 *
 * @param limit - Maximum number of transactions to return.
 * @returns The settled transfers, newest first.
 */
export async function getSettledPayments(limit = 25): Promise<SettledTransfer[]> {
  if (!MERCHANT_ADDRESS) return [];

  try {
    const response = await getIndexer()
      .lookupAccountTransactions(MERCHANT_ADDRESS)
      .assetID(USDC_ASA)
      .txType("axfer")
      .limit(limit)
      .do();

    return (response.transactions ?? [])
      .map((txn): SettledTransfer | null => {
        const transfer = txn.assetTransferTransaction;
        if (!transfer) return null;

        const amount = Number(transfer.amount ?? 0);
        // Opt-ins are zero-amount self transfers; they are not payments.
        if (amount === 0) return null;

        return {
          txId: String(txn.id ?? ""),
          sender: String(txn.sender ?? ""),
          receiver: String(transfer.receiver ?? ""),
          amountUsdc: fromMicroUsdc(amount),
          round: Number(txn.confirmedRound ?? 0),
          timestamp: new Date(Number(txn.roundTime ?? 0) * 1000).toISOString(),
          feeAlgo: Number(txn.fee ?? 0) / 1e6,
        };
      })
      .filter((entry): entry is SettledTransfer => entry !== null && entry.receiver === MERCHANT_ADDRESS);
  } catch {
    return [];
  }
}

/**
 * Looks up a single transaction and shapes it as an x402 payment receipt.
 *
 * @param txId - The Algorand transaction id.
 * @returns The receipt, or null if the transaction is not found.
 */
export async function getReceipt(txId: string) {
  try {
    const response = await getIndexer().lookupTransactionByID(txId).do();
    const txn = response.transaction;
    if (!txn) return null;

    const transfer = txn.assetTransferTransaction;

    return {
      txId,
      confirmedRound: Number(txn.confirmedRound ?? 0),
      timestamp: new Date(Number(txn.roundTime ?? 0) * 1000).toISOString(),
      sender: String(txn.sender ?? ""),
      receiver: transfer ? String(transfer.receiver ?? "") : null,
      amountUsdc: transfer ? fromMicroUsdc(transfer.amount ?? 0) : null,
      assetId: transfer ? String(transfer.assetId ?? "") : null,
      feeAlgo: Number(txn.fee ?? 0) / 1e6,
      groupId: txn.group ? Buffer.from(txn.group).toString("base64") : null,
      note: txn.note ? Buffer.from(txn.note).toString("utf8") : null,
      genesisId: String(txn.genesisId ?? ""),
      verified: true,
    };
  } catch {
    return null;
  }
}

/**
 * Aggregates real settlement statistics from on-chain history.
 *
 * @returns Volume, count and participant totals for settled payments.
 */
export async function getTotals() {
  const payments = await getSettledPayments(200);
  const volumeUsdc = payments.reduce((sum, payment) => sum + payment.amountUsdc, 0);
  const buyers = new Set(payments.map((payment) => payment.sender));

  const [buyer, merchant] = await Promise.all([
    getAccountState(BUYER_ADDRESS),
    getAccountState(MERCHANT_ADDRESS),
  ]);

  return {
    totalVolumeUsdc: Number(volumeUsdc.toFixed(6)),
    totalTransactions: payments.length,
    uniqueBuyers: buyers.size,
    lastSettledAt: payments[0]?.timestamp ?? null,
    buyer,
    merchant,
    network: "Algorand TestNet",
    assetId: USDC_ASA_ID,
  };
}
