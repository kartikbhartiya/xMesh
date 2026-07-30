"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Wallet, Bot, ShieldCheck, ArrowUpRight, Search } from "lucide-react";
import { formatINR } from "@/lib/utils";

export function Navbar() {
  const [selectedAgent, setSelectedAgent] = useState("agt_travel_ai");

  return (
    <header className="h-16 border-b border-slate-200 bg-white/90 backdrop-blur-md fixed top-0 right-0 left-64 z-30 flex items-center justify-between px-8 shadow-2xs">
      {/* Left: Active Agent Context */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
          <Bot className="w-4 h-4 text-indigo-600" />
          <span className="text-xs text-slate-500 font-medium">Active Agent:</span>
          <select
            value={selectedAgent}
            onChange={(e) => setSelectedAgent(e.target.value)}
            className="bg-transparent text-xs text-slate-900 font-bold focus:outline-none cursor-pointer"
          >
            <option value="agt_travel_ai">TravelAgent-AI</option>
            <option value="agt_research_zero">ResearchAgent-Zero</option>
            <option value="agt_codegen_x">CodeGen-X</option>
          </select>
        </div>

        <div className="flex items-center gap-2 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
          <Wallet className="w-4 h-4 text-emerald-600" />
          <span className="text-xs text-emerald-700 font-medium">Wallet Balance:</span>
          <span className="text-xs text-emerald-700 font-mono font-bold">15,450.00 USDC</span>
        </div>
      </div>

      {/* Right: Facilitator Status & Docs Quick Link */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs border border-emerald-200 font-medium">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Facilitator API Online</span>
        </div>

        <Link
          href="/dashboard/marketplace"
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm shadow-indigo-500/20 transition-all hover:scale-105"
        >
          <span>Explore Discovery Bazaar</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </header>
  );
}
