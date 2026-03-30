/**
 * responseParser.ts
 *
 * Normalises the raw API payload into a UI-safe shape.
 *
 * KEY BUGS FIXED:
 *   1. Backend returns `answer` as pre-built HTML — must be passed through
 *      unchanged.  formatAnswerText() wrapped it in extra <p> tags, destroying
 *      the structure.
 *   2. Backend KPI objects use `name` not `title`.  All KPI card titles were
 *      rendering as undefined.
 *   3. Backend KPIs have no `variant` field.  Added heuristic assignment so
 *      the health score calculation is meaningful rather than a flat ~70.
 *
 * Backend contract (expected):
 *   {
 *     answer:       string                    ← already valid HTML
 *     kpis:         { name, value, unit, insight }[]
 *     charts:       ChartData[]
 *     ai_insights?: { key_insight?, top_risk?, recommended_action? }
 *   }
 */

import type { AIInsights } from "@/components/AIInsightsPanel";
import { marked } from "marked";


// ── Public types ──────────────────────────────────────────────────────────────

export interface KPI {
  title:    string;
  value:    string | number;
  unit?:    string;
  insight?: string;
  trend?:   number;
  variant?: "primary" | "success" | "warning" | "info";
}

export interface Chart {
  type: string;
  [key: string]: unknown;
}

export interface ParsedResponse {
  answerText:  string;      // HTML-safe string, ready for dangerouslySetInnerHTML
  kpis:        KPI[];
  charts:      Chart[];
  ai_insights: AIInsights | null;
}

export interface ApiResponse {
  answer:       string | Record<string, unknown>;
  kpis?:        any[];       // may use `name` instead of `title`
  charts?:      Chart[];
  ai_insights?: AIInsights;
}

// ── HTML detection ────────────────────────────────────────────────────────────
// If the answer string contains HTML tags, treat it as HTML verbatim.
const HTML_TAG_RE = /<[a-z][\s\S]*>/i;
function isHtml(s: string): boolean {
  return HTML_TAG_RE.test(s);
}

// ── Answer extraction ─────────────────────────────────────────────────────────
function unescapeHtml(text: string): string {
  if (!text) return "";
  const map: Record<string, string> = {
    "&amp;": "&",
    "&lt;": "<",
    "&gt;": ">",
    "&quot;": '"',
    "&#39;": "'",
    "&#x2F;": "/"
  };
  return text.replace(/&(amp|lt|gt|quot|#39|#x2F);/gi, (m) => map[m.toLowerCase()] || map[m] || m);
}

function extractAnswerText(raw: ApiResponse["answer"]): string {
  // If it's already a plain string, return it
  if (typeof raw === "string") {
    let cleanedRaw = unescapeHtml(raw.trim());
    
    // Strip markdown code block wrapper (```html ... ```, ```json ... ```)
    const codeBlockMatch = cleanedRaw.match(/^```(?:json|html|md)?\s*\n?([\s\S]*?)\n?```$/i);
    if (codeBlockMatch) {
      cleanedRaw = codeBlockMatch[1].trim();
    }
    
    // Try to parse if it looks like JSON (double-encoded)
    if (cleanedRaw.startsWith("{") || cleanedRaw.startsWith("[")) {
      try {
        const parsed = JSON.parse(cleanedRaw);
        // If parsed result has an 'answer' field, use that
        if (parsed.answer && typeof parsed.answer === "string") {
          return parsed.answer;
        }
        // Otherwise return the whole parsed object as is (not stringified)
        return cleanedRaw;
      } catch {
        return cleanedRaw;  // couldn't parse, return as-is
      }
    }
    return cleanedRaw;  // plain string, return as-is
  }

  // If it's an object, try to extract the answer field
  if (raw && typeof raw === "object") {
    const ans = (raw as any).answer;
    if (typeof ans === "string") {
      let cleanedAns = unescapeHtml(ans.trim());
      const blockMatch = cleanedAns.match(/^```(?:json|html|md)?\s*\n?([\s\S]*?)\n?```$/i);
      if (blockMatch) {
        cleanedAns = blockMatch[1].trim();
      }
      return cleanedAns;  // Return the decoded answer string directly
    }
  }

  return "";
}

// ── KPI normalisation ─────────────────────────────────────────────────────────
// Backend uses `name`; frontend KPICard expects `title`.
// Also assigns a heuristic `variant` so the health score is meaningful.

const REVENUE_KEYWORDS = /revenue|income|sales|earned|won|profit|margin/i;
const RISK_KEYWORDS    = /lost|churn|overdue|failed|risk|deficit|pending|unresolved/i;

function normaliseKpi(raw: any, index: number, total: number): KPI {
  const title   = (raw.title ?? raw.name ?? `Metric ${index + 1}`).toString();
  const value   = raw.value ?? 0;
  const unit    = raw.unit ?? raw.currency ?? undefined;
  const insight = raw.insight ?? raw.description ?? undefined;
  const trend   = typeof raw.trend === "number" ? raw.trend : undefined;

  // Heuristic variant: if already set, trust it; else infer from keyword match
  let variant: KPI["variant"] = raw.variant ?? undefined;
  if (!variant) {
    if (REVENUE_KEYWORDS.test(title) && !RISK_KEYWORDS.test(title)) {
      variant = index === 0 ? "success" : "primary";
    } else if (RISK_KEYWORDS.test(title)) {
      variant = "warning";
    } else {
      variant = "primary";
    }
  }

  return { title, value, unit, insight, trend, variant };
}

// ── AI insights derivation (fallback if backend omits field) ──────────────────
const RISK_RE   = /\b(risk|concern|challenge|limitation|issue|however|caution|low|below|failed|lost)\b/i;
const ACTION_RE = /\b(recommend|suggest|should|consider|improve|increase|focus|prioritize|action)\b/i;

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function deriveFallbackInsights(html: string, kpis: KPI[]): AIInsights {
  const text = stripHtml(html);
  const sentences = text.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.length > 20);

  const key_insight = sentences[0];
  const top_risk =
    sentences.find(s => RISK_RE.test(s)) ??
    kpis.find(k => k.variant === "warning")?.insight;
  const recommended_action =
    sentences.find(s => ACTION_RE.test(s)) ??
    (kpis[0] ? `Continue analysing ${kpis[0].title} as the primary indicator.` : undefined);

  return { key_insight, top_risk, recommended_action };
}

// ── Public API ────────────────────────────────────────────────────────────────

export function parseApiResponse(data: ApiResponse): ParsedResponse {
  // 1. Extract raw answer text (may already be HTML)
  const rawAnswer = extractAnswerText(data.answer).trim();

  // 2. If already HTML, use verbatim.  Otherwise parse markdown into HTML.
  const answerText = isHtml(rawAnswer)
    ? rawAnswer
    : formatAnswerText(rawAnswer);

  // 3. Normalise KPIs (name → title, add variant)
  const rawKpis = Array.isArray(data.kpis) ? data.kpis : [];
  const kpis: KPI[] = rawKpis.map((k, i) => normaliseKpi(k, i, rawKpis.length));

  // 4. Charts pass-through
  const charts: Chart[] = Array.isArray(data.charts) ? data.charts : [];

  // 5. AI insights: prefer backend field; fall back to derivation
  let ai_insights: AIInsights | null = null;
  if (data.ai_insights && typeof data.ai_insights === "object") {
    ai_insights = data.ai_insights;
  } else if (answerText.length > 0 || kpis.length > 0) {
    const derived = deriveFallbackInsights(answerText, kpis);
    if (derived.key_insight || derived.top_risk || derived.recommended_action) {
      ai_insights = derived;
    }
  }

  return { answerText, kpis, charts, ai_insights };
}

/**
 * Formats PLAIN TEXT (not HTML) into HTML using marked.
 * Called only when the answer is not already HTML.
 */
export function formatAnswerText(text: string): string {
  if (!text) return "";
  // Synchronously parse the markdown into HTML string
  const html = marked.parse(text) as string;
  // If the parsed HTML is just plain text wrapped in <p>, it will still show nicely
  return html;
}
