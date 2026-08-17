import "server-only";

import { GroqService } from "@/lib/groq";
import { CATALOG, type CatalogEntry, getEntry } from "@/lib/x402/catalog";

/**
 * Tool selection for the autonomous buyer agent.
 *
 * The planner is deliberately constrained: it may only choose a slug that
 * already exists in the catalogue, and it returns the request body it wants to
 * send. That body is then validated against the resource's own schema before
 * any money moves, so a hallucinated plan fails closed rather than paying for
 * a malformed call.
 */

export interface AgentPlan {
  slug: string;
  entry: CatalogEntry;
  reasoning: string;
  input: Record<string, unknown>;
  /** Alternatives the planner considered, for the trace. */
  alternatives: Array<{ slug: string; whyNot: string }>;
}

export class PlanningError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlanningError";
  }
}

/** A compact catalogue description the planner can reason over. */
function toolManifest(): string {
  return CATALOG.map((entry) =>
    [
      `slug: ${entry.slug}`,
      `  purpose: ${entry.tagline}`,
      `  price: ${entry.priceUsdc} USDC`,
      `  input: ${JSON.stringify(entry.inputExample)}`,
    ].join("\n"),
  ).join("\n\n");
}

/**
 * Chooses the cheapest tool whose tags or title overlap the task wording.
 *
 * Used when no LLM is configured, so the agent demo still runs end to end.
 *
 * @param task - The user's task description.
 * @returns A plan, or null when nothing matches.
 */
function heuristicPlan(task: string, content: string): AgentPlan | null {
  /** Splits text into lowercase words worth matching on. */
  const words = (value: string) =>
    value
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 2);

  const taskWords = new Set(words(task));

  const scored = CATALOG.map((entry) => {
    // Slug and title carry the intent; tags and tagline broaden recall.
    const strong = new Set([...words(entry.slug), ...words(entry.title)]);
    const weak = new Set([...words(entry.tags.join(" ")), ...words(entry.tagline)]);

    let score = 0;
    for (const word of taskWords) {
      if (strong.has(word)) score += 2;
      else if (weak.has(word)) score += 1;
    }
    return { entry, score };
  }).sort((a, b) => b.score - a.score || a.entry.priceUsdc - b.entry.priceUsdc);

  const best = scored[0];
  if (!best || best.score === 0) return null;

  return {
    slug: best.entry.slug,
    entry: best.entry,
    reasoning: `Word overlap with "${best.entry.title}" (no GROQ_API_KEY configured, so routing used lexical matching rather than a model).`,
    input: { [best.entry.primaryField]: content || task },
    alternatives: scored
      .slice(1, 3)
      .map(({ entry }) => ({ slug: entry.slug, whyNot: "Lower keyword overlap." })),
  };
}

/**
 * Selects the tool to buy for a given task and builds its request body.
 *
 * @param task - Natural-language description of what the user wants.
 * @param content - The material to operate on (code, contract, notes…).
 * @returns The chosen plan.
 * @throws {PlanningError} If no suitable tool could be selected.
 */
export async function planPurchase(task: string, content: string): Promise<AgentPlan> {
  if (!GroqService.isConfigured()) {
    const fallback = heuristicPlan(task, content);
    if (!fallback) {
      throw new PlanningError(
        "No tool matched this task, and no GROQ_API_KEY is configured for semantic routing.",
      );
    }
    return fallback;
  }

  const raw = await GroqService.completeRaw(
    `You are a routing agent for a paid API marketplace. Choose exactly ONE tool for the user's task and construct its request body from the material they supplied.

Available tools:
${toolManifest()}

Rules:
- "slug" MUST be one of the slugs listed above, copied exactly.
- "input" MUST match that tool's input shape, using the user's material — never the example text.
- Prefer the cheapest tool that fully does the job.
- If nothing fits, set slug to "none" and explain in reasoning.

Reply with a single JSON object and nothing else:
{"slug":string,"reasoning":string,"input":object,"alternatives":[{"slug":string,"whyNot":string}]}`,
    `Task: ${task}\n\nMaterial:\n${content || "(none supplied — infer from the task)"}`,
  );

  let parsed: {
    slug?: string;
    reasoning?: string;
    input?: Record<string, unknown>;
    alternatives?: Array<{ slug: string; whyNot: string }>;
  };

  try {
    const cleaned = raw.replace(/```(?:json)?/gi, "").trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    parsed = JSON.parse(start !== -1 && end > start ? cleaned.slice(start, end + 1) : cleaned);
  } catch {
    throw new PlanningError("The planner did not return a valid plan.");
  }

  if (!parsed.slug || parsed.slug === "none") {
    throw new PlanningError(parsed.reasoning || "No tool in the catalogue fits this task.");
  }

  const entry = getEntry(parsed.slug);
  if (!entry) {
    throw new PlanningError(`The planner chose '${parsed.slug}', which is not in the catalogue.`);
  }

  return {
    slug: entry.slug,
    entry,
    reasoning: parsed.reasoning ?? "No reasoning supplied.",
    input: parsed.input ?? {},
    alternatives: (parsed.alternatives ?? []).filter((alternative) => getEntry(alternative.slug)),
  };
}
