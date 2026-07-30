"use client";

import React from "react";
import { LineChart, Activity, Zap, Layers, Server } from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";

const categoryVolume = [
  { category: "OCR", volume: 4820, spend: 5302 },
  { category: "LLM", volume: 3910, spend: 1955 },
  { category: "Scraping", volume: 2100, spend: 3150 },
  { category: "Translation", volume: 940, spend: 564 },
  { category: "Vision", volume: 710, spend: 1420 },
];

export default function AnalyticsPage() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
          Telemetry & Performance Analytics <LineChart className="w-5 h-5 text-cyan-400" />
        </h1>
        <p className="text-xs text-gray-400 mt-1">
          Detailed metrics breakdown across agent spend categories, settlement latency percentiles, and provider performance SLAs.
        </p>
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Volume Breakdown */}
        <div className="glass-panel p-6 rounded-2xl border border-gray-800 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center justify-between">
            <span>Transaction Volume by Service Category</span>
            <span className="text-xs font-mono text-cyan-400">Total: 12,480 calls</span>
          </h2>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryVolume}>
                <XAxis dataKey="category" stroke="#4b5563" fontSize={11} tickLine={false} />
                <YAxis stroke="#4b5563" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0f172a", borderColor: "#1e293b", borderRadius: "12px" }}
                  itemStyle={{ color: "#38bdf8", fontSize: "12px" }}
                />
                <Bar dataKey="volume" fill="#38bdf8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Revenue Breakdown */}
        <div className="glass-panel p-6 rounded-2xl border border-gray-800 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center justify-between">
            <span>Total Spend (INR) by Service Category</span>
            <span className="text-xs font-mono text-emerald-400">Total: ₹48,920.50</span>
          </h2>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryVolume}>
                <XAxis dataKey="category" stroke="#4b5563" fontSize={11} tickLine={false} />
                <YAxis stroke="#4b5563" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0f172a", borderColor: "#1e293b", borderRadius: "12px" }}
                  itemStyle={{ color: "#34d399", fontSize: "12px" }}
                />
                <Bar dataKey="spend" fill="#34d399" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
