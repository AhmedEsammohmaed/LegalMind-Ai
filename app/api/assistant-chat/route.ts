import { readBoundedRequestBody } from "@/lib/request-body";
import { callOpenRouterWithFallback } from "@/lib/openrouter";
import { checkRateLimit, clientIpFromRequest } from "@/lib/rate-limit";
import { retrieveLegalPassages, unknownCitationLabels } from "@/lib/rag-retrieval";
import type { Jurisdiction } from "@/lib/legal-sources";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BODY_BYTES = 256 * 1024;
const MAX_QUESTION_CHARACTERS = 4_000;
const MAX_HISTORY_MESSAGES = 10;
const MAX_HISTORY_MESSAGE_CHARACTERS = 2_000;

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store, max-age=0" } });
}

export async function POST(request: Request) {
  const ip = clientIpFromRequest(request);
  const limit = await checkRateLimit(`assistant-chat:${ip}`, 30, 60);
  if (!limit.allowed) {
    return jsonResponse({ error: { code: "RATE_LIMITED", message: "Too many messages sent too quickly. Wait a minute and retry." } }, 429);
  }

  const boundedBody = await readBoundedRequestBody(request, MAX_BODY_BYTES);
  if (!boundedBody.ok) {
    return jsonResponse({ error: { code: "REQUEST_INVALID", message: boundedBody.reason === "too-large" ? "This chat message is too large." : "The request could not be read." } }, boundedBody.reason === "too-large" ? 413 : 400);
  }

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(boundedBody.bytes));
  } catch {
    return jsonResponse({ error: { code: "INVALID_JSON", message: "Send a valid chat request." } }, 400);
  }
  if (!body || typeof body !== "object") return jsonResponse({ error: { code: "INVALID_REQUEST", message: "Provide a message to continue." } }, 400);

  const data = body as Record<string, unknown>;
  if (data.consentToProvider !== true) return jsonResponse({ error: { code: "CONSENT_REQUIRED", message: "Confirm that your message may be sent to the AI provider." } }, 400);
  if (typeof data.question !== "string" || !data.question.trim() || data.question.length > MAX_QUESTION_CHARACTERS) {
    return jsonResponse({ error: { code: "INVALID_QUESTION", message: "Enter a message up to 4,000 characters." } }, 400);
  }

  const history = Array.isArray(data.history)
    ? data.history.slice(-MAX_HISTORY_MESSAGES).flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const entry = item as Record<string, unknown>;
      if ((entry.role !== "user" && entry.role !== "assistant") || typeof entry.content !== "string") return [];
      return [{ role: entry.role as "user" | "assistant", content: entry.content.slice(0, MAX_HISTORY_MESSAGE_CHARACTERS) }];
    })
    : [];

  const jurisdiction: Jurisdiction =
    data.jurisdiction === "United Arab Emirates" || data.jurisdiction === "Egypt" || data.jurisdiction === "I’m not sure"
      ? data.jurisdiction
      : "I’m not sure";
  const kbMatches = retrieveLegalPassages(data.question, jurisdiction, 4)
    .map((source, index) => ({ ...source, label: `L${index + 1}` }));
  const kbBlock = kbMatches.length
    ? `\n\nRetrieved legal context for ${jurisdiction}. Use only passages that directly support the answer. Cite every legal or jurisdiction-specific claim with the exact supplied label (for example [L1]). If the passages do not support a claim, say so. Distinguish official excerpts from curated summaries and include material territorial caveats.\n${kbMatches.map((m) => `[${m.label}] ${m.citation} (${m.kind}; checked ${m.checkedOn}): ${m.text}\nCaveat: ${m.caveat}`).join("\n\n")}`
    : "";

  const instructions = [
    `You are LegalMind, a concise bilingual assistant. Reply in ${data.language === "ar" ? "Arabic" : "English unless the user clearly writes in Arabic"}. Start with the direct answer, then give a short explanation and practical next step when useful.`,
    "For legal questions, provide general information only. Never claim to be a lawyer, give definitive legal advice, or say a law is currently in force unless the retrieved source supports that statement. Encourage qualified local counsel for consequential decisions.",
    "Do not invent facts, citations, or URLs. Use only retrieved passages for specific legal claims; cite them inline with their exact labels. If retrieval is empty or weak, be transparent and ask the user to choose a jurisdiction or provide an authoritative source. Keep answers focused and avoid repeating the question.",
    "When the question is not legal, answer normally and do not add irrelevant legal disclaimers.",
  ].join(" ") + kbBlock;

  const result = await callOpenRouterWithFallback({
    maxTokens: 850,
    timeoutMs: 40_000,
    messages: [
      { role: "system", content: instructions },
      ...history.slice(-MAX_HISTORY_MESSAGES),
      { role: "user", content: data.question },
    ],
  });

  if (!result.ok) {
    return jsonResponse({ error: { code: result.code, message: result.message, retryable: result.retryable } }, result.status);
  }

  if (unknownCitationLabels(result.answer, kbMatches.map((s) => s.label)).length) {
    return jsonResponse({ error: { code: "UNRECOGNIZED_CITATION", message: "The answer cited a source outside the retrieved passages. Please retry.", retryable: true } }, 502);
  }
  const citedLabels = [...new Set([...result.answer.matchAll(/\[(L\d+)\]/gu)].map((match) => match[1]))];
  return jsonResponse({
    answer: result.answer,
    modelUsed: result.modelUsed,
    legalSources: kbMatches,
    citationAudit: {
      labelsResolveToRetrievedPassages: true,
      citedLabels,
      claimSupportIndependentlyVerified: false,
    },
  });
}
