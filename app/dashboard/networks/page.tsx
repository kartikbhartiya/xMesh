"use client";

import React, { useState, useEffect } from "react";
import { Globe2, ShieldCheck, Zap, RefreshCw, Layers } from "lucide-react";
import { FacilitatorClient, FacilitatorSupported } from "@/lib/facilitator-client";

export default function NetworksPage() {
  const [data, setData] = useState<FacilitatorSupported | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSupported() {
      setLoading(true);
      try {
        const res = await FacilitatorClient.getSupported();
        setData(res);
      } catch (err) {
        console.error("Failed to load supported networks", err);
      } finally {
        setLoading(false);
      }
    }
    loadSupported();
  }, []);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          Supported Chains & Assets <Globe2 className="w-5 h-5 text-indigo-600" />
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Explore supported blockchain networks, native assets, and block finality metrics registered on the x402 Facilitator (`GET /supported`).
        </p>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
          <span>Loading supported networks from Facilitator...</span>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Networks Grid */}
          <div className="saas-card p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Supported Blockchain Networks</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {data?.networks.map((net) => (
                <div key={net.id} className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">{net.name}</span>
                    <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200">
                      {net.badge}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center pt-2 text-xs font-mono">
                    <div className="bg-white p-2 rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-400 block">Type</span>
                      <span className="font-bold text-slate-800">{net.type}</span>
                    </div>
                    <div className="bg-white p-2 rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-400 block">Assets</span>
                      <span className="font-bold text-emerald-600">{net.asset}</span>
                    </div>
                    <div className="bg-white p-2 rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-400 block">Finality</span>
                      <span className="font-bold text-indigo-600">{net.avg_finality}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Assets Grid */}
          <div className="saas-card p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Supported Payment Assets</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono">
              {data?.assets.map((asset) => (
                <div key={asset.symbol} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">{asset.symbol}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold">{asset.type}</span>
                  </div>
                  <p className="text-slate-500 text-[11px] font-sans">{asset.name}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
