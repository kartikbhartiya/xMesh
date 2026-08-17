"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BookOpen, Check, Copy, Terminal, Zap, ShieldCheck, Boxes } from "lucide-react";

interface Endpoint {
  method: "GET" | "POST";
  path: string;
  description: string;
  paid?: boolean;
}

const ENDPOINTS: Endpoint[] = [
  {
    method: "POST",
    path: "/api/x402/resources/{slug}",
    description: "Runs a tool. Returns 402 without payment; executes and settles with it.",
    paid: true,
  },
  { method: "GET", path: "/api/x402/resources/{slug}", description: "Payment terms and JSON Schema for one tool." },
  { method: "GET", path: "/api/x402/catalog", description: "Discovery — every tool, price and contract." },
  { method: "POST", path: "/api/agent/run", description: "Autonomous purchase loop. Returns the full decision trace." },
  { method: "POST", path: "/api/mcp", description: "Model Context Protocol JSON-RPC endpoint." },
  { method: "GET", path: "/api/security/policy", description: "Read the enforced spend policy and current usage." },
  { method: "POST", path: "/api/security/policy", description: "Tighten the spend policy. Values clamp server-side." },
  { method: "POST", path: "/api/security/guard", description: "Screen text for prompt injection. Free." },
  { method: "GET", path: "/api/security/audit", description: "Hash-chained audit log, with verification." },
  { method: "GET", path: "/api/x402/status", description: "Readiness: facilitator health, balances, blockers." },
  { method: "GET", path: "/api/x402/transactions", description: "Settled payments read from the Algorand indexer." },
  { method: "GET", path: "/api/x402/receipt/{txId}", description: "On-chain receipt for a settled payment." },
  { method: "GET", path: "/api/x402/supported", description: "What the facilitator actually supports." },
];

const CURL_402 = `# 1. Call a paid tool with no payment — you get the terms back
curl -i -X POST localhost:3000/api/x402/resources/code-review \\
  -H 'Content-Type: application/json' \\
  -d '{"language":"typescript","code":"eval(userInput)"}'

# HTTP/1.1 402 Payment Required
# payment-required: eyJ4NDAyVmVyc2lvbiI6MiwiYWNjZXB0cyI6W3sic2NoZW1lIjoiZXhhY3Qi...`;

const CLIENT_CODE = `import { toClientAvmSigner } from "@x402-avm/avm";
import { registerExactAvmScheme } from "@x402-avm/avm/exact/client";
import { x402Client } from "@x402-avm/core/client";
import { wrapFetchWithPayment } from "@x402-avm/fetch";

const client = new x402Client();
registerExactAvmScheme(client, {
  signer: toClientAvmSigner(process.env.AVM_PRIVATE_KEY),
  algodConfig: { algodUrl: "https://testnet-api.algonode.cloud" },
});

// This fetch handles the 402 automatically: it signs a USDC
// transfer and retries, then exposes the txId in a header.
const pay = wrapFetchWithPayment(fetch, client);

const response = await pay("http://localhost:3000/api/x402/resources/code-review", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ language: "typescript", code: "eval(userInput)" }),
});`;

const MCP_CODE = `curl -s localhost:3000/api/mcp \\
  -H 'Content-Type: application/json' \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'

# Each tool advertises its price in _meta, so a budget-aware
# agent can plan before it spends:
#   { "name": "code-review", "_meta": { "priceUsdc": 0.02, ... } }`;

/**
 * Renders a copyable code block.
 *
 * @param props - The code to display and its label.
 * @returns The block element.
 */
function CodeBlock({ code, label }: { code: string; label: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800">
        <span className="text-[10px] font-mono font-semibold text-slate-400 uppercase tracking-wide">{label}</span>
        <button
          onClick={() => {
            navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          }}
          className="text-slate-400 hover:text-white transition"
          title="Copy"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>
      <pre className="p-3.5 text-[11px] leading-relaxed text-slate-100 overflow-x-auto">{code}</pre>
    </div>
  );
}

export default function DocsPage() {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          Developer Docs <BookOpen className="w-5 h-5 text-indigo-600" />
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Everything here runs against Algorand TestNet through the GoPlausible facilitator. Every payment is a real
          transaction you can open on Lora.
        </p>
      </header>

      {/* Protocol */}
      <section className="saas-card p-6 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Zap className="w-4 h-4 text-indigo-600" /> How a paid call works
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          {[
            { n: "1", t: "Request", d: "Call the endpoint with no payment attached." },
            { n: "2", t: "402", d: "Server quotes amount, USDC asset id, payTo and network." },
            { n: "3", t: "Sign", d: "Client signs an ASA transfer; the facilitator pays the fee." },
            { n: "4", t: "Settle", d: "Work runs, then it settles. The txId comes back in a header." },
          ].map((step) => (
            <div key={step.n} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <span className="text-[10px] font-bold text-indigo-600">STEP {step.n}</span>
              <p className="text-xs font-bold text-slate-900 mt-0.5">{step.t}</p>
              <p className="text-[11px] text-slate-600 leading-snug mt-1">{step.d}</p>
            </div>
          ))}
        </div>

        <p className="text-[11px] text-slate-500 leading-relaxed">
          Settlement happens <strong>after</strong> the work succeeds, so a request the server cannot fulfil is never
          charged. Input is validated against the tool&apos;s schema <strong>before</strong> a price is quoted, so a
          malformed request never reaches the facilitator either.
        </p>
      </section>

      {/* Try it */}
      <section className="space-y-4">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Terminal className="w-4 h-4 text-slate-400" /> Try it
        </h2>
        <CodeBlock label="see the 402 challenge" code={CURL_402} />
        <CodeBlock label="pay for it from any x402 client" code={CLIENT_CODE} />
      </section>

      {/* MCP */}
      <section className="space-y-4">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Boxes className="w-4 h-4 text-slate-400" /> Use it from an AI agent
        </h2>
        <p className="text-[11px] text-slate-500 leading-relaxed max-w-3xl">
          XMesh speaks the Model Context Protocol, so any MCP-capable agent discovers these tools and pays per call.
          Supported methods: <code className="font-mono text-indigo-600">initialize</code>,{" "}
          <code className="font-mono text-indigo-600">tools/list</code>,{" "}
          <code className="font-mono text-indigo-600">tools/call</code>,{" "}
          <code className="font-mono text-indigo-600">ping</code>.
        </p>
        <CodeBlock label="mcp tool discovery" code={MCP_CODE} />
      </section>

      {/* Endpoints */}
      <section className="saas-card p-6 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">API reference</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100">
                <th className="py-2 font-semibold w-16">Method</th>
                <th className="py-2 font-semibold">Path</th>
                <th className="py-2 font-semibold">Description</th>
              </tr>
            </thead>
            <tbody>
              {ENDPOINTS.map((endpoint) => (
                <tr key={`${endpoint.method}-${endpoint.path}`} className="border-b border-slate-50">
                  <td className="py-2.5">
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        endpoint.method === "GET"
                          ? "bg-blue-50 text-blue-700 border border-blue-200"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      }`}
                    >
                      {endpoint.method}
                    </span>
                  </td>
                  <td className="py-2.5 font-mono text-slate-800">
                    {endpoint.path}
                    {endpoint.paid && (
                      <span className="ml-2 text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                        PAID
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 text-slate-600">{endpoint.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Config */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="saas-card p-6 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Network configuration</h2>
          <dl className="space-y-2 text-[11px]">
            {[
              ["Network (CAIP-2)", "algorand:SGO1GKSzyE7IEPItTxCByw9x8FmnrCDexi9/cOUJOiI="],
              ["Asset", "TestNet USDC — ASA 10458941, 6 decimals"],
              ["Facilitator", "https://facilitator.goplausible.xyz"],
              ["Scheme", "exact"],
              ["Explorer", "https://lora.algokit.io/testnet"],
            ].map(([key, value]) => (
              <div key={key} className="flex flex-col">
                <dt className="text-slate-500 font-semibold">{key}</dt>
                <dd className="font-mono text-slate-800 break-all">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="saas-card p-6 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-slate-400" /> Gates before payment
          </h2>
          <ol className="space-y-2 text-[11px] text-slate-600">
            {[
              ["Injection screening", "Deterministic signature match on untrusted text."],
              ["Tool selection", "Constrained to slugs that exist in the catalogue."],
              ["Schema validation", "zod contract per tool. Failure returns 400, not 402."],
              ["Spend policy", "Per-call cap, rolling budget, call cap, allowlist."],
            ].map(([title, detail], index) => (
              <li key={title} className="flex gap-2">
                <span className="font-mono font-bold text-indigo-600 shrink-0">{index + 1}.</span>
                <span>
                  <strong className="text-slate-800">{title}</strong> — {detail}
                </span>
              </li>
            ))}
          </ol>
          <Link
            href="/dashboard/security"
            className="inline-block text-[11px] font-bold text-indigo-600 hover:text-indigo-700 pt-1"
          >
            Open the security console →
          </Link>
        </div>
      </section>
    </div>
  );
}
