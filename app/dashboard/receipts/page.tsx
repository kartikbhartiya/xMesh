"use client";

import React, { useState } from "react";
import { FileCheck, CheckCircle2, Lock, Search, Copy, Check, Download } from "lucide-react";
import { FacilitatorClient, FacilitatorReceipt } from "@/lib/facilitator-client";

export default function ReceiptsPage() {
  const [txIdInput, setTxIdInput] = useState("tx_algo_9981203");
  const [receipt, setReceipt] = useState<FacilitatorReceipt | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleFetchReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await FacilitatorClient.getReceipt(txIdInput);
      setReceipt(res);
    } catch (err) {
      alert("Failed to fetch receipt from x402 Facilitator.");
    } finally {
      setLoading(false);
    }
  };

  const copyReceiptJSON = () => {
    if (!receipt) return;
    navigator.clipboard.writeText(JSON.stringify(receipt, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          Receipt Inspector & Auditor <FileCheck className="w-5 h-5 text-indigo-600" />
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Retrieve and verify official on-chain transaction receipts from the x402 Facilitator (<code className="font-mono text-indigo-600">GET /api/receipt/{"{txId}"}</code>).
        </p>
      </div>

      {/* Inspector Query Tool */}
      <div className="saas-card p-6 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Search className="w-4 h-4 text-indigo-600" />
          <span>Lookup Transaction Receipt by ID</span>
        </h2>

        <form onSubmit={handleFetchReceipt} className="flex gap-3 text-xs">
          <input
            type="text"
            placeholder="Enter txId (e.g. tx_algo_9981203)"
            value={txIdInput}
            onChange={(e) => setTxIdInput(e.target.value)}
            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 font-mono focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-sm transition-all"
          >
            {loading ? "Fetching Receipt..." : "Fetch Receipt"}
          </button>
        </form>

        {receipt && (
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 font-bold text-slate-900">
              <span className="flex items-center gap-2 text-emerald-600">
                <CheckCircle2 className="w-5 h-5" />
                <span>RECEIPT STATUS: {receipt.verificationStatus}</span>
              </span>

              <div className="flex gap-2">
                <button
                  onClick={copyReceiptJSON}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-100"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Copied JSON" : "Copy JSON"}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 block font-sans font-medium">Receipt ID</span>
                <span className="font-bold text-indigo-600">{receipt.receiptId}</span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 block font-sans font-medium">Network</span>
                <span className="font-bold text-slate-800">{receipt.network}</span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 block font-sans font-medium">Amount Settled</span>
                <span className="font-bold text-emerald-600">{receipt.amount} {receipt.asset}</span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 block font-sans font-medium">On-Chain Block</span>
                <span className="font-bold text-slate-800">#{receipt.blockNumber}</span>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200 font-mono text-[11px]">
              <div>
                <span className="text-slate-500 font-sans font-medium block">Payload SHA-256 Hash:</span>
                <p className="p-2 rounded-lg bg-white border border-slate-200 text-slate-700 break-all">{receipt.payloadHash}</p>
              </div>

              <div>
                <span className="text-slate-500 font-sans font-medium block">Facilitator Signature:</span>
                <p className="p-2 rounded-lg bg-white border border-slate-200 text-indigo-600 break-all">{receipt.signature}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
