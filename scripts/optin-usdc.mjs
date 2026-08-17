/**
 * Opts the buyer and merchant accounts into the TestNet USDC ASA (10458941).
 *
 * An Algorand account cannot receive an ASA until it has opted in, so this must
 * run once (after the accounts hold some test ALGO for the minimum balance)
 * before any x402 settlement will succeed.
 *
 * Usage: node scripts/optin-usdc.mjs
 */
import algosdk from "algosdk";

process.loadEnvFile(".env.local");

const ALGOD = process.env.NEXT_PUBLIC_ALGOD_SERVER || "https://testnet-api.algonode.cloud";
const USDC_ASA = 10458941n;

const algod = new algosdk.Algodv2("", ALGOD, "");

/** Accounts to opt in, read from .env.local. */
const accounts = [
  { label: "buyer", mnemonic: process.env.BUYER_MNEMONIC },
  { label: "merchant", mnemonic: process.env.MERCHANT_MNEMONIC },
];

/**
 * Opts a single account into the USDC ASA, skipping if already opted in.
 *
 * @param {{label: string, mnemonic: string | undefined}} entry - Account to opt in.
 */
async function optIn({ label, mnemonic }) {
  if (!mnemonic) {
    console.log(`- ${label}: no mnemonic in .env.local, skipping`);
    return;
  }

  const account = algosdk.mnemonicToSecretKey(mnemonic.replace(/"/g, "").trim());
  const address = account.addr.toString();

  const info = await algod.accountInformation(address).do();
  if (info.amount === 0n || info.amount === 0) {
    console.log(`- ${label} (${address}): 0 ALGO — fund it first at https://bank.testnet.algorand.network/`);
    return;
  }

  const alreadyOptedIn = (info.assets ?? []).some((a) => BigInt(a.assetId) === USDC_ASA);
  if (alreadyOptedIn) {
    console.log(`- ${label} (${address}): already opted into USDC`);
    return;
  }

  const suggestedParams = await algod.getTransactionParams().do();
  const txn = algosdk.makeAssetTransferTxnWithSuggestedParamsFromObject({
    sender: address,
    receiver: address,
    amount: 0,
    assetIndex: USDC_ASA,
    suggestedParams,
  });

  const signed = txn.signTxn(account.sk);
  const { txid } = await algod.sendRawTransaction(signed).do();
  await algosdk.waitForConfirmation(algod, txid, 6);
  console.log(`- ${label} (${address}): opted in — https://lora.algokit.io/testnet/transaction/${txid}`);
}

for (const entry of accounts) {
  try {
    await optIn(entry);
  } catch (err) {
    console.error(`- ${entry.label}: opt-in failed —`, err?.message ?? err);
  }
}
