"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Store, Search, CheckCircle2, Clock, ArrowRight, Sparkles, RefreshCw } from "lucide-react";
import { FacilitatorClient, FacilitatorResource } from "@/lib/facilitator-client";

export default function MarketplacePage() {
  const [resources, setResources] = useState<FacilitatorResource[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [parsingAi, setParsingAi] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);

  useEffect(() => {
    async function loadResources() {
      setLoading(true);
      try {
        const data = await FacilitatorClient.getResources(selectedCategory);
        setResources(data);
      } catch (err) {
        console.error("Failed to load discovery resources", err);
      } finally {
        setLoading(false);
      }
    }
    loadResources();
  }, [selectedCategory]);

  const handleGroqAiSearch = async () => {
    if (!searchQuery.trim()) return;
    setParsingAi(true);
    setAiMessage(null);

    try {
      const res = await fetch("/api/ai/search-parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery }),
      });

      const parsed = await res.json();
      if (parsed.category) setSelectedCategory(parsed.category);
      if (parsed.searchTerm) setSearchQuery(parsed.searchTerm);

      setAiMessage(`Groq AI filtered for Category: "${parsed.category}"`);
    } catch (e) {
      console.error("AI Search Parse Error", e);
    } finally {
      setParsingAi(false);
    }
  };

  const filteredResources = resources.filter((r) => {
    const matchesCat = selectedCategory === "all" || r.category.toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch = r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          r.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          r.merchant.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const categories = ["all", "OCR", "LLM", "Scraping", "Translation"];

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          Discovery Marketplace <Store className="w-5 h-5 text-indigo-600" />
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Explore paid digital APIs, AI endpoints, and compute resources registered on the x402 Facilitator Bazaar (`GET /discovery/resources`).
        </p>
      </div>

      {/* Filter & Search Bar */}
      <div className="saas-card p-4 space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => { setSelectedCategory(cat); setAiMessage(null); }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer capitalize ${
                  selectedCategory === cat
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search Input & Groq AI Button */}
          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search or type e.g. 'OCR API under $0.01'"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <button
              onClick={handleGroqAiSearch}
              disabled={parsingAi || !searchQuery.trim()}
              className="px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 font-semibold text-xs border border-purple-200 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {parsingAi ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-purple-600" />}
              <span>Groq Search</span>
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

      {/* Resource Cards Grid */}
      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
          <span>Loading discovery resources from x402 Facilitator...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredResources.map((res) => (
            <div 
              key={res.id} 
              className="saas-card saas-card-hover p-6 flex flex-col justify-between space-y-4 group"
            >
              <div>
                {/* Category & Network Badges */}
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 uppercase">
                    {res.category}
                  </span>
                  <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                    {res.network}
                  </span>
                </div>

                {/* Title & Merchant */}
                <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                  {res.title}
                </h3>
                <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 font-medium">
                  <span>{res.merchant}</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                </p>

                {/* Description */}
                <p className="text-xs text-slate-600 mt-3 line-clamp-2 leading-relaxed">
                  {res.description}
                </p>
              </div>

              {/* Pricing & Detail Action */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block font-medium">Rate / Call</span>
                    <span className="text-base font-mono font-bold text-emerald-600">{res.pricing}</span>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block font-medium">SLA / Latency</span>
                    <span className="font-semibold text-slate-700 font-mono">{res.uptime} ({res.latency})</span>
                  </div>
                </div>

                <Link
                  href={`/dashboard/marketplace/${res.id}`}
                  className="flex items-center justify-center gap-2 w-full py-2 rounded-xl bg-slate-50 hover:bg-indigo-50 hover:text-indigo-600 text-slate-700 text-xs font-semibold border border-slate-200 transition-colors"
                >
                  <span>View Details & Purchase</span>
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
