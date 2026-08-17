import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { clientKey, consume } from "@/lib/security/rate-limit";
import { evaluate } from "@/lib/security/spend-policy";
import { CATALOG, describeEntry, getEntry } from "@/lib/x402/catalog";
import { EXPLORER_BASE, MERCHANT_ADDRESS, NETWORK, USDC_ASA_ID } from "@/lib/x402/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Model Context Protocol endpoint.
 *
 * This exposes the x402 catalogue as MCP tools, so any MCP-capable agent —
 * Claude Desktop, an SDK agent, a custom runtime — can discover these services
 * and buy them per call. The payment happens server-side through the same
 * policy-gated path the dashboard uses; the agent never handles a key.
 */

const PROTOCOL_VERSION = "2024-11-05";

const RpcSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number(), z.null()]).optional(),
  method: z.string(),
  params: z.record(z.string(), z.unknown()).optional(),
});

type RpcId = string | number | null | undefined;

/**
 * Builds a JSON-RPC success envelope.
 *
 * @param id - The request id.
 * @param result - The result payload.
 * @returns The response body.
 */
function ok(id: RpcId, result: unknown) {
  return { jsonrpc: "2.0" as const, id: id ?? null, result };
}

/**
 * Builds a JSON-RPC error envelope.
 *
 * @param id - The request id.
 * @param code - JSON-RPC error code.
 * @param message - Human-readable message.
 * @param data - Optional structured detail.
 * @returns The response body.
 */
function fail(id: RpcId, code: number, message: string, data?: unknown) {
  return { jsonrpc: "2.0" as const, id: id ?? null, error: { code, message, data } };
}

/** The catalogue rendered as MCP tool definitions. */
function toolDefinitions() {
  return CATALOG.map((entry) => {
    const described = describeEntry(entry);
    return {
      name: entry.slug,
      description: `${entry.tagline} Costs ${entry.price} USDC per call, settled on Algorand TestNet via x402. Returns ${entry.returns}`,
      inputSchema: described.inputSchema,
      // Non-standard hint block: lets a price-aware agent budget before calling.
      _meta: {
        priceUsdc: entry.priceUsdc,
        asset: "USDC",
        assetId: USDC_ASA_ID,
        network: NETWORK,
        payTo: MERCHANT_ADDRESS,
        category: entry.category,
      },
    };
  });
}

/**
 * Executes an MCP tool call by buying the resource over x402.
 *
 * @param origin - Origin to reach the purchase route on.
 * @param name - Tool name (resource slug).
 * @param args - Tool arguments.
 * @returns An MCP tool result.
 */
async function callTool(origin: string, name: string, args: Record<string, unknown>) {
  const entry = getEntry(name);
  if (!entry) {
    return {
      isError: true,
      content: [{ type: "text", text: `Unknown tool '${name}'.` }],
    };
  }

  const parsed = entry.inputSchema.safeParse(args);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return {
      isError: true,
      content: [{ type: "text", text: `Invalid arguments — ${detail}. No payment was attempted.` }],
    };
  }

  const decision = evaluate(entry.slug);
  if (!decision.allowed) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: `Blocked by spend policy: ${decision.reason} No payment was attempted. Remaining budget ${decision.remainingBudgetUsdc} USDC.`,
        },
      ],
    };
  }

  const response = await fetch(`${origin}/api/x402/purchase`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug: entry.slug, input: parsed.data }),
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok || !payload.txId) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: `Payment failed: ${payload.error ?? `HTTP ${response.status}`}${payload.details ? ` — ${payload.details}` : ""}`,
        },
      ],
    };
  }

  return {
    isError: false,
    content: [
      {
        type: "text",
        text: JSON.stringify(payload.result?.result ?? payload.result, null, 2),
      },
      {
        type: "text",
        text: `Paid ${entry.priceUsdc} USDC on Algorand TestNet. Transaction ${payload.txId} — ${EXPLORER_BASE}/transaction/${payload.txId}`,
      },
    ],
    _meta: {
      txId: payload.txId,
      explorerUrl: payload.explorerUrl,
      amountUsdc: entry.priceUsdc,
      remainingBudgetUsdc: payload.budget?.remainingBudgetUsdc ?? null,
    },
  };
}

/**
 * Handles MCP JSON-RPC requests.
 *
 * @param request - The incoming JSON-RPC request.
 * @returns The JSON-RPC response.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const rate = consume(`mcp:${clientKey(request)}`, 30, 60);
  if (!rate.allowed) {
    return NextResponse.json(fail(null, -32000, "Rate limit exceeded"), {
      status: 429,
      headers: { "Retry-After": String(rate.retryAfter) },
    });
  }

  const parsed = RpcSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(fail(null, -32600, "Invalid JSON-RPC request"), { status: 400 });
  }

  const { id, method, params } = parsed.data;
  const origin = new URL(request.url).origin;

  switch (method) {
    case "initialize":
      return NextResponse.json(
        ok(id, {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: {
            name: "xmesh-x402",
            version: "1.0.0",
            description:
              "Paid AI tools metered per call with x402 micropayments on Algorand TestNet.",
          },
        }),
      );

    case "notifications/initialized":
      return new NextResponse(null, { status: 204 });

    case "ping":
      return NextResponse.json(ok(id, {}));

    case "tools/list":
      return NextResponse.json(ok(id, { tools: toolDefinitions() }));

    case "tools/call": {
      const name = typeof params?.name === "string" ? params.name : "";
      const args = (params?.arguments ?? {}) as Record<string, unknown>;

      if (!name) {
        return NextResponse.json(fail(id, -32602, "Missing tool name"), { status: 400 });
      }

      const result = await callTool(origin, name, args);
      return NextResponse.json(ok(id, result));
    }

    default:
      return NextResponse.json(fail(id, -32601, `Method '${method}' is not supported`), {
        status: 404,
      });
  }
}

/**
 * Describes the MCP endpoint for humans and for discovery tooling.
 *
 * @returns Server metadata and the available tools.
 */
export async function GET(): Promise<NextResponse> {
  return NextResponse.json({
    protocol: "Model Context Protocol",
    protocolVersion: PROTOCOL_VERSION,
    transport: "JSON-RPC 2.0 over HTTP POST",
    endpoint: "/api/mcp",
    methods: ["initialize", "tools/list", "tools/call", "ping"],
    payment: {
      protocol: "x402",
      network: "Algorand TestNet",
      asset: "USDC",
      assetId: USDC_ASA_ID,
      note: "Each tools/call settles a micropayment on chain before returning a result.",
    },
    tools: toolDefinitions(),
  });
}
