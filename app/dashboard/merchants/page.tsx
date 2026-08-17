"use client";

import React, { useEffect, useState } from "react";
import { Users, CheckCircle2, RefreshCw, AlertTriangle, ArrowUpRight, Wallet } from "lucide-react";
import {
  FacilitatorClient,
  type OnChainTotals,
  type SettledTransaction,
} from "@/lib/facilitator-client";

interface AgentSummary {
  address: string;
  paidUsdc: number;
  payments: number;
  lastSeen: string;
}

/**
 * Aggregates settled payments per paying address.
 *
 * @param transactions - Settled payments.
 * @returns One summary per distinct payer, highest spend first.
 */
function summariseAgents(transactions: SettledTransaction[]): AgentSummary[] {
  const byAddress = new Map<string, AgentSummary>();

  for (const transaction of transactions) {
    const existing = byAddress.get(transaction.sender);
    if (existing) {
      existing.paidUsdc += transaction.amountUsdc;
      existing.payments += 1;
      if (transaction.timestamp > existing.lastSeen) existing.lastSeen = transaction.timestamp;
    } else {
      byAddress.set(transaction.sender, {
        address: transaction.sender,
        paidUsdc: transaction.amountUsdc,
        payments: 1,
        lastSeen: transaction.timestamp,
      });
    }
  }

  return [...byAddress.values()].sort((a, b) => b.paidUsdc - a.paidUsdc);
}

export default function MerchantsPage() {
  const [totals, setTotals] = useState<OnChainTotals | null>(null);
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    FacilitatorClient.getTransactions(100)
      .then((data) => {
        setTotals(data.totals);
        setAgents(summariseAgents(data.transactions));
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to read chain data."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          Merchant &amp; Agent Directory <Users className="w-5 h-5 text-indigo-600" />
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Participants in this deployment&apos;s x402 economy, derived from settled Algorand TestNet transactions.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-center gap-2 text-sm text-red-800">
          <AlertTriangle className="w-4 h-4" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
          Reading chain data…
        </div>
      ) : (
        <>
          {/* Merchant */}
          <div className="saas-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">Resource merchant</h2>
              {totals?.merchant.optedIntoUsdc && (
                <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3" /> USDC ENABLED
                </span>
              )}
            </div>

            <p className="font-mono text-xs text-slate-700 break-all">{totals?.merchant.address ?? "—"}</p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-xs">
              <Stat label="Received" value={`${(totals?.totalVolumeUsdc ?? 0).toFixed(6)} USDC`} />
              <Stat label="Payments" value={String(totals?.totalTransactions ?? 0)} />
              <Stat label="USDC balance" value={`${(totals?.merchant.usdc ?? 0).toFixed(6)}`} />
              <Stat label="ALGO balance" value={`${(totals?.merchant.algo ?? 0).toFixed(4)}`} />
            </div>
          </div>

          {/* Agents */}
          <div className="saas-card p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-slate-400" /> Paying agents
            </h2>

            {agents.length === 0 ? (
              <p className="text-xs text-slate-400">No agent has paid yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-slate-100">
                      <th className="py-2 font-semibold">Address</th>
                      <th className="py-2 font-semibold">Total paid</th>
                      <th className="py-2 font-semibold">Payments</th>
                      <th className="py-2 font-semibold">Last seen</th>
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {agents.map((agent) => (
                      <tr key={agent.address} className="border-b border-slate-50">
                        <td className="py-2.5 font-mono text-slate-700">
                          {agent.address.slice(0, 10)}…{agent.address.slice(-6)}
                        </td>
                        <td className="py-2.5 font-semibold text-slate-900">{agent.paidUsdc.toFixed(6)} USDC</td>
                        <td className="py-2.5 text-slate-600">{agent.payments}</td>
                        <td className="py-2.5 text-slate-500">{new Date(agent.lastSeen).toLocaleString()}</td>
                        <td className="py-2.5">
                          <a
                            href={`https://lora.algokit.io/testnet/account/${agent.address}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-indigo-600 hover:text-indigo-700"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Renders a labelled statistic.
 *
 * @param props - The label and value.
 * @returns The stat element.
 */
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] text-slate-400 font-medium">{label}</p>
      <p className="font-mono font-bold text-slate-900 mt-0.5">{value}</p>
    </div>
  );
}
