"use client";

import React, { useState, useEffect } from "react";
import { Users, Search, CheckCircle2, ShieldCheck, RefreshCw } from "lucide-react";
import { FacilitatorClient, FacilitatorMerchant } from "@/lib/facilitator-client";

export default function MerchantsPage() {
  const [merchants, setMerchants] = useState<FacilitatorMerchant[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadMerchants() {
      setLoading(true);
      try {
        const data = await FacilitatorClient.getMerchants();
        setMerchants(data);
      } catch (err) {
        console.error("Failed to load merchants", err);
      } finally {
        setLoading(false);
      }
    }
    loadMerchants();
  }, []);

  const filteredMerchants = merchants.filter(
    (m) =>
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.wallet.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.network.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          Merchant Directory <Users className="w-5 h-5 text-indigo-600" />
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Search verified digital service providers registered on the x402 Facilitator network (`GET /discovery/merchants`).
        </p>
      </div>

      {/* Search Bar */}
      <div className="saas-card p-4 flex items-center justify-between">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search merchant name, wallet address, network..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Merchants Table */}
      <div className="saas-card p-6 space-y-4">
        <h2 className="text-sm font-bold text-slate-900">Verified Service Merchants</h2>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
            <span>Loading merchants from Facilitator API...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-500 border-b border-slate-200 font-mono text-[11px]">
                <tr>
                  <th className="pb-3">Merchant Name</th>
                  <th className="pb-3">Network</th>
                  <th className="pb-3">Wallet Address</th>
                  <th className="pb-3">Total Settled Volume</th>
                  <th className="pb-3">Transactions</th>
                  <th className="pb-3 text-right">Trust Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {filteredMerchants.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80">
                    <td className="py-3.5 font-bold text-slate-900 flex items-center gap-2">
                      <span>{m.name}</span>
                      {m.verified && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                    </td>
                    <td className="py-3.5 text-slate-600">{m.network}</td>
                    <td className="py-3.5 text-slate-500 text-[11px]">{m.wallet}</td>
                    <td className="py-3.5 text-emerald-600 font-bold">${m.total_settled_usdc.toLocaleString()} USDC</td>
                    <td className="py-3.5 text-slate-700">{m.total_txs.toLocaleString()}</td>
                    <td className="py-3.5 text-right font-bold text-indigo-600">{m.trust_score}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
