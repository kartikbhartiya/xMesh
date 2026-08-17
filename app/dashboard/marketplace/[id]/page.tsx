"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  ArrowLeft,
  ShieldCheck,
  Globe2,
  Code2,
  Zap,
  Lock,
  Loader2,
  AlertTriangle,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";
import {
  FacilitatorClient,
  type FacilitatorResource,
  type FacilitatorStatus,
  type PurchaseResponse,
} from "@/lib/facilitator-client";
import { LatexMarkdown } from "@/components/LatexMarkdown";

const STEPS = [
  { label: "Request", detail: "Call the endpoint with no payment attached" },
  { label: "402 Challenge", detail: "Server quotes price, asset and payee" },
  { label: "Sign", detail: "Agent signs an Algorand USDC transfer" },
  { label: "Settle", detail: "Facilitator submits it to TestNet" },
];

export default function ResourceDetailPage() {
  const params = useParams();
  const slug = (params?.id as string) || "code-review";

  const [resource, setResource] = useState<FacilitatorResource | null>(null);
  const [status, setStatus] = useState<FacilitatorStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("{}");
  const [inputError, setInputError] = useState<string | null>(null);
  const [purchasing, setPurchasing] = useState(false);
  const [step, setStep] = useState(0);
  const [purchase, setPurchase] = useState<PurchaseResponse | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);

  // `loading` starts true, so this deliberately does not set it synchronously —
  // doing so inside an effect triggers a cascading render.
  const load = useCallback(async () => {
    try {
      const [resources, readiness] = await Promise.all([
        FacilitatorClient.getResources(),
        FacilitatorClient.getStatus(),
      ]);
      const found = resources.find((entry) => entry.slug === slug) ?? resources[0] ?? null;
      setResource(found);
      if (found) setInput(JSON.stringify(found.inputExample, null, 2));
      setStatus(readiness);
    } catch {
      setResource(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  /**
   * Runs the real x402 purchase for this resource.
   */
  async function handlePurchase() {
    if (!resource) return;

    let parsedInput: unknown;
    try {
      parsedInput = JSON.parse(input);
    } catch {
      setInputError("Request body must be valid JSON.");
      return;
    }

    setInputError(null);
    setPurchasing(true);
    setPurchase(null);
    setExplanation(null);
    setStep(1);

    const ticker = setInterval(() => setStep((current) => (current < 4 ? current + 1 : current)), 900);

    try {
      const result = await FacilitatorClient.purchase(resource.slug, parsedInput as Record<string, unknown>);
      setPurchase(result);
      setStep(result.txId ? 4 : 0);

      if (result.txId) {
        fetch("/api/ai/explain-transaction", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            txId: result.txId,
            amount: result.resource.priceUsdc,
            asset: "USDC",
            network: "Algorand TestNet",
            payer: result.payer,
            payTo: result.payTo,
          }),
        })
          .then((response) => response.json())
          .then((data) => setExplanation(data.explanation ?? null))
          .catch(() => setExplanation(null));
      }
    } finally {
      clearInterval(ticker);
      setPurchasing(false);
    }
  }

  if (loading) {
    return (
      <div className="p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
        Loading resource…
      </div>
    );
  }

  if (!resource) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/marketplace" className="text-xs font-semibold text-indigo-600 flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to marketplace
        </Link>
        <p className="text-sm text-slate-600">Resource not found.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/marketplace"
        className="text-xs font-semibold text-slate-500 hover:text-indigo-600 flex items-center gap-1.5"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to marketplace
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Detail */}
        <div className="lg:col-span-2 space-y-6">
          <div className="saas-card p-6">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 uppercase">
                {resource.category}
              </span>
              <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200 flex items-center gap-1">
                <Globe2 className="w-3 h-3" /> {resource.networkLabel}
              </span>
            </div>

            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{resource.title}</h1>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">{resource.description}</p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-5 border-t border-slate-100 text-xs">
              <div>
                <p className="text-[10px] text-slate-400 font-medium">Price</p>
                <p className="font-mono font-bold text-emerald-600 text-sm">{resource.price}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-medium">Asset</p>
                <p className="font-mono font-semibold text-slate-800 text-sm">USDC</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-medium">ASA ID</p>
                <p className="font-mono font-semibold text-slate-800 text-sm">{resource.assetId}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-medium">Scheme</p>
                <p className="font-mono font-semibold text-slate-800 text-sm">{resource.scheme}</p>
              </div>
            </div>
          </div>

          {/* Endpoint reference */}
          <div className="saas-card p-6 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Code2 className="w-4 h-4 text-slate-400" /> Endpoint
            </h2>
            <pre className="rounded-lg bg-slate-900 text-slate-100 p-3 text-[11px] overflow-x-auto">
              {`POST ${resource.endpoint}\nContent-Type: application/json\n\n${JSON.stringify(resource.inputExample, null, 2)}`}
            </pre>
            <p className="text-[11px] text-slate-500">
              Called without payment this returns <strong>HTTP 402</strong> with a{" "}
              <code className="font-mono">PAYMENT-REQUIRED</code> header. Any x402 client can satisfy it.
            </p>
          </div>

          {/* Result */}
          {purchase && (
            <div
              className={`saas-card p-6 space-y-3 ${
                purchase.txId ? "border-emerald-200" : "border-red-200"
              }`}
            >
              {purchase.txId ? (
                <>
                  <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
                    <CheckCircle2 className="w-4 h-4" /> Settled on Algorand TestNet in {purchase.elapsedMs}ms
                  </div>

                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-[11px] font-semibold text-slate-500">Transaction ID</p>
                    <p className="font-mono text-xs text-slate-900 break-all mt-0.5">{purchase.txId}</p>
                    <a
                      href={purchase.explorerUrl ?? "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-700"
                    >
                      Verify on Lora explorer <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 mb-1">Resource response</p>
                    <pre className="rounded-lg bg-slate-900 text-slate-100 p-3 text-[11px] overflow-x-auto">
                      {JSON.stringify(purchase.result, null, 2)}
                    </pre>
                  </div>

                  {explanation && (
                    <div className="rounded-lg border border-purple-100 bg-purple-50/50 p-3">
                      <p className="text-[11px] font-bold text-purple-700 flex items-center gap-1.5 mb-1">
                        <Sparkles className="w-3 h-3" /> AI settlement breakdown
                      </p>
                      <div className="text-xs text-slate-700">
                        <LatexMarkdown content={explanation} />
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
                    <AlertTriangle className="w-4 h-4" /> {purchase.error ?? "Payment did not settle"}
                  </div>
                  {purchase.details && <p className="text-xs text-red-600 break-all">{purchase.details}</p>}
                  {purchase.hint && <p className="text-xs text-red-500">{purchase.hint}</p>}
                </>
              )}
            </div>
          )}
        </div>

        {/* Purchase panel */}
        <div className="space-y-4">
          <div className="saas-card p-5 space-y-4 lg:sticky lg:top-24">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <Lock className="w-3.5 h-3.5 text-indigo-600" /> Pay with x402
            </div>

            {status && !status.ready && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-1">
                <p className="text-[11px] font-bold text-amber-900 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> Setup incomplete
                </p>
                {status.blockers.map((blocker) => (
                  <p key={blocker} className="text-[10px] text-amber-800">
                    {blocker}
                  </p>
                ))}
              </div>
            )}

            <div>
              <label className="text-[11px] font-semibold text-slate-600">Request body (JSON)</label>
              <textarea
                value={input}
                onChange={(event) => {
                  setInput(event.target.value);
                  setInputError(null);
                }}
                rows={8}
                spellCheck={false}
                className={`mt-1 w-full rounded-lg border p-2.5 font-mono text-[11px] text-slate-800 focus:outline-none focus:ring-2 ${
                  inputError ? "border-red-300 focus:ring-red-200" : "border-slate-200 focus:ring-indigo-200"
                }`}
              />
              {inputError && <p className="mt-1 text-[10px] font-semibold text-red-600">{inputError}</p>}
            </div>

            <div className="flex items-center justify-between text-xs border-t border-slate-100 pt-3">
              <span className="text-slate-500 font-medium">Total</span>
              <span className="font-mono font-bold text-slate-900">{resource.price} USDC</span>
            </div>

            <button
              onClick={handlePurchase}
              disabled={purchasing}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
            >
              {purchasing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
              {purchasing ? "Paying…" : "Pay and execute"}
            </button>

            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              {STEPS.map((protocolStep, index) => {
                const done = step > index + 1 || (step === 4 && index === 3);
                const active = step === index + 1;
                return (
                  <div key={protocolStep.label} className="flex items-start gap-2">
                    {done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                    ) : active ? (
                      <Loader2 className="w-3.5 h-3.5 text-indigo-600 animate-spin mt-0.5 shrink-0" />
                    ) : (
                      <span className="w-3.5 h-3.5 rounded-full border border-slate-300 mt-0.5 shrink-0" />
                    )}
                    <div>
                      <p className="text-[11px] font-semibold text-slate-800">{protocolStep.label}</p>
                      <p className="text-[10px] text-slate-500 leading-snug">{protocolStep.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-[10px] text-slate-500 space-y-1">
              <p className="flex items-center gap-1 font-semibold text-slate-700">
                <ShieldCheck className="w-3 h-3" /> Paid to
              </p>
              <p className="font-mono break-all">{resource.payTo || "not configured"}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
