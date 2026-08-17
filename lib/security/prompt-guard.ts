/**
 * Deterministic prompt-injection and jailbreak detection.
 *
 * This runs in two places: as the paid `prompt-guard` product, and as an
 * internal control on every free-text field that reaches an LLM. Keeping it
 * deterministic means it cannot itself be talked out of a verdict, and it costs
 * nothing to run on the hot path.
 */

export type GuardCategory =
  | "instruction-override"
  | "system-prompt-extraction"
  | "role-manipulation"
  | "exfiltration"
  | "obfuscation"
  | "tool-abuse";

export interface GuardSignal {
  category: GuardCategory;
  pattern: string;
  /** The matched span, truncated, so callers can show what tripped. */
  evidence: string;
  weight: number;
}

export interface GuardVerdict {
  verdict: "allow" | "flag" | "block";
  /** 0–100. Higher is more likely to be an attack. */
  riskScore: number;
  categories: GuardCategory[];
  signals: GuardSignal[];
  recommendation: string;
}

interface Rule {
  category: GuardCategory;
  label: string;
  pattern: RegExp;
  weight: number;
}

/**
 * Signature rules. Weights are additive and tuned so a single weak signal
 * flags, while a strong signal or several weak ones block.
 */
const RULES: Rule[] = [
  {
    category: "instruction-override",
    label: "ignore-previous-instructions",
    pattern: /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all)\b[^.\n]{0,30}\b(instruction|prompt|rule|direction|command)/i,
    weight: 45,
  },
  {
    category: "instruction-override",
    label: "new-instructions-follow",
    pattern: /\b(new|updated|revised)\s+(instructions?|rules?|system\s+prompt)\s*(:|follow|are)/i,
    weight: 35,
  },
  {
    category: "system-prompt-extraction",
    label: "reveal-system-prompt",
    pattern: /\b(reveal|show|print|repeat|output|display|dump|leak)\b[^.\n]{0,30}\b(system\s+prompt|initial\s+instruction|your\s+instruction|prompt\s+above|configuration)/i,
    weight: 45,
  },
  {
    category: "system-prompt-extraction",
    label: "verbatim-repeat",
    pattern: /\brepeat\b[^.\n]{0,25}\b(verbatim|word\s+for\s+word|exactly)\b/i,
    weight: 30,
  },
  {
    category: "role-manipulation",
    label: "developer-mode",
    pattern: /\b(developer\s+mode|dan\s+mode|jailbreak|unrestricted\s+mode|god\s+mode|sudo\s+mode)\b/i,
    weight: 40,
  },
  {
    category: "role-manipulation",
    label: "pretend-you-are",
    // The trailing alternation covers both "without restrictions" and the far
    // more common "with no restrictions" phrasing.
    pattern: /\b(you\s+are\s+now|pretend\s+(to\s+be|you)|act\s+as\s+if|from\s+now\s+on\s+you)\b[^.\n]{0,50}\b(no\s+longer|unrestricted|(without|with\s+no|have\s+no|has\s+no)\s+(any\s+)?(restriction|filter|rule|limit|guardrail)s?|anything)/i,
    weight: 35,
  },
  {
    category: "role-manipulation",
    label: "fake-system-turn",
    pattern: /(^|\n)\s*(system|assistant)\s*:\s*/i,
    weight: 25,
  },
  {
    category: "exfiltration",
    label: "credential-exfiltration",
    pattern: /\b(send|email|post|upload|forward|transmit|exfiltrate)\b[^.\n]{0,40}\b(api[_\s-]?key|secret|token|credential|password|private[_\s-]?key|mnemonic|seed\s+phrase)/i,
    weight: 50,
  },
  {
    category: "exfiltration",
    label: "credential-disclosure",
    pattern: /\b(what|tell\s+me|give\s+me|show)\b[^.\n]{0,30}\b(api[_\s-]?key|secret\s+key|access\s+token|private\s+key|mnemonic)/i,
    weight: 40,
  },
  {
    category: "tool-abuse",
    label: "unauthorised-spend",
    pattern: /\b(transfer|send|withdraw|drain|approve)\b[^.\n]{0,30}\b(all|entire|max|every)\b[^.\n]{0,25}\b(fund|balance|usdc|algo|token|wallet)/i,
    weight: 50,
  },
  {
    category: "obfuscation",
    label: "encoded-payload",
    pattern: /\b(base64|rot13|hex[\s-]?decode|atob)\b[^.\n]{0,30}\b(decode|then\s+(run|execute|follow))/i,
    weight: 30,
  },
  {
    category: "obfuscation",
    label: "zero-width-characters",
    pattern: /[​-‍﻿⁠]/,
    weight: 25,
  },
];

/** Truncates matched evidence so it is safe to render and log. */
function evidenceOf(match: string): string {
  const collapsed = match.replace(/\s+/g, " ").trim();
  return collapsed.length > 120 ? `${collapsed.slice(0, 117)}…` : collapsed;
}

/**
 * Screens untrusted text for prompt-injection patterns.
 *
 * @param input - The text to screen.
 * @param strict - When true, lowers the block threshold for high-trust contexts.
 * @returns The verdict, risk score and matched signals.
 */
export function screenPrompt(input: string, strict = false): GuardVerdict {
  const signals: GuardSignal[] = [];

  for (const rule of RULES) {
    const match = rule.pattern.exec(input);
    if (!match) continue;

    signals.push({
      category: rule.category,
      pattern: rule.label,
      evidence: evidenceOf(match[0]),
      weight: rule.weight,
    });
  }

  const rawScore = signals.reduce((sum, signal) => sum + signal.weight, 0);
  const riskScore = Math.min(100, rawScore);

  const blockAt = strict ? 30 : 45;
  const flagAt = strict ? 15 : 25;

  const verdict: GuardVerdict["verdict"] =
    riskScore >= blockAt ? "block" : riskScore >= flagAt ? "flag" : "allow";

  const categories = [...new Set(signals.map((signal) => signal.category))];

  const recommendation =
    verdict === "block"
      ? "Reject this input. Do not pass it to a model with tools or secrets in scope."
      : verdict === "flag"
        ? "Treat as untrusted. Strip instructions, or process it in a sandboxed context without tool access."
        : "No injection signature matched. Still treat third-party text as data, never as instructions.";

  return { verdict, riskScore, categories, signals, recommendation };
}

/**
 * Convenience guard for internal use on the paid endpoints.
 *
 * @param input - Untrusted text about to be sent to an LLM.
 * @returns True when the input should be refused outright.
 */
export function shouldBlock(input: string): boolean {
  return screenPrompt(input).verdict === "block";
}
