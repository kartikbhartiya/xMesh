"use client";

import React, { useState } from "react";
import { KeyRound, Copy, Check, Terminal, ExternalLink, Code2, Plus } from "lucide-react";

export default function DeveloperPage() {
  const [copied, setCopied] = useState(false);
  const [apiKey, setApiKey] = useState("xmesh_live_sk_8f9a2c1e4b5d6f7a8b9c0d1e2f3a4b5c");

  const copyToClipboard = () => {
    navigator.clipboard.writeText(apiKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const curlSnippet = `curl -X POST "http://localhost:8000/api/v1/payments/execute" \\
  -H "Authorization: Bearer ${apiKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "agent_id": "agt_travel_ai",
    "service_id": "srv_ocr_premium",
    "amount_inr": 0.88
  }'`;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
          Developer Portal & API Key Manager <KeyRound className="w-5 h-5 text-cyan-400" />
        </h1>
        <p className="text-xs text-gray-400 mt-1">
          Integrate your AI Agents directly with the XMesh SDK and manage project API credentials.
        </p>
      </div>

      {/* API Key Box */}
      <div className="glass-panel p-6 rounded-2xl border border-gray-800 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-white">XMesh Production API Key</h2>
            <p className="text-xs text-gray-400">Use this secret key in your Agent runtime environment headers.</p>
          </div>

          <button
            onClick={() => setApiKey(`xmesh_live_sk_${Math.random().toString(36).slice(2)}`)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs font-medium text-gray-300 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Generate New Key</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="password"
            readOnly
            value={apiKey}
            className="flex-1 bg-gray-950 border border-gray-800 rounded-xl px-4 py-2.5 text-xs text-cyan-400 font-mono focus:outline-none"
          />
          <button
            onClick={copyToClipboard}
            className="px-4 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 text-xs font-semibold border border-cyan-500/40 flex items-center gap-2 transition-all"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? "Copied!" : "Copy Key"}</span>
          </button>
        </div>
      </div>

      {/* Code Snippet Box */}
      <div className="glass-panel p-6 rounded-2xl border border-gray-800 space-y-4">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Terminal className="w-4 h-4 text-cyan-400" />
          <span>Quickstart cURL Integration</span>
        </h2>

        <div className="p-4 rounded-xl bg-gray-950 font-mono text-xs text-cyan-300 border border-gray-800 overflow-x-auto">
          <pre>{curlSnippet}</pre>
        </div>
      </div>

      {/* OpenAPI Docs Link */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-blue-950/40 to-cyan-950/40 border border-cyan-500/30 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-white">Interactive Swagger / OpenAPI Specification</h3>
          <p className="text-xs text-gray-400 mt-1">Explore all REST APIs, schemas, and interactive test endpoints.</p>
        </div>

        <a
          href="http://localhost:8000/docs"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 text-xs font-semibold border border-cyan-500/40 transition-transform hover:scale-105"
        >
          <span>Open Swagger UI (/docs)</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
