"use client";

import React, { useState, useEffect } from "react";
import { Globe2, ShieldCheck, RefreshCw, AlertTriangle, CheckCircle2 } from "lucide-react";
import { FacilitatorClient, type SupportedResponse } from "@/lib/facilitator-client";

export default function NetworksPage() {
  const [data, setData] = useState<SupportedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    FacilitatorClient.getSupported()
      .then((response) => {
        setData(response);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Facilitator unreachable."))
      .finally(() => setLoading(false));
  }, []);

  const grouped = (data?.networks ?? []).reduce<Record<string, SupportedResponse["networks"]>>(
    (accumulator, network) => {
      (accumulator[network.family] ??= []).push(network);
      return accumulator;
    },
    {},
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          Supported Networks <Globe2 className="w-5 h-5 text-indigo-600" />
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Fetched live from the facilitator&apos;s <code className="font-mono text-indigo-600">/supported</code> document.
          This is what the facilitator actually accepts, not a static list.
        </p>
        {data && <p className="text-[11px] text-slate-400 mt-1 font-mono">{data.facilitator}</p>}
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
          Querying facilitator…
        </div>
      ) : (
        Object.entries(grouped).map(([family, networks]) => (
          <div key={family} className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              {family}
              <span className="text-[10px] font-medium text-slate-400">({networks.length})</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {networks.map((network) => (
                <div
                  key={`${network.id}-${network.x402Version}`}
                  className={`saas-card p-5 space-y-3 ${
                    network.isActiveNetwork ? "border-emerald-300 ring-1 ring-emerald-100" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{network.name}</h3>
                    {network.isActiveNetwork && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                        IN USE
                      </span>
                    )}
                  </div>

                  <p className="text-[10px] font-mono text-slate-500 break-all">{network.id}</p>

                  <div className="flex items-center gap-3 text-[11px] text-slate-600 pt-2 border-t border-slate-100">
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> {network.scheme}
                    </span>
                    <span className="text-slate-400">x402 v{network.x402Version}</span>
                  </div>

                  {network.feePayer && (
                    <div className="text-[10px] text-slate-500">
                      <p className="flex items-center gap-1 font-semibold text-slate-600">
                        <ShieldCheck className="w-3 h-3" /> Fee payer
                      </p>
                      <p className="font-mono break-all mt-0.5">{network.feePayer}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
