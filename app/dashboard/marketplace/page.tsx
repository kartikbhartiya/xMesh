"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Store, Search, ArrowRight, Sparkles, RefreshCw, AlertTriangle, Coins } from "lucide-react";
import { FacilitatorClient, type FacilitatorResource } from "@/lib/facilitator-client";

export default function MarketplacePage() {
  const [resources, setResources] = useState<FacilitatorResource[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [parsingAi, setParsingAi] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);

  useEffect(() => {
    async function loadResources() {
      setLoading(true);
      try {
        setResources(await FacilitatorClient.getResources(selectedCategory));
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load the resource catalogue.");
      } finally {
        setLoading(false);
      }
    }
    loadResources();
  }, [selectedCategory]);

  /**
   * Uses the LLM to turn a natural-language query into a category filter.
   */
  async function handleGroqAiSearch() {
    if (!searchQuery.trim()) return;
    setParsingAi(true);
    setAiMessage(null);

    try {
      const response = await fetch("/api/ai/search-parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery }),
      });

      const parsed = await response.json();
      if (parsed.category) setSelectedCategory(parsed.category);
      if (parsed.searchTerm) setSearchQuery(parsed.searchTerm);
      setAiMessage(`Filtered by category "${parsed.category ?? "all"}"`);
    } catch {
      setAiMessage("AI search is unavailable — set GROQ_API_KEY to enable it.");
    } finally {
      setParsingAi(false);
    }
  }

  const filteredResources = resources.filter((resource) => {
    const query = searchQuery.toLowerCase();
    return (
      resource.title.toLowerCase().includes(query) ||
      resource.description.toLowerCase().includes(query) ||
      resource.tags.some((tag) => tag.toLowerCase().includes(query))
    );
  });

  const categories = ["all", ...Array.from(new Set(resources.map((resource) => resource.category)))];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          Discovery Marketplace <Store className="w-5 h-5 text-indigo-600" />
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Live x402 resources served by this deployment. Each is priced in TestNet USDC and settles on Algorand
          through the GoPlausible facilitator.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-center gap-2 text-sm text-red-800">
          <AlertTriangle className="w-4 h-4" />
          {error}
        </div>
      )}

      <div className="saas-card p-4 space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
            {categories.map((category) => (
              <button
                key={category}
                onClick={() => {
                  setSelectedCategory(category);
                  setAiMessage(null);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer capitalize ${
                  selectedCategory === category
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search e.g. 'summarize documents'"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <button
              onClick={handleGroqAiSearch}
              disabled={parsingAi || !searchQuery.trim()}
              className="px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 font-semibold text-xs border border-purple-200 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {parsingAi ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
              )}
              <span>AI Search</span>
            </button>
          </div>
        </div>

        {aiMessage && (
          <div className="text-[11px] text-purple-700 bg-purple-50 px-3 py-1 rounded-lg border border-purple-100 font-medium flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-purple-600" />
            <span>{aiMessage}</span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
          <span>Loading resource catalogue…</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredResources.map((resource) => (
            <div
              key={resource.slug}
              className="saas-card saas-card-hover p-6 flex flex-col justify-between space-y-4 group"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 uppercase">
                    {resource.category}
                  </span>
                  <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                    {resource.networkLabel}
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                  {resource.title}
                </h3>

                <p className="text-xs text-slate-600 mt-3 line-clamp-3 leading-relaxed">{resource.description}</p>

                <div className="flex flex-wrap gap-1 mt-3">
                  {resource.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-slate-50 text-slate-600 border border-slate-200"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block font-medium">Price / call</span>
                    <span className="text-base font-mono font-bold text-emerald-600">{resource.price}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block font-medium">Asset</span>
                    <span className="font-semibold text-slate-700 font-mono flex items-center gap-1">
                      <Coins className="w-3 h-3" /> USDC #{resource.assetId}
                    </span>
                  </div>
                </div>

                <Link
                  href={`/dashboard/marketplace/${resource.slug}`}
                  className="flex items-center justify-center gap-2 w-full py-2 rounded-xl bg-slate-50 hover:bg-indigo-50 hover:text-indigo-600 text-slate-700 text-xs font-semibold border border-slate-200 transition-colors"
                >
                  <span>View details &amp; buy</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
