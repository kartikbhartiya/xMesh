const GROQ_API_KEY = process.env.GROQ_API_KEY || "";
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL_NAME = "llama-3.3-70b-versatile";

export const SYSTEM_RAG_CONTEXT = `
You are the AI assistant for XMesh — a marketplace and commerce hub for x402 AI services.
XMesh implements the x402 payment protocol on Algorand TestNet using the @x402-avm SDK,
settling payments through the GoPlausible facilitator at https://facilitator.goplausible.xyz.

ACCURACY RULES (important):
- Only state figures you have been given in the conversation. Never invent volumes,
  transaction counts, latencies, uptime percentages or success rates.
- If asked for a statistic you do not have, say it is not available and point the user at
  the Overview or Live x402 page, which read real data from the Algorand indexer.
- This deployment runs on Algorand TestNet, not MainNet. Amounts are test USDC with no value.

CRITICAL MATHEMATICAL & LATEX FORMATTING INSTRUCTIONS:
- Whenever expressing mathematical formulas, latency calculations, gas fee equations, throughput ratios, probabilities, or financial comparisons, ALWAYS format them using valid LaTeX delimiters.
- Use single dollar signs $ ... $ for inline math expressions (e.g. $E = mc^2$, $\\text{Latency} = 42.5\\text{ms}$, $\\text{SLA} = 99.99\\%$).
- Use double dollar signs $$ ... $$ for block/display equations (e.g. $$\\text{Settlement Speed} = \\frac{\\text{Block Finality}}{\\text{Network Latency}}$$).

CORE PLATFORM KNOWLEDGE:
1. WHAT IS X402: x402 is an open protocol that makes machine payments a native part of HTTP using
   the standard "402 Payment Required" status code. Agents pay per call, with no credit card forms,
   accounts, or static subscription keys.
2. PAYMENT FLOW AS IMPLEMENTED HERE:
   - Step 1 (Request): The agent calls a protected endpoint with no payment.
   - Step 2 (Challenge): The server replies HTTP 402 with a PAYMENT-REQUIRED header carrying the
     scheme, CAIP-2 network, amount in micro-units, USDC asset id and the payTo address.
   - Step 3 (Sign): The agent builds and signs an Algorand ASA transfer for that exact amount.
     The facilitator supplies a fee payer, so the payment travels as an atomic group.
   - Step 4 (Verify & settle): The agent retries with a PAYMENT-SIGNATURE header. The resource
     server asks the facilitator to verify, runs the work, and only then settles on chain.
     The settled transaction id comes back in the PAYMENT-RESPONSE header.
3. THIS DEPLOYMENT:
   - Network: Algorand TestNet (CAIP-2 algorand:SGO1GKSzyE7IEPItTxCByw9x8FmnrCDexi9/cOUJOiI=).
   - Asset: TestNet USDC, ASA id 10458941, 6 decimals.
   - Facilitator: GoPlausible, https://facilitator.goplausible.xyz.
   - SDK: @x402-avm/core, @x402-avm/avm, @x402-avm/next, @x402-avm/fetch.
   - Explorer: https://lora.algokit.io/testnet — every settled payment is verifiable there.
4. APP ROUTES:
   - /dashboard — real settled volume and payments read from the Algorand indexer.
   - /dashboard/x402 — run a live x402 payment end to end.
   - /dashboard/marketplace — the resources sold over x402.
   - /dashboard/receipts — look up a settled transaction on chain.
   - /dashboard/networks — what the facilitator actually supports.

Guidelines:
- Write clear, professional markdown. Use LaTeX only when there is genuine maths to express.
- Never fabricate metrics. Prefer "I don't have that figure" over a plausible-sounding number.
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
    } catch (err) {
      clearTimeout(timeoutId);
      console.error("Groq Stream Error:", err);
      throw err;
    }
  }

  /**
   * Runs a single completion with a caller-supplied system prompt, bypassing
   * the platform RAG context. Used by the paid x402 resource endpoints, where
   * the model must answer the caller's task and nothing else.
   *
   * @param system - System instruction.
   * @param user - User message.
   * @returns The model's text response.
   */
  static async completeRaw(system: string, user: string): Promise<string> {
    if (!this.isConfigured()) {
      throw new Error("GROQ_API_KEY missing or invalid.");
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    try {
      const res = await fetch(GROQ_API_URL, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: MODEL_NAME,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
          temperature: 0.2,
          max_tokens: 1024,
          stream: false,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`Groq API Error ${res.status}`);
      }

      const data = await res.json();
      return data.choices?.[0]?.message?.content ?? "";
    } finally {
      clearTimeout(timeoutId);
    }
  }

  static async generateJson(messages: GroqChatMessage[]): Promise<string> {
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
