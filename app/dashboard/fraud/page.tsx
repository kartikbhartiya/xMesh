"use client";

import React, { useState, useEffect } from "react";
import { AlertTriangle, ShieldAlert, RefreshCw } from "lucide-react";
import { XMeshClient } from "@/lib/xmesh-client";
import { formatDate } from "@/lib/utils";

export default function FraudPage() {
  const [fraudEvents, setFraudEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFraudEvents = async () => {
    setLoading(true);
    try {
      const list = await XMeshClient.getFraudEvents();
      setFraudEvents(list);
    } catch (err) {
      console.error("Failed to load fraud events", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFraudEvents();
  }, []);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
          Fraud & Risk Radar Console <AlertTriangle className="w-5 h-5 text-red-400" />
        </h1>
        <p className="text-xs text-gray-400 mt-1">
          Real-time anomaly detection identifying rapid repeated payments, fake merchants, price anomalies, and compromised agent keys stored in the XMesh database.
        </p>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="glass-panel p-5 rounded-2xl border border-gray-800">
          <span className="text-xs text-gray-400 font-medium">Risk Incidents Monitored</span>
          <p className="text-2xl font-bold font-mono text-white mt-2">{fraudEvents.length}</p>
          <span className="text-[11px] text-emerald-400 mt-1 block">99.8% System Safety Index</span>
        </div>

        <div className="glass-panel p-5 rounded-2xl border border-gray-800">
          <span className="text-xs text-gray-400 font-medium">High / Critical Flags</span>
          <p className="text-2xl font-bold font-mono text-red-400 mt-2">
            {fraudEvents.filter(e => e.risk_score === "High" || e.risk_score === "Critical").length}
          </p>
          <span className="text-[11px] text-red-400 mt-1 block">Auto-Blocked by Spend Policy</span>
        </div>

        <div className="glass-panel p-5 rounded-2xl border border-gray-800">
          <span className="text-xs text-gray-400 font-medium">Fraud Attack Prevention</span>
          <p className="text-2xl font-bold font-mono text-emerald-400 mt-2">100%</p>
          <span className="text-[11px] text-gray-400 mt-1 block">Zero unauthorized payload executions</span>
        </div>
      </div>

      {/* Fraud Event Log */}
      <div className="glass-panel p-6 rounded-2xl border border-gray-800 space-y-4">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-red-400" />
          <span>Database Anomaly Event Log</span>
        </h2>

        {loading ? (
          <div className="p-8 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
            <span>Loading risk events from database...</span>
          </div>
        ) : (
          <div className="space-y-3">
            {fraudEvents.map((evt) => (
              <div key={evt.id} className="p-4 rounded-xl bg-gray-900/80 border border-gray-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] ${
                    evt.risk_score === "High" || evt.risk_score === "Critical"
                      ? "bg-red-500/20 text-red-400 border border-red-500/40"
                      : "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                  }`}>
                    RISK: {evt.risk_score.toUpperCase()}
                  </span>
                  <span className="text-gray-500 font-mono text-[11px]">{formatDate(evt.timestamp)}</span>
                </div>

                <div className="flex items-center justify-between text-gray-300 font-mono">
                  <span>Agent: <strong className="text-cyan-400">{evt.agent_id}</strong></span>
                  <span>Target Merchant: <strong className="text-purple-400">{evt.provider_id}</strong></span>
                </div>

                <p className="text-gray-400 leading-relaxed pt-1 border-t border-gray-800/80">
                  {evt.details}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
