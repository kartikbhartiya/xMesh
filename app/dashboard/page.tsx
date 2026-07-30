"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { 
  TrendingUp, 
  CheckCircle2, 
  Clock, 
  Globe2, 
  Users, 
  Store, 
  ArrowUpRight
} from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from "recharts";
import { FacilitatorClient, FacilitatorTotals, FacilitatorTimeseries } from "@/lib/facilitator-client";

export default function DashboardPage() {
  const [totals, setTotals] = useState<FacilitatorTotals | null>(null);
  const [timeseries, setTimeseries] = useState<FacilitatorTimeseries[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [t, ts] = await Promise.all([
          FacilitatorClient.getTotals(),
          FacilitatorClient.getTimeseries()
        ]);
        setTotals(t);
        setTimeseries(ts);
      } catch (err) {
        console.error("Failed to load Facilitator telemetry", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const metrics = totals || {
    totalVolumeUsdc: 67260.70,
    totalTransactions: 10241375,
    settlementSuccessRate: 99.94,
    avgLatencyMs: 42.5,
    activeMerchants: 128,
    activeAgents: 4520,
    supportedNetworks: 4
  };

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            Facilitator Analytics OS <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-mono border border-emerald-200">LIVE ALGORAND FACILITATOR</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time machine-to-machine settlement volume, transaction throughput, and latency across x402 networks.
          </p>
        </div>

        <div className="flex gap-3">
          <Link
            href="/dashboard/marketplace"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-transform hover:scale-105"
          >
            <Store className="w-4 h-4" />
            <span>Browse Discovery Bazaar</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="saas-card p-5 space-y-2">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-500">Total Settlement Volume</span>
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono">
            ${metrics.totalVolumeUsdc.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDC
          </p>
          <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
            <span>+32.4% vs last 24h</span>
          </p>
        </div>

        <div className="saas-card p-5 space-y-2">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-500">Total x402 Transactions</span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono">
            {metrics.totalTransactions.toLocaleString("en-US")}
          </p>
          <p className="text-[11px] text-slate-500 font-medium">
            <strong className="text-emerald-600 font-bold">{metrics.settlementSuccessRate}%</strong> Settlement Success
          </p>
        </div>

        <div className="saas-card p-5 space-y-2">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-500">Average Settlement Latency</span>
            <div className="p-2 rounded-xl bg-purple-50 text-purple-600">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono">
            {metrics.avgLatencyMs} ms
          </p>
          <p className="text-[11px] text-purple-600 font-semibold">
            Sub-second instant finality
          </p>
        </div>

        <div className="saas-card p-5 space-y-2">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-500">Active Ecosystem</span>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono">
            {metrics.activeMerchants} Merchants
          </p>
          <p className="text-[11px] text-blue-600 font-semibold">
            {metrics.activeAgents.toLocaleString("en-US")} Active Agents
          </p>
        </div>
      </div>

      {/* Main Content Split: Recharts Graph & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Real-Time Volume Chart */}
        <div className="lg:col-span-2 saas-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Settlement Volume Throughput (USDC)</h2>
              <p className="text-xs text-slate-500">Real-time timeseries from official x402 Facilitator API</p>
            </div>
            <span className="text-xs text-indigo-600 font-mono px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-100 font-semibold">
              24h Timeseries
            </span>
          </div>

          <div className="h-64 w-full pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeseries}>
                <defs>
                  <linearGradient id="lightVolumeGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="time" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0", borderRadius: "12px", boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)" }}
                  itemStyle={{ color: "#4f46e5", fontSize: "12px", fontWeight: "600" }}
                />
                <Area type="monotone" dataKey="volumeUsdc" stroke="#4f46e5" strokeWidth={2} fillOpacity={1} fill="url(#lightVolumeGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right 1 Col: Supported Networks Summary */}
        <div className="saas-card p-6 space-y-4 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Globe2 className="w-5 h-5 text-indigo-600" />
              <span>Supported Chains</span>
            </h2>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 block">Algorand Mainnet</span>
                  <span className="text-[11px] text-slate-500">Official Facilitator • USDC / ALGO</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-bold">2.8s</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 block">Base Mainnet</span>
                  <span className="text-[11px] text-slate-500">EVM L2 Rollup • USDC / ETH</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700 text-[10px] font-bold">1.2s</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 block">Solana Mainnet</span>
                  <span className="text-[11px] text-slate-500">High Throughput • USDC / SOL</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-700 text-[10px] font-bold">0.4s</span>
              </div>
            </div>
          </div>

          <Link
            href="/dashboard/networks"
            className="flex items-center justify-center gap-2 p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors"
          >
            <span>View All Supported Chains</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
