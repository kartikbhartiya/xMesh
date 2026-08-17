"use client";

import React, { useState, useRef, useEffect } from "react";
import { 
  Bot, 
  Send, 
  Sparkles, 
  User, 
  RefreshCw, 
  Copy, 
  Check, 
  Square, 
  RotateCcw,
  Zap
} from "lucide-react";
import { LatexMarkdown } from "@/components/LatexMarkdown";

interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
}

export default function AssistantPage() {
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "msg_init",
      role: "assistant",
      text: "Hello! I am your x402 AI Assistant powered by **Groq Llama-3.3-70B**. Ask me anything about micropayments, settlement latency equations like $$\\text{Speed} = \\frac{\\text{Block Finality}}{\\text{Network Latency}}$$, cryptographic receipts, or API discovery."
    }
  ]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  // Monotonic counter for message ids. A ref keeps id generation out of render,
  // which Date.now() would not.
  const messageSeqRef = useRef(0);

  const sampleQueries = [
    "What is x402?",
    "Explain settlement formula",
    "Compare Base vs Algorand",
    "How do receipts work?",
    "Which API should I use?"
  ];

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isGenerating]);

  const handleSend = async (textToSend?: string) => {
    const q = textToSend || query;
    if (!q.trim() || isGenerating) return;

    const seq = (messageSeqRef.current += 1);
    const userMsg: Message = { id: `user_${seq}`, role: "user", text: q };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    if (!textToSend) setQuery("");

    setIsGenerating(true);
    const assistantMsgId = `asst_${seq}`;

    // Create abort controller for stop generation feature
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages.map(m => ({ role: m.role, content: m.text }))
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error("Failed to stream response from Groq AI API");
      }

      // Prepare streaming placeholder
      setMessages(prev => [...prev, { id: assistantMsgId, role: "assistant", text: "" }]);

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const dataStr = line.replace("data: ", "").trim();
              if (dataStr === "[DONE]") break;

              try {
                const parsed = JSON.parse(dataStr);
                const content = parsed.choices?.[0]?.delta?.content || "";
                if (!content) continue;

                // Appending inside the updater avoids a mutable accumulator
                // captured across the stream.
                setMessages(prev =>
                  prev.map(msg =>
                    msg.id === assistantMsgId ? { ...msg, text: msg.text + content } : msg
                  )
                );
              } catch {
                // Ignore SSE framing json parse errors
              }
            }
          }
        }
      }
    } catch (err) {
      if (!(err instanceof Error) || err.name !== "AbortError") {
        setMessages(prev => [
          ...prev,
          { id: assistantMsgId, role: "assistant", text: "Sorry, I encountered an error streaming responses from Groq AI." }
        ]);
      }
    } finally {
      setIsGenerating(false);
      abortControllerRef.current = null;
    }
  };

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsGenerating(false);
    }
  };

  const handleRetry = () => {
    const lastUserMsg = [...messages].reverse().find(m => m.role === "user");
    if (lastUserMsg) {
      handleSend(lastUserMsg.text);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            AI Commerce Assistant <Sparkles className="w-5 h-5 text-indigo-600" />
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Powered by Groq High-Speed Inference Engine (`llama-3.3-70b-versatile`) with LaTeX Math Formatting & RAG Context.
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-mono font-bold border border-emerald-200">
          <Zap className="w-3.5 h-3.5 fill-current text-emerald-600" />
          <span>GROQ 300+ TOKENS/SEC</span>
        </div>
      </div>

      {/* Suggested Quick Queries */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-400 font-medium">Suggested prompts:</span>
        {sampleQueries.map((sq, i) => (
          <button
            key={i}
            onClick={() => handleSend(sq)}
            disabled={isGenerating}
            className="px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 hover:text-indigo-600 hover:bg-indigo-50 text-xs font-semibold shadow-2xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            &quot;{sq}&quot;
          </button>
        ))}
      </div>

      {/* Main Chat Box */}
      <div className="saas-card p-6 space-y-6 min-h-[480px] flex flex-col justify-between">
        <div className="space-y-5 overflow-y-auto max-h-[520px] pr-2">
          {messages.map((m) => (
            <div key={m.id} className={`flex gap-3.5 text-xs ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              {m.role === "assistant" && (
                <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0 shadow-2xs">
                  <Bot className="w-4.5 h-4.5" />
                </div>
              )}

              <div className={`group relative p-4 rounded-2xl max-w-2xl space-y-2 leading-relaxed ${
                m.role === "user"
                  ? "bg-indigo-600 text-white font-medium shadow-sm"
                  : "bg-slate-50 border border-slate-200 text-slate-800"
              }`}>
                {m.role === "user" ? (
                  <div className="whitespace-pre-wrap">{m.text}</div>
                ) : (
                  <LatexMarkdown content={m.text} />
                )}

                {/* Copy button for assistant message */}
                {m.role === "assistant" && m.text && (
                  <button
                    onClick={() => handleCopy(m.id, m.text)}
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-white/80 border border-slate-200 text-slate-500 hover:text-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Copy response"
                  >
                    {copiedId === m.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>

              {m.role === "user" && (
                <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {/* Typing Indicator */}
          {isGenerating && (
            <div className="flex gap-3 text-xs justify-start items-center">
              <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0">
                <Bot className="w-4.5 h-4.5" />
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-500 flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                <span className="font-medium text-slate-600">Groq LLM streaming LaTeX tokens...</span>
              </div>
            </div>
          )}

          <div ref={chatBottomRef} />
        </div>

        {/* Input Bar & Controls */}
        <div className="space-y-3 pt-4 border-t border-slate-100">
          <form 
            onSubmit={(e) => { e.preventDefault(); handleSend(); }} 
            className="flex gap-3"
          >
            <input
              type="text"
              placeholder="Ask Groq AI about x402, settlement latency formulas..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={isGenerating}
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
            />

            {isGenerating ? (
              <button
                type="button"
                onClick={handleStop}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!query.trim()}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-sm transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <span>Send</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            )}
          </form>

          {/* Bottom Action bar */}
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
            <span>Groq Llama-3.3-70B + KaTeX Math Formatting</span>
            {messages.length > 1 && !isGenerating && (
              <button
                onClick={handleRetry}
                className="flex items-center gap-1 text-slate-600 hover:text-indigo-600 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Regenerate last response</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
