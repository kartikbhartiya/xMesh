import { NextRequest, NextResponse } from "next/server";
import { GroqService } from "@/lib/groq";

export async function POST(request: NextRequest) {
  try {
    const { query } = await request.json();
    if (!query) {
      return NextResponse.json({ error: "Missing search query" }, { status: 400 });
    }

    if (!GroqService.isConfigured()) {
      return NextResponse.json({ category: "all", maxPrice: null, searchTerm: query });
    }

    const prompt = `Parse this natural language marketplace search query into JSON:
Query: "${query}"

Return strictly valid JSON with this shape (no code block wrappers):
{
  "category": "OCR" | "LLM" | "Scraping" | "Translation" | "all",
  "maxPrice": number | null,
  "searchTerm": string
}`;

    const jsonStr = await GroqService.generateJson([{ role: "user", content: prompt }]);
    let parsed: Record<string, unknown> = {};
    try {
      const cleanJson = jsonStr.replace(/```json/g, "").replace(/```/g, "").trim();
      parsed = JSON.parse(cleanJson);
    } catch {
      parsed = { category: "all", maxPrice: null, searchTerm: query };
    }

    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ category: "all", maxPrice: null, searchTerm: "" });
  }
}
