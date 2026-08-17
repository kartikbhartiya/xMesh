"use client";

import React, { useEffect, useState } from "react";
import {
  FileCheck,
  CheckCircle2,
  Search,
  Copy,
  Check,
  Download,
  Loader2,
  AlertTriangle,
  ArrowUpRight,
} from "lucide-react";
import {
  FacilitatorClient,
  type FacilitatorReceipt,
  type SettledTransaction,
} from "@/lib/facilitator-client";

export default function ReceiptsPage() {
  const [txIdInput, setTxIdInput] = useState("");
  const [receipt, setReceipt] = useState<FacilitatorReceipt | null>(null);
  const [recent, setRecent] = useState<SettledTransaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    FacilitatorClient.getTransactions(10)
      .then((data) => {
        setRecent(data.transactions);
        if (!txIdInput && data.transactions[0]) setTxIdInput(data.transactions[0].txId);
      })
      .catch(() => setRecent([]));
    // Only seeds the input once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Looks up an on-chain receipt by transaction id.
   *
   * @param txId - The transaction to inspect.
   */
  async function fetchReceipt(txId: string) {
    if (!txId.trim()) return;
    setLoading(true);
    setError(null);

    try {
      setReceipt(await FacilitatorClient.getReceipt(txId.trim()));
    } catch (err) {
      setReceipt(null);
      setError(err instanceof Error ? err.message : "Failed to fetch receipt.");
    } finally {
      setLoading(false);
    }
  }

  /**
   * Copies the receipt JSON to the clipboard.
   */
  function copyReceiptJson() {
    if (!receipt) return;
    navigator.clipboard.writeText(JSON.stringify(receipt, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  /**
   * Downloads the receipt as a JSON file.
   */
  function downloadReceipt() {
    if (!receipt) return;
    const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `receipt-${receipt.txId}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          Receipt Inspector <FileCheck className="w-5 h-5 text-indigo-600" />
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Receipts are read back from the Algorand TestNet indexer, so what you see here is the chain&apos;s own record —
          not this application&apos;s.
        </p>
      </div>

      <div className="saas-card p-6 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Search className="w-4 h-4 text-indigo-600" />
          <span>Look up a transaction</span>
        </h2>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            fetchReceipt(txIdInput);
          }}
          className="flex gap-3 text-xs"
        >
          <input
            type="text"
            placeholder="Algorand transaction ID"
            value={txIdInput}
            onChange={(event) => setTxIdInput(event.target.value)}
            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 font-mono focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={loading || !txIdInput.trim()}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold disabled:opacity-50 flex items-center gap-2 transition"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            Inspect
          </button>
        </form>

        {recent.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            <span className="text-[10px] text-slate-400 font-medium self-center">Recent:</span>
            {recent.slice(0, 5).map((transaction) => (
              <button
                key={transaction.txId}
                onClick={() => {
                  setTxIdInput(transaction.txId);
                  fetchReceipt(transaction.txId);
                }}
                className="text-[10px] font-mono px-2 py-1 rounded-md bg-slate-50 border border-slate-200 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 transition"
              >
                {transaction.txId.slice(0, 10)}…
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-center gap-2 text-xs text-red-800">
            <AlertTriangle className="w-3.5 h-3.5" />
            {error}
          </div>
        )}
      </div>

      {receipt && (
        <div className="saas-card p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Confirmed in round {receipt.confirmedRound}
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {new Date(receipt.timestamp).toLocaleString()} · {receipt.genesisId}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={copyReceiptJson}
                className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-indigo-600 hover:bg-slate-50 transition"
                title="Copy JSON"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={downloadReceipt}
                className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-indigo-600 hover:bg-slate-50 transition"
                title="Download JSON"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <Field label="Transaction ID" value={receipt.txId} mono />
            <Field label="Amount" value={receipt.amountUsdc !== null ? `${receipt.amountUsdc} USDC` : "—"} />
            <Field label="From" value={receipt.sender} mono />
            <Field label="To" value={receipt.receiver ?? "—"} mono />
            <Field label="Asset ID" value={receipt.assetId ?? "—"} mono />
            <Field label="Network fee" value={`${receipt.feeAlgo} ALGO`} />
            <Field label="Group ID" value={receipt.groupId ?? "—"} mono />
            <Field label="Note" value={receipt.note ?? "—"} />
          </div>

          <a
            href={receipt.explorerUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-700"
          >
            Verify independently on Lora <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      )}
    </div>
  );
}

/**
 * Renders a labelled receipt field.
 *
 * @param props - Label, value and whether to use a monospace font.
 * @returns The field element.
 */
function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-3">
      <p className="text-[10px] text-slate-400 font-medium">{label}</p>
      <p className={`text-slate-900 mt-0.5 break-all ${mono ? "font-mono text-[11px]" : "font-semibold"}`}>{value}</p>
    </div>
  );
}
