"use client";

import React, { useState, useEffect } from "react";
import { ShieldCheck, CheckCircle2, Lock, Save, RefreshCw } from "lucide-react";
import { XMeshClient } from "@/lib/xmesh-client";
import { formatINR } from "@/lib/utils";

export default function PoliciesPage() {
  const [agentId, setAgentId] = useState("agt_travel_ai");
  const [dailyLimit, setDailyLimit] = useState(5000.0);
  const [maxPerCall, setMaxPerCall] = useState(500.0);
  const [humanApprovalThreshold, setHumanApprovalThreshold] = useState(1000.0);
  const [allowUnverified, setAllowUnverified] = useState(false);
  const [officeHoursOnly, setOfficeHoursOnly] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [categories, setCategories] = useState({
    OCR: true,
    LLM: true,
    Scraping: true,
    Translation: true,
    Vision: true,
    Weather: true
  });

  const loadPolicy = async () => {
    setLoading(true);
    try {
      const pol = await XMeshClient.getPolicy(agentId);
      if (pol) {
        setDailyLimit(pol.daily_limit_inr);
        setMaxPerCall(pol.max_per_call_inr);
        setHumanApprovalThreshold(pol.requires_human_approval_above_inr);
        setAllowUnverified(pol.allow_unverified_merchants);
        setOfficeHoursOnly(pol.office_hours_only);
      }
    } catch (err) {
      console.error("Failed to load policy", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPolicy();
  }, [agentId]);

  const handleCategoryToggle = (cat: string) => {
    setCategories(prev => ({ ...prev, [cat as keyof typeof prev]: !prev[cat as keyof typeof prev] }));
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const activeCats = Object.keys(categories).filter(c => categories[c as keyof typeof categories]);
      await XMeshClient.updatePolicy({
        agent_id: agentId,
        daily_limit_inr: dailyLimit,
        max_per_call_inr: maxPerCall,
        allowed_categories: activeCats,
        allow_unverified_merchants: allowUnverified,
        requires_human_approval_above_inr: humanApprovalThreshold,
        office_hours_only: officeHoursOnly,
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      alert("Failed to update policy in database. Ensure backend server is running.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            Spend Policy & Security Governance <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Enforce daily budget caps, vendor trust requirements, time windows, and human-in-the-loop approval thresholds directly in the XMesh database.
          </p>
        </div>

        {savedSuccess && (
          <div className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-400 text-xs border border-emerald-500/40 flex items-center gap-2 font-medium animate-pulse">
            <CheckCircle2 className="w-4 h-4" />
            <span>Policy Saved & Active in Database</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSavePolicy} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Policy Controls */}
        <div className="lg:col-span-2 glass-panel p-6 rounded-2xl border border-gray-800 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">Agent Wallet Governance Rules</h2>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-gray-400 font-medium">Select Agent:</span>
              <select
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
                className="bg-gray-900 border border-gray-800 rounded-lg px-2.5 py-1 text-white font-mono"
              >
                <option value="agt_travel_ai">TravelAgent-AI</option>
                <option value="agt_research_zero">ResearchAgent-Zero</option>
                <option value="agt_codegen_x">CodeGen-X</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
              <span>Loading policy rules from database...</span>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
                <div>
                  <label className="text-gray-300 block mb-1 font-medium">Daily Budget Limit (INR)</label>
                  <input
                    type="number"
                    value={dailyLimit}
                    onChange={(e) => setDailyLimit(parseFloat(e.target.value) || 0)}
                    className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-cyan-500"
                  />
                  <p className="text-[11px] text-gray-500 mt-1">Maximum total expenditure per 24-hour cycle.</p>
                </div>

                <div>
                  <label className="text-gray-300 block mb-1 font-medium">Max Cost per Single API Call (INR)</label>
                  <input
                    type="number"
                    value={maxPerCall}
                    onChange={(e) => setMaxPerCall(parseFloat(e.target.value) || 0)}
                    className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-cyan-500"
                  />
                  <p className="text-[11px] text-gray-500 mt-1">Transactions above this amount are blocked automatically.</p>
                </div>

                <div>
                  <label className="text-gray-300 block mb-1 font-medium">Human Approval Trigger Threshold (INR)</label>
                  <input
                    type="number"
                    value={humanApprovalThreshold}
                    onChange={(e) => setHumanApprovalThreshold(parseFloat(e.target.value) || 0)}
                    className="w-full bg-gray-900 border border-gray-800 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-cyan-500"
                  />
                  <p className="text-[11px] text-gray-500 mt-1">Requires explicit human sign-off for large purchases.</p>
                </div>
              </div>

              {/* Category Allowlists */}
              <div className="space-y-2 pt-2 border-t border-gray-800">
                <label className="text-xs font-medium text-gray-300 block">Allowed Service Categories</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {Object.keys(categories).map((cat) => (
                    <label key={cat} className="flex items-center gap-2 p-2.5 rounded-xl bg-gray-900/60 border border-gray-800 cursor-pointer text-xs">
                      <input
                        type="checkbox"
                        checked={categories[cat as keyof typeof categories]}
                        onChange={() => handleCategoryToggle(cat)}
                        className="rounded text-cyan-500 focus:ring-0"
                      />
                      <span className="text-gray-200 font-medium">{cat}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Security Switches */}
              <div className="space-y-3 pt-2 border-t border-gray-800 text-xs">
                <div className="flex items-center justify-between p-3 rounded-xl bg-gray-900/60 border border-gray-800">
                  <div>
                    <span className="font-semibold text-white block">Allow Unverified Merchants</span>
                    <span className="text-[11px] text-gray-400">If disabled, agent can only transact with verified providers.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAllowUnverified(!allowUnverified)}
                    className={`w-11 h-6 rounded-full transition-colors relative ${allowUnverified ? "bg-cyan-500" : "bg-gray-800"}`}
                  >
                    <div className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${allowUnverified ? "right-1" : "left-1"}`} />
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-gray-900/60 border border-gray-800">
                  <div>
                    <span className="font-semibold text-white block">Restrict to Office Hours Only</span>
                    <span className="text-[11px] text-gray-400">Only permit transactions between 09:00 AM - 06:00 PM IST.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOfficeHoursOnly(!officeHoursOnly)}
                    className={`w-11 h-6 rounded-full transition-colors relative ${officeHoursOnly ? "bg-cyan-500" : "bg-gray-800"}`}
                  >
                    <div className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${officeHoursOnly ? "right-1" : "left-1"}`} />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-semibold text-xs shadow-lg shadow-emerald-500/20 transition-all hover:scale-[1.01]"
              >
                <Save className="w-4 h-4" />
                <span>{submitting ? "Saving to Database..." : "Save & Apply Policy Rules"}</span>
              </button>
            </>
          )}
        </div>

        {/* Right 1 Col: Security Policy Summary */}
        <div className="glass-panel p-6 rounded-2xl border border-gray-800 space-y-5">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-400" />
            <span>DB Policy Enforcement Summary</span>
          </h2>

          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-gray-900/80 border border-gray-800 space-y-1">
              <span className="text-gray-400 block font-medium">Daily Limit</span>
              <p className="text-lg font-mono font-bold text-emerald-400">{formatINR(dailyLimit)}</p>
            </div>

            <div className="p-3 rounded-xl bg-gray-900/80 border border-gray-800 space-y-1">
              <span className="text-gray-400 block font-medium">Max Call Price</span>
              <p className="text-base font-mono font-bold text-cyan-400">{formatINR(maxPerCall)}</p>
            </div>

            <div className="p-3 rounded-xl bg-gray-900/80 border border-gray-800 space-y-1">
              <span className="text-gray-400 block font-medium">Human Approval Above</span>
              <p className="text-base font-mono font-bold text-amber-400">{formatINR(humanApprovalThreshold)}</p>
            </div>

            <div className="p-3 rounded-xl bg-gray-900/80 border border-gray-800 space-y-1">
              <span className="text-gray-400 block font-medium">Unverified Merchants</span>
              <p className={`font-semibold ${allowUnverified ? "text-amber-400" : "text-emerald-400"}`}>
                {allowUnverified ? "ALLOWED (High Risk)" : "PROHIBITED (Secure)"}
              </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
