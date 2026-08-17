"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  CheckCircle2,
  Wallet,
  Users,
  Zap,
  ArrowUpRight,
  AlertTriangle,
  ExternalLink,
} from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from "recharts";
import {
  FacilitatorClient,
  type OnChainTotals,
  type SettledTransaction,
  type FacilitatorStatus,
} from "@/lib/facilitator-client";

/**
 * Buckets settled payments into a cumulative volume series for the chart.
 *
 * @param transactions - Settled payments, newest first.
 * @returns Chronological points of cumulative USDC volume.
 */
function buildSeries(transactions: SettledTransaction[]) {
  const chronological = [...transactions].reverse();
  let cumulative = 0;

  return chronological.map((transaction, index) => {
    cumulative += transaction.amountUsdc;
    return {
      time: new Date(transaction.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      volumeUsdc: Number(cumulative.toFixed(6)),
      index: index + 1,
    };
  });
}

export default function DashboardPage() {
  const [totals, setTotals] = useState<OnChainTotals | null>(null);
  const [transactions, setTransactions] = useState<SettledTransaction[]>([]);
  const [status, setStatus] = useState<FacilitatorStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [chain, readiness] = await Promise.all([
          FacilitatorClient.getTransactions(100),
          FacilitatorClient.getStatus(),
        ]);
        setTotals(chain.totals);
        setTransactions(chain.transactions);
        setStatus(readiness);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to reach Algorand TestNet.");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const series = useMemo(() => buildSeries(transactions), [transactions]);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            Settlement Overview
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-mono border border-emerald-200">
              ALGORAND TESTNET
            </span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Every figure below is read from the Algorand TestNet indexer — settled x402 payments only.
          </p>
        </div>

        <Link
          href="/dashboard/x402"
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-transform hover:scale-105"
        >
          <Zap className="w-4 h-4" />
          <span>Run a live x402 payment</span>
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-center gap-2 text-sm text-red-800">
          <AlertTriangle className="w-4 h-4" />
          {error}
        </div>
      )}

      {status && !status.ready && !error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
            <AlertTriangle className="w-4 h-4" />
            Setup incomplete
          </div>
          <ul className="mt-2 space-y-1 text-xs text-amber-800 list-disc list-inside">
            {status.blockers.map((blocker) => (
              <li key={blocker}>{blocker}</li>
            ))}
          </ul>
        </div>
      )}

      {/* KPI cards — all real */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="saas-card p-5 space-y-2">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-500">Settled Volume</span>
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono">
            {loading ? "—" : `${(totals?.totalVolumeUsdc ?? 0).toFixed(6)}`}
          </p>
          <p className="text-[11px] text-slate-500 font-medium">USDC received by the merchant account</p>
        </div>

        <div className="saas-card p-5 space-y-2">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-500">Settled Payments</span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono">
            {loading ? "—" : (totals?.totalTransactions ?? 0).toLocaleString("en-US")}
          </p>
          <p className="text-[11px] text-slate-500 font-medium">
            {totals?.lastSettledAt
              ? `Last ${new Date(totals.lastSettledAt).toLocaleString()}`
              : "No payments yet"}
          </p>
        </div>

        <div className="saas-card p-5 space-y-2">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-500">Paying Agents</span>
            <div className="p-2 rounded-xl bg-purple-50 text-purple-600">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono">
            {loading ? "—" : (totals?.uniqueBuyers ?? 0)}
          </p>
          <p className="text-[11px] text-slate-500 font-medium">Distinct addresses that have paid</p>
        </div>

        <div className="saas-card p-5 space-y-2">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-500">Buyer Balance</span>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono">
            {loading ? "—" : `${(totals?.buyer.usdc ?? 0).toFixed(4)}`}
          </p>
          <p className="text-[11px] text-slate-500 font-medium">
            USDC · {(totals?.buyer.algo ?? 0).toFixed(4)} ALGO
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 saas-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Cumulative Settled Volume (USDC)</h2>
              <p className="text-xs text-slate-500">Built from real transactions on Algorand TestNet</p>
            </div>
            <span className="text-xs text-indigo-600 font-mono px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-100 font-semibold">
              {transactions.length} tx
            </span>
          </div>

          <div className="h-64 w-full pt-4">
            {series.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center">
                <p className="text-sm font-semibold text-slate-400">No settled payments yet</p>
                <Link href="/dashboard/x402" className="mt-2 text-xs font-bold text-indigo-600 hover:text-indigo-700">
                  Run your first x402 payment →
                </Link>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series}>
                  <defs>
                    <linearGradient id="lightVolumeGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="time" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#ffffff",
                      borderColor: "#e2e8f0",
                      borderRadius: "12px",
                      boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
                    }}
                    itemStyle={{ color: "#4f46e5", fontSize: "12px", fontWeight: "600" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="volumeUsdc"
                    stroke="#4f46e5"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#lightVolumeGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="saas-card p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Recent Settlements</h2>
          <p className="text-xs text-slate-500">Verifiable on the Lora explorer</p>

          {transactions.length === 0 ? (
            <p className="text-xs text-slate-400 pt-4">Nothing settled yet.</p>
          ) : (
            <div className="space-y-2 pt-2">
              {transactions.slice(0, 6).map((transaction) => (
                <a
                  key={transaction.txId}
                  href={transaction.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 hover:bg-slate-50 transition group"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] text-slate-900 truncate">{transaction.txId.slice(0, 16)}…</p>
                    <p className="text-[10px] text-slate-500">
                      round {transaction.round} · {new Date(transaction.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-bold text-slate-900">{transaction.amountUsdc.toFixed(4)}</span>
                    <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-indigo-600" />
                  </div>
                </a>
              ))}
            </div>
          )}

          <Link
            href="/dashboard/receipts"
            className="flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700 pt-2"
          >
            Inspect receipts <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
