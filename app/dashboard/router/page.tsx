"use client";

import React, { useState } from "react";
import { Cpu, CheckCircle2, Star, Clock, Zap, ShieldCheck } from "lucide-react";
import { XMeshClient, SmartRouteResponse } from "@/lib/xmesh-client";
import { formatINR } from "@/lib/utils";

export default function SmartRouterPage() {
  const [category, setCategory] = useState("OCR");
  const [agentId, setAgentId] = useState("agt_travel_ai");
  const [result, setResult] = useState<SmartRouteResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const handleEvaluate = async () => {
    setLoading(true);
    const res = await XMeshClient.selectSmartRoute(category, agentId);
    setResult(res);
    setLoading(false);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
          AI Smart Value Router <Cpu className="w-5 h-5 text-cyan-400" />
        </h1>
        <p className="text-xs text-gray-400 mt-1">
          Instead of defaulting to the cheapest option, XMesh dynamically scores candidates using a composite Value Matrix (Price, Latency, Reputation, SLA, Negotiated Contracts).
        </p>
      </div>

      {/* Control Card */}
      <div className="glass-panel p-6 rounded-2xl border border-gray-800 space-y-4">
        <h2 className="text-sm font-bold text-white">Test Router Selection Matrix</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="text-gray-400 block mb-1 font-medium">Service Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="OCR">OCR Document Processing</option>
              <option value="LLM">LLM Inference</option>
              <option value="Scraping">Web Scraping</option>
              <option value="Translation">Neural Translation</option>
            </select>
          </div>

          <div>
            <label className="text-gray-400 block mb-1 font-medium">Agent Wallet Context</label>
            <select
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="agt_travel_ai">TravelAgent-AI (Has Active Negotiated Contract)</option>
              <option value="agt_research_zero">ResearchAgent-Zero (Standard Rates)</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              onClick={handleEvaluate}
              disabled={loading}
              className="w-full py-2 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-xs font-semibold shadow-lg shadow-cyan-500/20 transition-all hover:scale-[1.02]"
            >
              {loading ? "Calculating Value Matrix..." : "Execute Smart Router Evaluation"}
            </button>
          </div>
        </div>
      </div>

      {/* Results View */}
      {result && (
        <div className="space-y-6">
          {/* Winner Banner */}
          <div className="p-6 rounded-2xl bg-gradient-to-r from-cyan-950/60 to-blue-950/60 border border-cyan-500/50 space-y-3 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-cyan-400 px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-500/30">
                RECOMMENDED BEST VALUE SELECTION
              </span>
              <span className="text-2xl font-bold font-mono text-emerald-400">
                Score: {result.value_score} / 100
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div>
                <h3 className="text-xl font-bold text-white">{result.service_title}</h3>
                <p className="text-xs text-gray-300">Provider: {result.provider_name}</p>
                <p className="text-xs font-mono text-cyan-300 mt-1">{result.endpoint_url}</p>
              </div>

              <div className="flex flex-col justify-center items-end">
                <span className="text-xs text-gray-400">Effective Cost per Call</span>
                <span className="text-2xl font-mono font-bold text-emerald-400">
                  {formatINR(result.effective_price_inr)}
                </span>
                {result.has_negotiated_contract && (
                  <span className="text-[11px] text-purple-400 font-semibold mt-1">
                    ✓ Contracted Rate Applied (20% Off)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Evaluated Candidates Table */}
          <div className="glass-panel p-6 rounded-2xl border border-gray-800 space-y-4">
            <h3 className="text-sm font-bold text-white">Full Evaluated Candidates Matrix</h3>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-gray-400 border-b border-gray-800 font-mono text-[11px]">
                  <tr>
                    <th className="pb-3">Provider Name</th>
                    <th className="pb-3">Price / Call</th>
                    <th className="pb-3">Latency</th>
                    <th className="pb-3">Reputation</th>
                    <th className="pb-3">Uptime</th>
                    <th className="pb-3 text-right">Value Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60 font-mono">
                  {result.all_evaluated_options.map((opt, idx) => (
                    <tr key={idx} className={opt.service_id === result.selected_service_id ? "bg-cyan-500/10" : ""}>
                      <td className="py-3 font-semibold text-white flex items-center gap-2">
                        {opt.service_id === result.selected_service_id && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        )}
                        <span>{opt.provider_name}</span>
                      </td>
                      <td className="py-3 text-emerald-400 font-bold">{formatINR(opt.effective_price_inr)}</td>
                      <td className="py-3 text-purple-400">{opt.avg_latency_ms}ms</td>
                      <td className="py-3 text-amber-400">{opt.reputation_score}★</td>
                      <td className="py-3 text-cyan-400">{opt.uptime_percentage}%</td>
                      <td className="py-3 text-right font-bold text-white">{opt.value_score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
