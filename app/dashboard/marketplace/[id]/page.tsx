"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { 
  CheckCircle2, 
  ArrowLeft, 
  ShieldCheck, 
  Globe2, 
  Clock, 
  Code2, 
  Zap, 
  Lock,
  RefreshCw,
  Sparkles
} from "lucide-react";
import { FacilitatorClient, FacilitatorResource } from "@/lib/facilitator-client";

export default function ResourceDetailPage() {
  const params = useParams();
  const resourceId = (params?.id as string) || "res_vision_ocr";

  const [resource, setResource] = useState<FacilitatorResource | null>(null);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [purchaseResult, setPurchaseResult] = useState<any>(null);
  const [groqSummary, setGroqSummary] = useState<string | null>(null);
  const [groqExplanation, setGroqExplanation] = useState<string | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  useEffect(() => {
    async function loadResource() {
      setLoading(true);
      try {
        const list = await FacilitatorClient.getResources();
        const found = list.find((r) => r.id === resourceId) || list[0];
        setResource(found);

        // Fetch Groq AI Summary
        if (found) {
          setLoadingSummary(true);
          fetch("/api/ai/summarize-resource", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: found.title,
              description: found.description,
              category: found.category,
              pricing: found.pricing,
              network: found.network
            })
          })
            .then(res => res.json())
            .then(data => setGroqSummary(data.summary))
            .catch(() => setGroqSummary(null))
            .finally(() => setLoadingSummary(false));
        }
      } catch (err) {
        console.error("Failed to load resource detail", err);
      } finally {
        setLoading(false);
      }
    }
    loadResource();
  }, [resourceId]);

  const handlePurchase = async () => {
    if (!resource) return;
    setPurchasing(true);
    setCurrentStep(1);
    setPurchaseResult(null);
    setGroqExplanation(null);

    try {
      // Step 1: Challenge Issue & Verify Signature
      setCurrentStep(1);
      const verifyRes = await FacilitatorClient.verifyPayment(
        `chal_${Date.now()}`,
        resource.cost_numeric,
        "8f9a2c1e4b5d6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a"
      );

      // Step 2: Settlement on Network
      setCurrentStep(2);
      const settleRes = await FacilitatorClient.settlePayment(
        verifyRes.challenge_id,
        resource.cost_numeric,
        resource.merchant_wallet
      );

      // Step 3: Receipt Generation from Facilitator API
      setCurrentStep(3);
      const receiptRes = await FacilitatorClient.getReceipt(settleRes.txId);

      setCurrentStep(4);
      setPurchaseResult({
        settle: settleRes,
        receipt: receiptRes
      });

      // Fetch Groq Post-Payment Explanation
      fetch("/api/ai/explain-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          txId: settleRes.txId,
          receiptId: receiptRes.receiptId,
          amount: receiptRes.amount,
          asset: receiptRes.asset,
          network: receiptRes.network,
          blockNumber: receiptRes.blockNumber,
          payloadHash: receiptRes.payloadHash
        })
      })
        .then(res => res.json())
        .then(data => setGroqExplanation(data.explanation))
        .catch(() => setGroqExplanation(null));

    } catch (err: any) {
      alert(`Purchase Flow Error: ${err?.message || "Facilitator API error"}`);
    } finally {
      setPurchasing(false);
    }
  };

  if (loading || !resource) {
    return (
      <div className="p-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
        <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
        <span>Loading resource details from Facilitator...</span>
      </div>
    );
  }

  const sampleRequest = `curl -X POST "${resource.endpoint}" \\
  -H "PAYMENT-SIGNATURE: x402-sig challenge_id=chal_9918; sig=8f9a2c..." \\
  -H "Content-Type: application/json" \\
  -d '{"input": "passport_sample.jpg"}'`;

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Back Link */}
      <Link href="/dashboard/marketplace" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors">
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Discovery Marketplace</span>
      </Link>

      {/* Main Header */}
      <div className="saas-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 uppercase">
              {resource.category}
            </span>
            <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-md border border-slate-200">
              {resource.network}
            </span>
          </div>

          <h1 className="text-2xl font-bold text-slate-900">{resource.title}</h1>
          <p className="text-xs text-slate-500 flex items-center gap-2 font-medium">
            <span>Merchant: <strong className="text-slate-800">{resource.merchant}</strong></span>
            <span>• Wallet: <code className="font-mono text-slate-600">{resource.merchant_wallet}</code></span>
          </p>
        </div>

        {/* Purchase CTA Box */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-right space-y-2 min-w-[200px]">
          <span className="text-xs text-slate-400 block font-medium">Rate / Execution</span>
          <p className="text-2xl font-mono font-bold text-emerald-600">{resource.pricing}</p>

          <button
            onClick={handlePurchase}
            disabled={purchasing}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-sm transition-all hover:scale-105 cursor-pointer disabled:opacity-50"
          >
            {purchasing ? "Processing x402 Flow..." : "Purchase Resource via x402"}
          </button>
        </div>
      </div>

      {/* Groq AI Resource Insights Card */}
      <div className="saas-card p-6 space-y-3 bg-gradient-to-r from-purple-50/50 via-indigo-50/30 to-white">
        <h2 className="text-xs font-bold text-purple-900 flex items-center gap-2 uppercase tracking-wide">
          <Sparkles className="w-4 h-4 text-purple-600" />
          <span>Groq AI Resource Summary & Best Use Cases</span>
        </h2>

        {loadingSummary ? (
          <div className="flex items-center gap-2 text-xs text-purple-700 font-medium">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Generating Groq LLM summary...</span>
          </div>
        ) : (
          <div className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap font-medium">
            {groqSummary || resource.description}
          </div>
        )}
      </div>

      {/* Purchase Flow Progress Indicator */}
      {purchasing || purchaseResult ? (
        <div className="saas-card p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center justify-between">
            <span>Official x402 Purchase Execution Pipeline</span>
            <span className="text-xs text-indigo-600 font-mono font-bold">Step {currentStep} of 4</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div className={`p-3 rounded-xl border ${currentStep >= 1 ? "bg-indigo-50 border-indigo-200 text-indigo-900" : "bg-slate-50 border-slate-200 text-slate-400"}`}>
              <span className="font-bold block">1. Challenge Issued</span>
              <span className="text-[11px]">HTTP 402 Challenge</span>
            </div>
            <div className={`p-3 rounded-xl border ${currentStep >= 2 ? "bg-indigo-50 border-indigo-200 text-indigo-900" : "bg-slate-50 border-slate-200 text-slate-400"}`}>
              <span className="font-bold block">2. Signature Verified</span>
              <span className="text-[11px]">POST /verify</span>
            </div>
            <div className={`p-3 rounded-xl border ${currentStep >= 3 ? "bg-indigo-50 border-indigo-200 text-indigo-900" : "bg-slate-50 border-slate-200 text-slate-400"}`}>
              <span className="font-bold block">3. Micro-Settlement</span>
              <span className="text-[11px]">POST /settle</span>
            </div>
            <div className={`p-3 rounded-xl border ${currentStep >= 4 ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-slate-50 border-slate-200 text-slate-400"}`}>
              <span className="font-bold block">4. Receipt Minted</span>
              <span className="text-[11px]">GET /api/receipt</span>
            </div>
          </div>

          {purchaseResult && (
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span>TRANSACTION SETTLED & VERIFIED ON-CHAIN</span>
                </span>
                <span className="font-mono">{purchaseResult.settle.txId}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono text-emerald-900">
                <div>
                  <span className="text-emerald-700 block text-[11px]">Receipt ID</span>
                  <span className="font-bold">{purchaseResult.receipt.receiptId}</span>
                </div>
                <div>
                  <span className="text-emerald-700 block text-[11px]">Amount</span>
                  <span className="font-bold">{purchaseResult.receipt.amount} {purchaseResult.receipt.asset}</span>
                </div>
                <div>
                  <span className="text-emerald-700 block text-[11px]">Network</span>
                  <span className="font-bold">{purchaseResult.receipt.network}</span>
                </div>
                <div>
                  <span className="text-emerald-700 block text-[11px]">Block #</span>
                  <span className="font-bold">{purchaseResult.receipt.blockNumber}</span>
                </div>
              </div>

              {/* Groq AI Post-Payment Explanation */}
              {groqExplanation && (
                <div className="pt-3 border-t border-emerald-200 text-xs text-emerald-950 space-y-1">
                  <span className="font-bold flex items-center gap-1.5 text-purple-800">
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                    <span>Groq AI Transaction Breakdown:</span>
                  </span>
                  <p className="leading-relaxed font-sans">{groqExplanation}</p>
                </div>
              )}
            </div>
          )}
        </div>
      ) : null}

      {/* Code Snippets & Technical Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 saas-card p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Code2 className="w-4 h-4 text-indigo-600" />
            <span>Developer Request Integration Example</span>
          </h2>

          <div className="p-4 rounded-xl bg-slate-900 font-mono text-xs text-indigo-300 overflow-x-auto">
            <pre>{sampleRequest}</pre>
          </div>
        </div>

        <div className="saas-card p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Resource Specs & SLA</h2>
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block">Uptime Guarantee</span>
              <span className="font-bold text-slate-900 font-mono">{resource.uptime}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block">Avg Response Latency</span>
              <span className="font-bold text-slate-900 font-mono">{resource.latency}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block">Supported Settlement Asset</span>
              <span className="font-bold text-emerald-600 font-mono">{resource.asset}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
