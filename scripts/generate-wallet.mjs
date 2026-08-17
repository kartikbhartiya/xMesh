/**
 * Generates a fresh Algorand TestNet account for the x402 buyer/merchant demo.
 *
 * Usage: node scripts/generate-wallet.mjs
 *
 * Prints the address, mnemonic and base64 private key. The base64 private key is
 * what @x402-avm/avm's toClientAvmSigner()/toFacilitatorAvmSigner() expect.
 * Nothing is written to disk — copy the values into .env.local yourself.
 */
import algosdk from "algosdk";

const account = algosdk.generateAccount();
const mnemonic = algosdk.secretKeyToMnemonic(account.sk);
const privateKeyBase64 = Buffer.from(account.sk).toString("base64");

console.log("\n=== Algorand TestNet account ===\n");
console.log("Address:            ", account.addr.toString());
console.log("Mnemonic (25 words):", mnemonic);
console.log("Private key (b64):  ", privateKeyBase64);
console.log("\nFund it with test ALGO + USDC:");
console.log("  ALGO: https://bank.testnet.algorand.network/");
console.log("  USDC: https://faucet.circle.com/  (select Algorand TestNet)");
console.log("\nThen opt the account into USDC (ASA 10458941):");
console.log("  node scripts/optin-usdc.mjs\n");
