"use client";

import React from "react";
import { BookOpen, Code2, ShieldCheck, Terminal, ExternalLink } from "lucide-react";

export default function DocsPage() {
  const curlSnippet = `curl -X POST "http://localhost:8008/api/v1/verify" \\
  -H "Content-Type: application/json" \\
  -d '{
    "payment_signature": "x402-sig challenge_id=chal_9918...",
    "challenge_id": "chal_9918",
    "amount": 0.01
  }'`;

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          Developer Documentation <BookOpen className="w-5 h-5 text-indigo-600" />
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Technical specification and integration guide for the official x402 Algorand Payment Facilitator API.
        </p>
      </div>

      {/* Protocol Flow Card */}
      <div className="saas-card p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900">How the x402 Protocol Works</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          The x402 protocol leverages standard HTTP <code className="text-indigo-600 font-mono font-bold">402 Payment Required</code> headers to enable zero-account, pay-per-call micropayments for autonomous AI agents.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs pt-2">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-bold text-indigo-600 block font-mono">1. Challenge</span>
            <p className="text-slate-500 text-[11px]">Server issues 402 status + PAYMENT-REQUIRED header with pricing & nonce.</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-bold text-indigo-600 block font-mono">2. Verify</span>
            <p className="text-slate-500 text-[11px]">Agent signs payload and calls POST /verify on the Facilitator.</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-bold text-indigo-600 block font-mono">3. Settle</span>
            <p className="text-slate-500 text-[11px]">Facilitator executes micro-settlement on-chain via POST /settle.</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-bold text-emerald-600 block font-mono">4. Receipt</span>
            <p className="text-slate-500 text-[11px]">Facilitator returns immutable receipt via GET /api/receipt/{`{txId}`}.</p>
          </div>
        </div>
      </div>

      {/* Facilitator Endpoints Reference */}
      <div className="saas-card p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900">Official Facilitator REST Endpoints</h2>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-slate-500 border-b border-slate-200 font-mono text-[11px]">
              <tr>
                <th className="pb-3">Method</th>
                <th className="pb-3">Endpoint</th>
                <th className="pb-3">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
              <tr>
                <td className="py-3 font-bold text-emerald-600">POST</td>
                <td className="py-3 text-slate-900 font-bold">/verify</td>
                <td className="py-3 text-slate-600 font-sans">Verifies signed payment authorization payload against challenge.</td>
              </tr>
              <tr>
                <td className="py-3 font-bold text-emerald-600">POST</td>
                <td className="py-3 text-slate-900 font-bold">/settle</td>
                <td className="py-3 text-slate-600 font-sans">Executes micro-settlement on Algorand/Base/Solana/EVM networks.</td>
              </tr>
              <tr>
                <td className="py-3 font-bold text-blue-600">GET</td>
                <td className="py-3 text-slate-900 font-bold">/supported</td>
                <td className="py-3 text-slate-600 font-sans">Returns supported blockchain networks, native assets, and block finality.</td>
              </tr>
              <tr>
                <td className="py-3 font-bold text-blue-600">GET</td>
                <td className="py-3 text-slate-900 font-bold">/discovery/resources</td>
                <td className="py-3 text-slate-600 font-sans">Lists paid digital APIs registered on Facilitator Bazaar.</td>
              </tr>
              <tr>
                <td className="py-3 font-bold text-blue-600">GET</td>
                <td className="py-3 text-slate-900 font-bold">/discovery/merchants</td>
                <td className="py-3 text-slate-600 font-sans">Lists verified merchant wallets, total volume, and trust metrics.</td>
              </tr>
              <tr>
                <td className="py-3 font-bold text-blue-600">GET</td>
                <td className="py-3 text-slate-900 font-bold">/api/receipt/{`{txId}`}</td>
                <td className="py-3 text-slate-600 font-sans">Retrieves cryptographically signed receipt by transaction ID.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Code Snippet Box */}
      <div className="saas-card p-6 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Terminal className="w-4 h-4 text-indigo-600" />
          <span>Quickstart Payment Verification cURL</span>
        </h2>

        <div className="p-4 rounded-xl bg-slate-900 font-mono text-xs text-indigo-300 overflow-x-auto">
          <pre>{curlSnippet}</pre>
        </div>
      </div>
    </div>
  );
}
