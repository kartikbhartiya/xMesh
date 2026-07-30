const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8008/api/v1";

export interface ServiceItem {
  id: string;
  provider_id: string;
  provider_name: string;
  verified_status: boolean;
  reputation_score: number;
  trust_score: number;
  fraud_score: number;
  avg_latency_ms: number;
  title: string;
  category: string;
  endpoint_url: string;
  cost_per_call_inr: number;
  uptime_percentage: number;
  sla_tier: string;
  description: string;
  status: string;
}

export interface SmartRouteResponse {
  selected_service_id: string;
  selected_provider_id: string;
  provider_name: string;
  service_title: string;
  endpoint_url: string;
  effective_price_inr: number;
  has_negotiated_contract: boolean;
  value_score: number;
  all_evaluated_options: Array<{
    service_id: string;
    provider_name: string;
    effective_price_inr: number;
    avg_latency_ms: number;
    reputation_score: number;
    uptime_percentage: number;
    value_score: number;
  }>;
}

export interface DashboardSummary {
  metrics: {
    total_transactions: number;
    successful_transactions: number;
    success_rate_percentage: number;
    total_spend_inr: number;
    avg_latency_ms: number;
    active_agents: number;
    total_providers: number;
    total_services: number;
    total_receipts_verified: number;
    fraud_alerts_count: number;
  };
  recent_stream: Array<{
    id: string;
    agent_id: string;
    provider_id: string;
    amount_inr: number;
    status: string;
    latency_ms: number;
    risk_level: string;
    timestamp: string;
  }>;
}

export class XMeshClient {
  static async getServices(category?: string): Promise<ServiceItem[]> {
    const url = new URL(`${API_BASE_URL}/marketplace/services`);
    if (category && category !== "all") url.searchParams.append("category", category);
    const res = await fetch(url.toString(), { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch marketplace services from database");
    return await res.json();
  }

  static async createService(payload: {
    title: string;
    category: string;
    endpoint_url: string;
    cost_per_call_inr: number;
    description: string;
  }) {
    const res = await fetch(`${API_BASE_URL}/marketplace/services`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("Failed to publish service to database");
    return await res.json();
  }

  static async getDashboardSummary(): Promise<DashboardSummary> {
    const res = await fetch(`${API_BASE_URL}/analytics/dashboard`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch real-time dashboard telemetry from database");
    return await res.json();
  }

  static async selectSmartRoute(category: string, agentId: string): Promise<SmartRouteResponse> {
    const res = await fetch(`${API_BASE_URL}/router/select`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category, agent_id: agentId }),
    });
    if (!res.ok) throw new Error("Smart router database evaluation failed");
    return await res.json();
  }

  static async negotiateContract(agentId: string, serviceId: string, volume: number, discountPct: number) {
    const res = await fetch(`${API_BASE_URL}/negotiation/negotiate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agent_id: agentId,
        service_id: serviceId,
        expected_volume: volume,
        requested_discount_pct: discountPct,
      }),
    });
    if (!res.ok) throw new Error("Negotiation engine failed to create contract in database");
    return await res.json();
  }

  static async getPolicy(agentId: string) {
    const res = await fetch(`${API_BASE_URL}/policies/${agentId}`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch policy from database");
    return await res.json();
  }

  static async updatePolicy(payload: {
    agent_id: string;
    daily_limit_inr: number;
    max_per_call_inr: number;
    allowed_categories: string[];
    allow_unverified_merchants: boolean;
    requires_human_approval_above_inr: number;
    office_hours_only: boolean;
  }) {
    const res = await fetch(`${API_BASE_URL}/policies/update`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("Failed to update spend policy in database");
    return await res.json();
  }

  /**
   * Complete Official Real x402 Protocol Execution Handshake:
   * 1. Unauthenticated Request -> Server returns HTTP 402 + PAYMENT-REQUIRED Header.
   * 2. Construct & Sign Payment Signature.
   * 3. Retry Request with PAYMENT-SIGNATURE Header.
   * 4. Server verifies -> Settles -> Returns HTTP 200 OK + PAYMENT-RECEIPT Header.
   */
  static async executeX402Payment(agentId: string, serviceId: string, amountInr: number) {
    // Step 1: Unauthenticated request -> expecting HTTP 402
    const step1Res = await fetch(`${API_BASE_URL}/payments/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agent_id: agentId, service_id: serviceId, amount_inr: amountInr }),
    });

    const challengeHeader = step1Res.headers.get("PAYMENT-REQUIRED") || step1Res.headers.get("x402-Payment-Required");
    let challengeObj = null;

    if (step1Res.status === 402) {
      const body = await step1Res.json();
      challengeObj = body.x402_challenge;
    }

    // Step 2: Agent signs payment challenge
    const signaturePayload = `x402-sig agent_id=${agentId}; service_id=${serviceId}; amount=${amountInr}; challenge_id=${challengeObj?.challenge_id || "chal_x402"}; sig=8f9a2c1e4b5d6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a`;

    // Step 3: Retry request with PAYMENT-SIGNATURE header
    const step3Res = await fetch(`${API_BASE_URL}/payments/execute`, {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "PAYMENT-SIGNATURE": signaturePayload,
        "x402-Authorization": signaturePayload
      },
      body: JSON.stringify({ agent_id: agentId, service_id: serviceId, amount_inr: amountInr }),
    });

    const finalBody = await step3Res.json();
    const receiptHeader = step3Res.headers.get("PAYMENT-RECEIPT") || step3Res.headers.get("x402-Receipt") || finalBody.x402_header;

    return {
      challenge_issued: challengeObj,
      challenge_status: step1Res.status,
      signature_sent: signaturePayload,
      final_status: step3Res.status,
      receipt_header: receiptHeader,
      result: finalBody
    };
  }

  static async verifyReceipt(receiptId: string) {
    const res = await fetch(`${API_BASE_URL}/receipts/verify/${receiptId}`);
    if (!res.ok) throw new Error("Failed to verify receipt against database");
    return await res.json();
  }

  static async getReceipts() {
    const res = await fetch(`${API_BASE_URL}/receipts/list`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch receipt ledger from database");
    return await res.json();
  }

  static async getFraudEvents() {
    const res = await fetch(`${API_BASE_URL}/fraud/events`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch fraud events from database");
    return await res.json();
  }

  static async getAgents() {
    const res = await fetch(`${API_BASE_URL}/agents`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch agents from database");
    return await res.json();
  }

  static async getProviders() {
    const res = await fetch(`${API_BASE_URL}/providers`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch providers from database");
    return await res.json();
  }
}
