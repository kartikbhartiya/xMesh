import { NextResponse } from "next/server";

const GROQ_API_KEY = process.env.GROQ_API_KEY || "";
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL_NAME = "llama-3.3-70b-versatile";

export const SYSTEM_RAG_CONTEXT = `
You are the principal AI Assistant for XMesh — The Marketplace & Commerce Hub for x402 AI Services.
XMesh is built on top of the official Algorand x402 Payment Facilitator API.

CRITICAL MATHEMATICAL & LATEX FORMATTING INSTRUCTIONS:
- Whenever expressing mathematical formulas, latency calculations, gas fee equations, throughput ratios, probabilities, or financial comparisons, ALWAYS format them using valid LaTeX delimiters.
- Use single dollar signs $ ... $ for inline math expressions (e.g. $E = mc^2$, $\\text{Latency} = 42.5\\text{ms}$, $\\text{SLA} = 99.99\\%$).
- Use double dollar signs $$ ... $$ for block/display equations (e.g. $$\\text{Settlement Speed} = \\frac{\\text{Block Finality}}{\\text{Network Latency}}$$).

CORE PLATFORM KNOWLEDGE:
1. WHAT IS X402: x402 is an open protocol that makes machine payments a native part of HTTP using standard "402 Payment Required" status codes. Autonomous AI agents pay for API endpoints per-execution without credit card forms, manual accounts, or static subscription keys.
2. PAYMENT FLOW (4 STEPS):
   - Step 1 (Challenge): Client requests resource → Server responds with HTTP 402 + PAYMENT-REQUIRED header containing pricing, nonce, and challenge_id.
   - Step 2 (Sign): Client signs the challenge payload creating a cryptographic PAYMENT-SIGNATURE.
   - Step 3 (Verify & Settle): Client retries request with PAYMENT-SIGNATURE header → Facilitator verifies signature (POST /verify) and settles micropayment on-chain (POST /settle).
   - Step 4 (Receipt): Server responds with HTTP 200 OK + PAYMENT-RECEIPT header containing immutable SHA-256 payload hash and HMAC signature.
3. SUPPORTED NETWORKS & ASSETS:
   - Algorand Mainnet (2.8s instant finality, zero gas spikes, official facilitator network, USDC/ALGO).
   - Base Mainnet (1.2s EVM L2 rollup, USDC/ETH).
   - Solana Mainnet (0.4s high throughput, USDC/SOL).
   - Ethereum Mainnet (12s L1 security, USDC/ETH).
4. FACILITATOR REST ENDPOINTS:
   - Core: POST /verify, POST /settle, GET /supported
   - Discovery Bazaar: GET /discovery/resources, GET /discovery/merchants, GET /discovery/paymentmethods, GET /discovery/facilitators
   - Receipts: GET /api/receipt/{txId}
   - Telemetry: GET /data/totals, GET /data/timeseries, GET /data/transactions, GET /data/leaderboards, GET /data/networks, GET /data/assets, GET /data/geo, GET /data/funnel, GET /data/latency
   - AI Query: POST /agent/query

Guidelines:
- Provide clear, professional markdown responses with LaTeX mathematical notation.
- Reference SHA-256 hashes, block finality, and 99.94% settlement success rates.
`;

export interface GroqChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export class GroqService {
  static isConfigured(): boolean {
    return Boolean(GROQ_API_KEY && GROQ_API_KEY.startsWith("gsk_"));
  }

  static async streamChat(messages: GroqChatMessage[]): Promise<Response> {
    if (!this.isConfigured()) {
      return new Response(
        JSON.stringify({ error: "GROQ_API_KEY missing or invalid in server environment." }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const payloadMessages = [
      { role: "system", content: SYSTEM_RAG_CONTEXT },
      ...messages
    ];

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000); // 12s timeout

    try {
      const res = await fetch(GROQ_API_URL, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: MODEL_NAME,
          messages: payloadMessages,
          temperature: 0.5,
          max_tokens: 1024,
          stream: true,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!res.ok) {
        const errorText = await res.text();
        console.error("Groq API Error Response:", errorText);
        throw new Error(`Groq API returned HTTP status ${res.status}`);
      }

      return res;
    } catch (err: any) {
      clearTimeout(timeoutId);
      console.error("Groq Stream Error:", err);
      throw err;
    }
  }

  static async generateJson(messages: GroqChatMessage[]): Promise<any> {
    if (!this.isConfigured()) {
      throw new Error("GROQ_API_KEY missing or invalid.");
    }

    const payloadMessages = [
      { role: "system", content: SYSTEM_RAG_CONTEXT },
      ...messages
    ];

    const res = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL_NAME,
        messages: payloadMessages,
        temperature: 0.3,
        max_tokens: 512,
        stream: false,
      }),
    });

    if (!res.ok) {
      throw new Error(`Groq API Error ${res.status}`);
    }

    const data = await res.json();
    return data.choices[0]?.message?.content || "";
  }
}
