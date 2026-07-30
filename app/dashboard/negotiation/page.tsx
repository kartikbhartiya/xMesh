"use client";

import React, { useState } from "react";
import { Handshake, Lock, Sparkles } from "lucide-react";
import { XMeshClient } from "@/lib/xmesh-client";
import { formatINR } from "@/lib/utils";

export default function NegotiationPage() {
  const [agentId, setAgentId] = useState("agt_travel_ai");
  const [serviceId, setServiceId] = useState("srv_ocr_premium");
  const [volume, setVolume] = useState(50000);
  const [requestedDiscount, setRequestedDiscount] = useState(20);
  const [transcript, setTranscript] = useState<any[] | null>(null);
  const [lockedContract, setLockedContract] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const handleNegotiate = async () => {
    setLoading(true);
    try {
      const res = await XMeshClient.negotiateContract(agentId, serviceId, volume, requestedDiscount);
      setTranscript(res.negotiation_transcript || []);
      setLockedContract(res);
    } catch (err) {
      alert("Negotiation failed against database. Ensure backend server is running.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
          AI Bulk Contract Negotiation Studio <Handshake className="w-5 h-5 text-purple-400" />
        </h1>
        <p className="text-xs text-gray-400 mt-1">
          Autonomous AI agents negotiate custom volume pricing directly with digital service provider AIs, creating real contracted rate locks in the XMesh database.
        </p>
      </div>

      {/* Simulator Inputs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-panel p-6 rounded-2xl border border-gray-800 space-y-5">
          <h2 className="text-sm font-bold text-white">Negotiation Contract Parameters</h2>

          <div className="space-y-4 text-xs">
            <div>
              <label className="text-gray-400 block mb-1 font-medium">Target Agent</label>
              <select
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
                className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-cyan-500"
              >
                <option value="agt_travel_ai">TravelAgent-AI</option>
                <option value="agt_research_zero">ResearchAgent-Zero</option>
                <option value="agt_codegen_x">CodeGen-X</option>
              </select>
            </div>

            <div>
              <label className="text-gray-400 block mb-1 font-medium">Target Service</label>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-cyan-500"
              >
                <option value="srv_ocr_premium">Enterprise Document OCR Pro (VisionLabs)</option>
                <option value="srv_llm_fast">HyperScale Llama-3-70B Turbo</option>
                <option value="srv_scrape_headless">Stealth Headless Browser Scraper</option>
              </select>
            </div>

            <div>
              <label className="text-gray-400 block mb-1 font-medium">Monthly Volume Commitment (Calls)</label>
              <input
                type="number"
                value={volume}
                onChange={(e) => setVolume(parseInt(e.target.value) || 0)}
                className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="text-gray-400 block mb-1 font-medium">Requested Discount (% Target)</label>
              <input
                type="number"
                value={requestedDiscount}
                onChange={(e) => setRequestedDiscount(parseFloat(e.target.value) || 0)}
                className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-cyan-500"
              />
            </div>

            <button
              onClick={handleNegotiate}
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-500 hover:from-purple-500 hover:to-indigo-400 text-white font-semibold text-xs shadow-lg shadow-purple-500/20 transition-all hover:scale-105"
            >
              {loading ? "Agent Negotiating in DB..." : "Execute Real Negotiation"}
            </button>
          </div>
        </div>

        {/* Live Transcript & Contract */}
        <div className="lg:col-span-2 glass-panel p-6 rounded-2xl border border-gray-800 space-y-6">
          <h2 className="text-sm font-bold text-white flex items-center justify-between">
            <span>Negotiation Transcript & DB Contract Lock</span>
            {lockedContract && (
              <span className="text-xs px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-mono">
                DATABASE CONTRACT ACTIVE
              </span>
            )}
          </h2>

          {transcript ? (
            <div className="space-y-4">
              <div className="space-y-3 font-mono text-xs">
                {transcript.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-gray-900/80 border border-gray-800 space-y-1">
                    <span className="text-[10px] text-gray-500 uppercase font-bold">{item.role}</span>
                    <p className="text-gray-200">{item.message}</p>
                  </div>
                ))}
              </div>

              {lockedContract && (
                <div className="p-5 rounded-2xl bg-purple-950/40 border border-purple-500/40 space-y-3">
                  <div className="flex items-center justify-between text-xs text-purple-300 font-bold">
                    <span>CONTRACT ID: {lockedContract.contract_id}</span>
                    <Lock className="w-4 h-4 text-purple-400" />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2">
                    <div>
                      <span className="text-gray-400 block">Original</span>
                      <span className="text-gray-400 line-through font-mono">{formatINR(lockedContract.original_rate_inr)}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block">Contracted</span>
                      <span className="text-emerald-400 font-bold font-mono">{formatINR(lockedContract.contracted_rate_inr)}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block">Discount</span>
                      <span className="text-purple-400 font-bold font-mono">{lockedContract.discount_percentage}% OFF</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block">Est. Savings / 10k</span>
                      <span className="text-cyan-400 font-bold font-mono">{formatINR(lockedContract.savings_per_10k_calls_inr)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-12 text-center text-xs text-gray-500 space-y-2">
              <Sparkles className="w-8 h-8 mx-auto text-gray-600" />
              <p>Click &quot;Execute Real Negotiation&quot; to test AI rate locking in the database.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
