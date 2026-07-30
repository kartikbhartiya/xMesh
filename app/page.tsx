import React from "react";
import Link from "next/link";
import { 
  Zap, 
  ShieldCheck, 
  Globe2, 
  Store, 
  ArrowRight, 
  CheckCircle2, 
  Bot, 
  Lock, 
  Cpu, 
  CreditCard,
  FileText
} from "lucide-react";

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
          Discover paid APIs, execute autonomous machine micro-payments, verify transactions, and monitor real-time facilitator telemetry on one unified platform.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
          <Link
            href="/dashboard/marketplace"
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-md shadow-indigo-500/20 transition-transform hover:scale-105"
          >
            <span>Explore Discovery Marketplace</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <Link
            href="/dashboard"
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-sm font-semibold border border-slate-200 shadow-xs transition-colors"
          >
            <span>Open Facilitator OS</span>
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
            <p className="text-xs text-slate-600 leading-relaxed">Pay $0.01 or $0.005 per execution with instant settlement and 99.94% success rate.</p>
          </div>

          <div className="saas-card p-6 space-y-3">
            <div className="p-3 rounded-xl bg-blue-50 text-blue-600 w-fit">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Cryptographic Proof Receipts</h3>
            <p className="text-xs text-slate-600 leading-relaxed">Every transaction generates an immutable SHA-256 signed receipt for auditing and tax compliance.</p>
          </div>
        </div>
      </div>

      {/* Feature Showcase Modules */}
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-slate-900">Platform Feature Showcase</h2>
          <p className="text-xs text-slate-500">Built directly on top of the Algorand x402 Facilitator API</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <Link href="/dashboard/marketplace" className="saas-card saas-card-hover p-5 space-y-3 block group">
            <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 w-fit">
              <Store className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">1. Discovery Marketplace</h3>
            <p className="text-[11px] text-slate-500">Explore paid AI services registered on the x402 Facilitator Bazaar.</p>
          </Link>

          <Link href="/dashboard/merchants" className="saas-card saas-card-hover p-5 space-y-3 block group">
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 w-fit">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-600 transition-colors">2. Merchant Directory</h3>
            <p className="text-[11px] text-slate-500">View verified merchants, settlement volumes, and trust metrics.</p>
          </Link>

          <Link href="/dashboard/networks" className="saas-card saas-card-hover p-5 space-y-3 block group">
            <div className="p-2.5 rounded-xl bg-cyan-50 text-cyan-600 w-fit">
              <Globe2 className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-cyan-600 transition-colors">3. Multi-Chain Networks</h3>
            <p className="text-[11px] text-slate-500">Supported networks including Algorand Mainnet, Base, Solana & Ethereum.</p>
          </Link>

          <Link href="/dashboard/assistant" className="saas-card saas-card-hover p-5 space-y-3 block group">
            <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600 w-fit">
              <Bot className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-purple-600 transition-colors">4. AI Commerce Assistant</h3>
            <p className="text-[11px] text-slate-500">Query Facilitator telemetry using natural language chat.</p>
          </Link>
        </div>
      </div>
    </div>
  );
}
