/**
 * Prints the on-chain state of the buyer and merchant accounts so you can tell,
 * before a demo, whether the x402 flow will actually settle.
 *
 * Usage: node scripts/check-accounts.mjs
 */
import algosdk from "algosdk";

process.loadEnvFile(".env.local");

const ALGOD = process.env.NEXT_PUBLIC_ALGOD_SERVER || "https://testnet-api.algonode.cloud";
const EXPLORER = process.env.NEXT_PUBLIC_ALGO_EXPLORER || "https://lora.algokit.io/testnet";
const USDC_ASA = 10458941n;

const algod = new algosdk.Algodv2("", ALGOD, "");

const accounts = [
  { label: "BUYER   ", address: process.env.BUYER_ADDRESS },
  { label: "MERCHANT", address: process.env.MERCHANT_ADDRESS },
];

let ready = true;

for (const { label, address } of accounts) {
  if (!address) {
    console.log(`${label}  not configured in .env.local`);
    ready = false;
    continue;
  }

  try {
    const info = await algod.accountInformation(address).do();
    const algo = Number(info.amount) / 1e6;
    const usdcHolding = (info.assets ?? []).find((a) => BigInt(a.assetId) === USDC_ASA);
    const usdc = usdcHolding ? Number(usdcHolding.amount) / 1e6 : null;

    console.log(`${label}  ${address}`);
    console.log(`          ${algo.toFixed(6)} ALGO`);
    console.log(
      usdc === null
        ? "          USDC: NOT OPTED IN  -> run: node scripts/optin-usdc.mjs"
        : `          ${usdc.toFixed(6)} USDC`,
    );
    console.log(`          ${EXPLORER}/account/${address}`);

    if (algo === 0 || usdc === null) ready = false;
    if (label.trim() === "BUYER" && usdc !== null && usdc === 0) ready = false;
  } catch (err) {
    console.log(`${label}  ${address}`);
    console.log(`          not found on chain (unfunded) — ${err?.message ?? err}`);
    ready = false;
  }
  console.log();
}

console.log(
  ready
    ? "Ready: both accounts are funded and opted into USDC."
    : "Not ready. Fund at https://bank.testnet.algorand.network/ (ALGO) and https://faucet.circle.com/ (USDC), then run: node scripts/optin-usdc.mjs",
);
