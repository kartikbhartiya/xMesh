"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Wallet,
  Zap,
} from "lucide-react";

interface StatusPayload {
  ready: boolean;
  blockers: string[];
  network: string;
  networkLabel: string;
  assetId: string;
  facilitator: { url: string; reachable: boolean; supportsAlgorandTestnet: boolean; feePayer: string | null };
  explorer: string;
  buyer: { address: string; algo: number; usdc: number | null; optedIntoUsdc: boolean; explorerUrl: string | null };
  merchant: { address: string; algo: number; usdc: number | null; optedIntoUsdc: boolean; explorerUrl: string | null };
}

interface CatalogResource {
  slug: string;
  title: string;
  tagline: string;
  category: string;
  description: string;
  price: string;
  priceUsdc: number;
  inputExample: Record<string, unknown>;
  returns: string;
  tags: string[];
  endpoint: string;
  payTo: string;
}

interface PurchaseResult {
  resource: { slug: string; title: string; price: string };
  settled: boolean;
  txId: string | null;
  explorerUrl: string | null;
  payer: string;
  payTo: string;
  elapsedMs: number;
  result: unknown;
  settlementError: string | null;
  error?: string;
  details?: string;
  hint?: string;
}

interface SettledTx {
  txId: string;
  sender: string;
  amountUsdc: number;
  round: number;
  timestamp: string;
  explorerUrl: string;
}

const STEPS = [
  { key: "request", label: "Request resource", detail: "Agent calls the endpoint with no payment" },
  { key: "challenge", label: "HTTP 402 challenge", detail: "Server quotes price, asset and payTo" },
  { key: "sign", label: "Sign USDC transfer", detail: "Agent signs an Algorand ASA transfer" },
  { key: "settle", label: "Facilitator settles", detail: "GoPlausible submits it to TestNet" },
];

/**
 * Shortens an Algorand address for display.
 *
 * @param address - The full address.
 * @returns A truncated address.
 */
function shortAddress(address: string): string {
  return address ? `${address.slice(0, 6)}…${address.slice(-6)}` : "—";
}

export default function X402Page() {
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [resources, setResources] = useState<CatalogResource[]>([]);
  const [selected, setSelected] = useState<string>("code-review");
  const [input, setInput] = useState<string>("{}");
  const [inputError, setInputError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<PurchaseResult | null>(null);
  const [history, setHistory] = useState<SettledTx[]>([]);

  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/x402/status", { cache: "no-store" });
      setStatus(await response.json());
    } catch {
      setStatus(null);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      const response = await fetch("/api/x402/transactions?limit=10", { cache: "no-store" });
      const data = await response.json();
      setHistory(data.transactions ?? []);
    } catch {
      setHistory([]);
    }
  }, []);

  useEffect(() => {
    let active = true;

    void (async () => {
      const catalog = await fetch("/api/x402/catalog", { cache: "no-store" })
        .then((response) => response.json())
        .catch(() => ({ resources: [] }));

      if (!active) return;

      const resourceList: CatalogResource[] = catalog.resources ?? [];
      setResources(resourceList);

      // Seed the editor with the initially selected resource's example.
      const initial = resourceList.find((resource) => resource.slug === selected) ?? resourceList[0];
      if (initial) {
        setSelected(initial.slug);
        setInput(JSON.stringify(initial.inputExample, null, 2));
      }

      await Promise.all([loadStatus(), loadHistory()]);
    })();

    return () => {
      active = false;
    };
    // `selected` is read only to seed the initial editor contents; including it
    // would re-fetch the catalogue every time the user picks a different tool.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadStatus, loadHistory]);

  const activeResource = resources.find((resource) => resource.slug === selected);

  /**
   * Selects a resource and prefills the editor with its worked example.
   *
   * Done here rather than in an effect so selection stays a single render.
   *
   * @param resource - The resource to select.
   */
  function selectResource(resource: CatalogResource) {
    setSelected(resource.slug);
    setInput(JSON.stringify(resource.inputExample, null, 2));
    setInputError(null);
  }

  /**
   * Runs the real x402 purchase against Algorand TestNet.
   */
  async function runPurchase() {
    let parsedInput: unknown;
    try {
      parsedInput = JSON.parse(input);
    } catch {
      setInputError("Request body must be valid JSON.");
      return;
    }

    setInputError(null);
    setRunning(true);
    setResult(null);
    setStep(1);

    // The step display advances optimistically; the request itself is atomic.
    const ticker = setInterval(() => setStep((current) => (current < 4 ? current + 1 : current)), 900);

    try {
      const response = await fetch("/api/x402/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: selected, input: parsedInput }),
      });
      const data = (await response.json()) as PurchaseResult;
      setResult(data);
      setStep(data.txId ? 4 : 0);
      if (data.txId) {
        loadHistory();
        loadStatus();
      }
    } catch (error) {
      setResult({
        resource: { slug: selected, title: activeResource?.title ?? selected, price: activeResource?.price ?? "" },
        settled: false,
        txId: null,
        explorerUrl: null,
        payer: "",
        payTo: "",
        elapsedMs: 0,
        result: null,
        settlementError: null,
        error: "Request failed",
        details: error instanceof Error ? error.message : String(error),
      });
      setStep(0);
    } finally {
      clearInterval(ticker);
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Live x402 on Algorand</h1>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              TESTNET
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            A real HTTP 402 payment, signed locally and settled on Algorand TestNet through the GoPlausible facilitator.
          </p>
        </div>
        <button
          onClick={() => {
            loadStatus();
            loadHistory();
          }}
          className="flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg px-3 py-2 bg-white hover:bg-slate-50 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </header>

      {/* Readiness */}
      {status && !status.ready && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
            <AlertTriangle className="w-4 h-4" />
            Setup incomplete — payments will not settle yet
          </div>
          <ul className="mt-2 space-y-1 text-xs text-amber-800 list-disc list-inside">
            {status.blockers.map((blocker) => (
              <li key={blocker}>{blocker}</li>
            ))}
          </ul>
        </div>
      )}

      {status?.ready && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex items-center gap-2 text-emerald-900 font-semibold text-sm">
          <CheckCircle2 className="w-4 h-4" />
          Ready — buyer funded, accounts opted into USDC, facilitator online.
        </div>
      )}

      {/* Environment cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5" /> Facilitator
          </div>
          <p className="mt-2 text-sm font-bold text-slate-900 break-all">{status?.facilitator.url ?? "—"}</p>
          <p className="mt-1 text-xs text-slate-500">
            {status?.facilitator.reachable ? "Online" : "Unreachable"} ·{" "}
            {status?.facilitator.supportsAlgorandTestnet ? "Algorand TestNet supported" : "no Algorand support"}
          </p>
          {status?.facilitator.feePayer && (
            <p className="mt-1 text-[11px] text-slate-400 font-mono">fee payer {shortAddress(status.facilitator.feePayer)}</p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Wallet className="w-3.5 h-3.5" /> Buyer agent
          </div>
          <p className="mt-2 text-sm font-bold text-slate-900 font-mono">{shortAddress(status?.buyer.address ?? "")}</p>
          <p className="mt-1 text-xs text-slate-500">
            {(status?.buyer.algo ?? 0).toFixed(4)} ALGO ·{" "}
            {status?.buyer.optedIntoUsdc ? `${(status.buyer.usdc ?? 0).toFixed(4)} USDC` : "USDC not opted in"}
          </p>
          {status?.buyer.explorerUrl && (
            <a
              href={status.buyer.explorerUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View on Lora <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Coins className="w-3.5 h-3.5" /> Merchant
          </div>
          <p className="mt-2 text-sm font-bold text-slate-900 font-mono">{shortAddress(status?.merchant.address ?? "")}</p>
          <p className="mt-1 text-xs text-slate-500">
            {status?.merchant.optedIntoUsdc ? `${(status.merchant.usdc ?? 0).toFixed(4)} USDC received` : "USDC not opted in"}
          </p>
          {status?.merchant.explorerUrl && (
            <a
              href={status.merchant.explorerUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View on Lora <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>

      {/* Purchase panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-bold text-slate-900">Execute a paid request</h2>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {resources.map((resource) => (
            <button
              key={resource.slug}
              onClick={() => selectResource(resource)}
              className={`text-left rounded-lg border p-3 transition ${
                selected === resource.slug
                  ? "border-indigo-300 bg-indigo-50"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <p className="text-xs font-bold text-slate-900">{resource.title}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">{resource.price} USDC</p>
            </button>
          ))}
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <label className="text-xs font-semibold text-slate-600">Request body (JSON)</label>
            {activeResource && (
              <span className="text-[10px] font-mono text-slate-400">
                returns {activeResource.returns}
              </span>
            )}
          </div>
          <textarea
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              setInputError(null);
            }}
            rows={8}
            spellCheck={false}
            className={`mt-1 w-full rounded-lg border p-3 font-mono text-xs text-slate-800 focus:outline-none focus:ring-2 ${
              inputError
                ? "border-red-300 focus:ring-red-200"
                : "border-slate-200 focus:ring-indigo-200"
            }`}
          />
          {inputError && <p className="mt-1 text-[11px] font-semibold text-red-600">{inputError}</p>}
          <p className="mt-1 text-[10px] text-slate-400">
            Validated against the resource schema before any payment is quoted — an invalid body costs nothing.
          </p>
        </div>

        <button
          onClick={runPurchase}
          disabled={running}
          className="w-full flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-3 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
        >
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
          {running ? "Paying and executing…" : `Pay ${activeResource?.price ?? ""} USDC and run`}
        </button>

        {/* Protocol steps */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2">
          {STEPS.map((protocolStep, index) => {
            const state = step > index + 1 || (step === 4 && index === 3) ? "done" : step === index + 1 ? "active" : "idle";
            return (
              <div
                key={protocolStep.key}
                className={`rounded-lg border p-3 ${
                  state === "done"
                    ? "border-emerald-200 bg-emerald-50"
                    : state === "active"
                      ? "border-indigo-200 bg-indigo-50"
                      : "border-slate-200 bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {state === "done" ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  ) : state === "active" ? (
                    <Loader2 className="w-3.5 h-3.5 text-indigo-600 animate-spin" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-slate-300" />
                  )}
                  <p className="text-[11px] font-bold text-slate-900">{protocolStep.label}</p>
                </div>
                <p className="mt-1 text-[10px] text-slate-500 leading-snug">{protocolStep.detail}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Result */}
      {result && (
        <div
          className={`rounded-xl border p-5 space-y-3 ${
            result.txId ? "border-emerald-200 bg-emerald-50/50" : "border-red-200 bg-red-50/50"
          }`}
        >
          {result.txId ? (
            <>
              <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                <CheckCircle2 className="w-4 h-4" />
                Settled on Algorand TestNet in {result.elapsedMs}ms
              </div>
              <div className="rounded-lg bg-white border border-emerald-200 p-3">
                <p className="text-[11px] font-semibold text-slate-500">Transaction ID</p>
                <p className="font-mono text-xs text-slate-900 break-all mt-0.5">{result.txId}</p>
                <a
                  href={result.explorerUrl ?? "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-700"
                >
                  Verify on Lora explorer <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-slate-500 font-semibold">Payer</p>
                  <p className="font-mono text-slate-800">{shortAddress(result.payer)}</p>
                </div>
                <div>
                  <p className="text-slate-500 font-semibold">Paid to</p>
                  <p className="font-mono text-slate-800">{shortAddress(result.payTo)}</p>
                </div>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-slate-500 mb-1">Resource response</p>
                <pre className="rounded-lg bg-slate-900 text-slate-100 p-3 text-[11px] overflow-x-auto">
                  {JSON.stringify(result.result, null, 2)}
                </pre>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 text-red-800 font-bold text-sm">
                <AlertTriangle className="w-4 h-4" />
                {result.error ?? "Payment did not settle"}
              </div>
              {result.details && <p className="text-xs text-red-700 break-all">{result.details}</p>}
              {result.settlementError && <p className="text-xs text-red-700">{result.settlementError}</p>}
              {result.hint && <p className="text-xs text-red-600">{result.hint}</p>}
            </>
          )}
        </div>
      )}

      {/* On-chain history */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-bold text-slate-900">Settled payments on chain</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Read live from the Algorand TestNet indexer — USDC transfers received by the merchant account.
        </p>

        {history.length === 0 ? (
          <p className="mt-4 text-xs text-slate-400">No settled payments yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-100">
                  <th className="py-2 font-semibold">Transaction</th>
                  <th className="py-2 font-semibold">From</th>
                  <th className="py-2 font-semibold">Amount</th>
                  <th className="py-2 font-semibold">Round</th>
                  <th className="py-2 font-semibold">Time</th>
                </tr>
              </thead>
              <tbody>
                {history.map((transaction) => (
                  <tr key={transaction.txId} className="border-b border-slate-50">
                    <td className="py-2">
                      <a
                        href={transaction.explorerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-indigo-600 hover:text-indigo-700"
                      >
                        {transaction.txId.slice(0, 12)}…
                      </a>
                    </td>
                    <td className="py-2 font-mono text-slate-600">{shortAddress(transaction.sender)}</td>
                    <td className="py-2 font-semibold text-slate-900">{transaction.amountUsdc.toFixed(6)} USDC</td>
                    <td className="py-2 text-slate-600">{transaction.round}</td>
                    <td className="py-2 text-slate-500">{new Date(transaction.timestamp).toLocaleTimeString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
