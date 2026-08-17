import React from "react";
import Link from "next/link";
import { Zap, ShieldCheck, Globe2, Store, ArrowRight, Bot, CreditCard } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="space-y-20 py-8 bg-slate-50 min-h-screen">
      {/* Hero Section */}
      <div className="text-center max-w-4xl mx-auto space-y-6 pt-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold border border-indigo-200 shadow-2xs">
          <Zap className="w-3.5 h-3.5 fill-current text-indigo-600" />
          <span>OFFICIAL X402 SPONSOR TRACK PLATFORM</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold text-slate-900 tracking-tight leading-tight">
          The Marketplace & Commerce Hub for <span className="bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 bg-clip-text text-transparent">x402 AI Services</span>
        </h1>

        <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed font-normal">
          Eight professional AI tools — code review, contract risk, prompt guardrails and more — metered per request in USDC on Algorand. Plus an autonomous agent that picks a tool, checks its budget, and pays for it itself.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
          <Link
            href="/dashboard/agent"
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-md shadow-indigo-500/20 transition-transform hover:scale-105"
          >
            <span>Watch the agent buy a tool</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <Link
            href="/dashboard/marketplace"
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-sm font-semibold border border-slate-200 shadow-xs transition-colors"
          >
            <span>Browse the marketplace</span>
          </Link>
        </div>
      </div>

      {/* Value Proposition Grid */}
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-slate-900">Why x402 Agentic Commerce Matters</h2>
          <p className="text-xs text-slate-500 max-w-xl mx-auto">Traditional credit cards and API subscriptions fail for AI agents. x402 makes payment a native part of HTTP requests.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="saas-card p-6 space-y-3">
            <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600 w-fit">
              <CreditCard className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Zero Account Creation</h3>
            <p className="text-xs text-slate-600 leading-relaxed">Agents don&apos;t fill credit card forms or manage API keys. Payments settle directly per HTTP request.</p>
          </div>

          <div className="saas-card p-6 space-y-3">
            <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600 w-fit">
              <Zap className="w-6 h-6 fill-current" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Pay-Per-Call Micropayments</h3>
            <p className="text-xs text-slate-600 leading-relaxed">Pay 0.005–0.02 USDC per execution, settled on Algorand TestNet in seconds.</p>
          </div>

          <div className="saas-card p-6 space-y-3">
            <div className="p-3 rounded-xl bg-blue-50 text-blue-600 w-fit">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Cryptographic Proof Receipts</h3>
            <p className="text-xs text-slate-600 leading-relaxed">Every payment is a real Algorand transaction, independently verifiable on the Lora explorer.</p>
          </div>
        </div>
      </div>

      {/* Feature Showcase Modules */}
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-slate-900">See it work</h2>
          <p className="text-xs text-slate-500">Built on @x402-avm and the GoPlausible facilitator, on Algorand TestNet</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <Link href="/dashboard/agent" className="saas-card saas-card-hover p-5 space-y-3 block group">
            <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 w-fit">
              <Bot className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
              1. Autonomous agent
            </h3>
            <p className="text-[11px] text-slate-500">
              Give it a task. It picks a tool, checks its budget, and pays for the call itself.
            </p>
          </Link>

          <Link href="/dashboard/marketplace" className="saas-card saas-card-hover p-5 space-y-3 block group">
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 w-fit">
              <Store className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-600 transition-colors">
              2. Eight paid tools
            </h3>
            <p className="text-[11px] text-slate-500">
              Code review, contract risk, regex, triage and more — 0.005 to 0.05 USDC per call.
            </p>
          </Link>

          <Link href="/dashboard/security" className="saas-card saas-card-hover p-5 space-y-3 block group">
            <div className="p-2.5 rounded-xl bg-cyan-50 text-cyan-600 w-fit">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-cyan-600 transition-colors">
              3. Security console
            </h3>
            <p className="text-[11px] text-slate-500">
              Enforced spend caps, an injection guardrail, and a hash-chained audit log.
            </p>
          </Link>

          <Link href="/dashboard/docs" className="saas-card saas-card-hover p-5 space-y-3 block group">
            <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600 w-fit">
              <Globe2 className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-purple-600 transition-colors">
              4. MCP server
            </h3>
            <p className="text-[11px] text-slate-500">
              Any MCP-capable agent can discover these tools and buy them per call.
            </p>
          </Link>
        </div>
      </div>
    </div>
  );
}
