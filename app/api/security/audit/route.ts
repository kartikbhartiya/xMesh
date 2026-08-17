import { NextRequest, NextResponse } from "next/server";

import { recent, verify } from "@/lib/security/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Returns the hash-chained audit log and the result of recomputing it.
 *
 * The verification result is the point: it proves the retained entries have not
 * been altered since they were written.
 *
 * @param request - Request, optionally carrying a `limit` query parameter.
 * @returns Audit entries and chain verification.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const requested = Number(request.nextUrl.searchParams.get("limit") ?? 50);
  const limit = Number.isFinite(requested) ? Math.min(Math.max(requested, 1), 200) : 50;

  return NextResponse.json({
    verification: verify(),
    entries: recent(limit),
  });
}
