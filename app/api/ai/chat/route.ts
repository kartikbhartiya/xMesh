import { NextRequest, NextResponse } from "next/server";
import { GroqService, GroqChatMessage } from "@/lib/groq";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const messages: GroqChatMessage[] = body.messages || [];

    if (!messages.length && body.query) {
      messages.push({ role: "user", content: body.query });
    }

    if (!GroqService.isConfigured()) {
      return NextResponse.json(
        {
          error: "GROQ_API_KEY_MISSING",
          message: "Groq AI features are disabled. Please set GROQ_API_KEY in your .env file."
        },
        { status: 503 }
      );
    }

    const groqRes = await GroqService.streamChat(messages);

    // Return streaming SSE text stream
    return new Response(groqRes.body, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
  } catch (error) {
    console.error("AI Chat API Error:", error);
    return NextResponse.json(
      { error: "AI Processing Error", details: (error instanceof Error ? error.message : undefined) || "Internal server error" },
      { status: 500 }
    );
  }
}
