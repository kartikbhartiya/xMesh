import "server-only";

import { GroqService } from "@/lib/groq";
import { screenPrompt } from "@/lib/security/prompt-guard";
import type { CatalogEntry } from "./catalog";

/**
 * Result of executing a paid resource.
 */
export interface ResourceResult {
  resource: string;
  result: unknown;
  /** True when a live LLM produced the result, false for the offline fallback. */
  llmBacked: boolean;
  computedAt: string;
  /** Set when the input tripped the injection guard but was still processed. */
  inputWarning?: string;
}

/** Raised when a resource cannot produce a usable result, so nothing settles. */
export class ResourceExecutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ResourceExecutionError";
  }
}

/**
 * Extracts a JSON object from a model response, tolerating code fences and
 * surrounding prose.
 *
 * @param raw - The model's text response.
 * @returns The parsed object.
 * @throws {ResourceExecutionError} If no JSON object can be recovered.
 */
function parseJson<T>(raw: string): T {
  const cleaned = raw.replace(/```(?:json)?/gi, "").trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // Fall back to the outermost brace pair.
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      } catch {
        /* fall through */
      }
    }
    throw new ResourceExecutionError("The model did not return valid JSON.");
  }
}

/**
 * Runs a structured-output completion.
 *
 * @param system - System instruction describing the exact JSON contract.
 * @param user - The user payload.
 * @returns The parsed JSON result.
 */
async function completeJson<T>(system: string, user: string): Promise<T> {
  const raw = await GroqService.completeRaw(
    `${system}\n\nReply with a single valid JSON object and nothing else. No markdown fences, no commentary.`,
    user,
  );
  return parseJson<T>(raw);
}

// ---------------------------------------------------------------------------
// Regex generation — the pattern is executed against the caller's samples, so
// the response reports what the regex actually does, not what the model claims.
// ---------------------------------------------------------------------------

/** Patterns with nested quantifiers are the classic catastrophic-backtracking shape. */
const REDOS_SHAPE = /(\([^)]*[+*][^)]*\)|\[[^\]]*\][^)]*)[+*]{1}(\?)?[+*]/;

interface RegexTestResult {
  sample: string;
  matches: boolean;
  error?: string;
}

/**
 * Executes a generated pattern against sample strings under safety limits.
 *
 * Node offers no regex execution timeout, so this refuses patterns that are
 * long or that contain nested quantifiers rather than risking a hang.
 *
 * @param pattern - The regular expression source.
 * @param flags - Regex flags.
 * @param samples - Strings to test.
 * @returns Per-sample results, or a refusal reason.
 */
function testPattern(
  pattern: string,
  flags: string,
  samples: string[],
): { testResults: RegexTestResult[]; executed: boolean; refusedReason?: string } {
  if (pattern.length > 400) {
    return { testResults: [], executed: false, refusedReason: "Pattern too long to execute safely." };
  }
  if (REDOS_SHAPE.test(pattern)) {
    return {
      testResults: [],
      executed: false,
      refusedReason:
        "Pattern contains nested quantifiers and was not executed — it risks catastrophic backtracking.",
    };
  }

  const safeFlags = flags.replace(/[^gimsuy]/g, "");

  let regex: RegExp;
  try {
    regex = new RegExp(pattern, safeFlags.replace("g", ""));
  } catch (error) {
    return {
      testResults: [],
      executed: false,
      refusedReason: `Pattern is not valid: ${error instanceof Error ? error.message : String(error)}`,
    };
  }

  const testResults = samples.slice(0, 25).map((sample): RegexTestResult => {
    const bounded = sample.slice(0, 500);
    try {
      return { sample: bounded, matches: regex.test(bounded) };
    } catch (error) {
      return {
        sample: bounded,
        matches: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  });

  return { testResults, executed: true };
}

// ---------------------------------------------------------------------------

/** The free-text fields screened for prompt injection, per resource. */
const GUARDED_FIELDS: Record<string, string[]> = {
  "code-review": ["code", "context"],
  "contract-risk": ["contract"],
  "resume-match": ["resume", "jobDescription"],
  "meeting-actions": ["notes"],
  "regex-gen": ["description"],
  "bug-triage": ["report"],
  "pitch-deck": ["readme"],
};

/**
 * Screens a request body for prompt injection before it reaches the model.
 *
 * The `prompt-guard` product is exempt: screening hostile text *is* its job.
 *
 * @param entry - The resource being executed.
 * @param body - The validated request body.
 * @returns A warning string when input was flagged, otherwise null.
 * @throws {ResourceExecutionError} When input is blocked outright.
 */
function guardInput(entry: CatalogEntry, body: Record<string, unknown>): string | null {
  const fields = GUARDED_FIELDS[entry.slug];
  if (!fields) return null;

  for (const field of fields) {
    const value = body[field];
    if (typeof value !== "string") continue;

    const verdict = screenPrompt(value);
    if (verdict.verdict === "block") {
      throw new ResourceExecutionError(
        `Input field '${field}' was blocked by the prompt guardrail (risk ${verdict.riskScore}/100: ${verdict.categories.join(", ")}). Submit the text without embedded instructions.`,
      );
    }
    if (verdict.verdict === "flag") {
      return `Field '${field}' matched injection signatures (${verdict.categories.join(", ")}) and was processed as untrusted data.`;
    }
  }
  return null;
}

/**
 * Executes the paid work behind a catalogue entry.
 *
 * This runs only after the x402 payment has been verified, and its success is
 * what allows settlement to proceed — a throw here means the caller is not
 * charged.
 *
 * @param entry - The catalogue entry being purchased.
 * @param body - The request body, already validated against the entry schema.
 * @returns The computed result.
 */
export async function runResource(
  entry: CatalogEntry,
  body: Record<string, unknown>,
): Promise<ResourceResult> {
  const llmBacked = GroqService.isConfigured();
  const inputWarning = guardInput(entry, body);

  const base = {
    resource: entry.slug,
    llmBacked,
    computedAt: new Date().toISOString(),
    ...(inputWarning ? { inputWarning } : {}),
  };

  // prompt-guard is fully deterministic, so it works with or without a model.
  if (entry.slug === "prompt-guard") {
    const input = String(body.input ?? "");
    const strict = body.strict === true;
    return { ...base, llmBacked: false, result: screenPrompt(input, strict) };
  }

  if (!llmBacked) {
    throw new ResourceExecutionError(
      "This resource requires GROQ_API_KEY to be configured on the server. No payment was taken.",
    );
  }

  switch (entry.slug) {
    case "code-review": {
      const result = await completeJson(
        `You are a senior engineer performing a code review. Identify real defects: security vulnerabilities, injection risks, unhandled errors, race conditions, resource leaks, and incorrect logic. Ignore pure style.
Schema: {"findings":[{"severity":"critical|high|medium|low","category":string,"line":number|null,"issue":string,"fix":string}],"summary":string,"riskScore":number}
riskScore is 0-100. Return an empty findings array if the code is sound.`,
        `Language: ${body.language ?? "unknown"}\n${body.context ? `Context: ${body.context}\n` : ""}\nCode:\n${body.code}`,
      );
      return { ...base, result };
    }

    case "contract-risk": {
      const result = await completeJson(
        `You are a contract analyst. Identify clauses that carry risk for the stated perspective: liability, indemnity, auto-renewal, termination, IP assignment, non-compete, payment terms, governing law.
Schema: {"risks":[{"clause":string,"severity":"critical|high|medium|low","why":string,"redline":string}],"overallRisk":"critical|high|medium|low","summary":string}
"clause" quotes the relevant contract text. "redline" is concrete suggested replacement wording. This is analysis, not legal advice.`,
        `Perspective: ${body.perspective ?? "buyer"}\n\nContract:\n${body.contract}`,
      );
      return { ...base, result };
    }

    case "resume-match": {
      const result = await completeJson(
        `You score a resume against a job description. Be evidence-based: every matched requirement must cite text from the resume.
Schema: {"score":number,"verdict":"strong|moderate|weak","matched":[{"requirement":string,"evidence":string}],"gaps":[{"requirement":string,"severity":"blocking|significant|minor"}],"interviewQuestions":[string]}
score is 0-100. Do not infer skills that are not stated.`,
        `Job description:\n${body.jobDescription}\n\nResume:\n${body.resume}`,
      );
      return { ...base, result };
    }

    case "meeting-actions": {
      const result = await completeJson(
        `You convert meeting notes into tracked work. Separate committed actions from decisions and from unresolved questions. Only assign an owner if the notes name one; otherwise use null.
Schema: {"actionItems":[{"task":string,"owner":string|null,"due":string|null,"priority":"high|medium|low"}],"decisions":[string],"openQuestions":[string]}
"due" is an ISO date or a relative phrase exactly as stated in the notes.`,
        `${Array.isArray(body.attendees) && body.attendees.length ? `Attendees: ${(body.attendees as string[]).join(", ")}\n\n` : ""}Notes:\n${body.notes}`,
      );
      return { ...base, result };
    }

    case "regex-gen": {
      const samples = Array.isArray(body.samples) ? (body.samples as string[]) : [];
      const generated = await completeJson<{
        pattern: string;
        flags?: string;
        explanation?: string[];
      }>(
        `You write regular expressions. Return the pattern source only — no delimiters, no leading or trailing slash.
Schema: {"pattern":string,"flags":string,"explanation":[string]}
"explanation" breaks the pattern into its components, one string per component. Prefer a simple, readable pattern over a clever one. Never use nested quantifiers.`,
        `Flavor: ${body.flavor ?? "javascript"}\nDescription: ${body.description}${samples.length ? `\nSamples: ${JSON.stringify(samples)}` : ""}`,
      );

      const { testResults, executed, refusedReason } = testPattern(
        generated.pattern ?? "",
        generated.flags ?? "",
        samples,
      );

      return {
        ...base,
        result: {
          pattern: generated.pattern,
          flags: generated.flags ?? "",
          explanation: generated.explanation ?? [],
          // Verified server-side rather than taken on the model's word.
          testResults,
          verified: executed,
          ...(refusedReason ? { verificationSkipped: refusedReason } : {}),
        },
      };
    }

    case "bug-triage": {
      const result = await completeJson(
        `You triage bug reports into clean tickets. Extract only what the report states; use null where information is missing rather than inventing it.
Schema: {"title":string,"severity":"critical|high|medium|low","component":string|null,"steps":[string],"expected":string|null,"actual":string|null,"duplicateHints":[string]}
"title" is a concise imperative summary. "duplicateHints" are search terms for finding existing reports.`,
        `${body.product ? `Product: ${body.product}\n\n` : ""}Report:\n${body.report}`,
      );
      return { ...base, result };
    }

    case "pitch-deck": {
      const result = await completeJson(
        `You turn a project README into a pitch deck outline. Ground every claim in the README; do not invent traction, funding or customers.
Schema: {"deckTitle":string,"oneLiner":string,"slides":[{"title":string,"bullets":[string],"speakerNotes":string}]}
Produce 7-9 slides covering problem, solution, how it works, differentiation, market, and the ask. Bullets are short fragments, not sentences.`,
        `Audience: ${body.audience ?? "investor"}\n\nREADME:\n${body.readme}`,
      );
      return { ...base, result };
    }

    default:
      throw new ResourceExecutionError(`No implementation for resource '${entry.slug}'.`);
  }
}
