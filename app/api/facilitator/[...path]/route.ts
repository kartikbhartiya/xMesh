import { NextRequest, NextResponse } from "next/server";

const FACILITATOR_API_URL = process.env.FACILITATOR_API_URL || "http://127.0.0.1:8008/api/v1";

async function fetchWithRetry(url: string, options: RequestInit, retries = 3, delayMs = 500): Promise<Response> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

      const res = await fetch(url, {
        ...options,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (res.ok || attempt === retries) {
        return res;
      }
    } catch (err: any) {
      if (attempt === retries) throw err;
    }
    await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
  }
  throw new Error("Failed to reach Facilitator API after maximum retries");
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  try {
    const resolvedParams = await params;
    const pathStr = resolvedParams.path.join("/");
    const searchParams = request.nextUrl.searchParams.toString();
    const targetUrl = `${FACILITATOR_API_URL}/${pathStr}${searchParams ? `?${searchParams}` : ""}`;

    const res = await fetchWithRetry(targetUrl, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      cache: "no-store",
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error: any) {
    console.error("Facilitator Proxy GET Error:", error);
    return NextResponse.json(
      { error: "Facilitator API Unavailable", details: error?.message || "Connection timeout or refused" },
      { status: 502 }
    );
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  try {
    const resolvedParams = await params;
    const pathStr = resolvedParams.path.join("/");
    const targetUrl = `${FACILITATOR_API_URL}/${pathStr}`;
    const body = await request.json().catch(() => ({}));

    const res = await fetchWithRetry(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error: any) {
    console.error("Facilitator Proxy POST Error:", error);
    return NextResponse.json(
      { error: "Facilitator API Transaction Error", details: error?.message || "Connection timeout or refused" },
      { status: 502 }
    );
  }
}
