import { readBoundedRequestBody } from "@/lib/request-body";
import { callOpenRouterWithFallback } from "@/lib/openrouter";
import { checkRateLimit, clientIpFromRequest } from "@/lib/rate-limit";
import { retrieveLegalPassages, unknownCitationLabels } from "@/lib/rag-retrieval";
import type { Jurisdiction } from "@/lib/legal-sources";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BODY_BYTES = 256 * 1024;
const MAX_QUESTION_CHARACTERS = 4_000;
const MAX_HISTORY_MESSAGES = 24;
const MAX_HISTORY_MESSAGE_CHARACTERS = 4_000;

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
    ? `\n\nRetrieved legal context. Cite sources using their labels and distinguish summaries from official excerpts. Check territorial caveats.\n${kbMatches.map((m) => `[${m.label}] ${m.citation} (${m.kind}, checked ${m.checkedOn}): ${m.text}\n${m.caveat}`).join("\n\n")}`
    : "";

  const instructions = [
    "You are LegalMind, a helpful general-purpose AI assistant. Answer clearly and adapt to the user's language.",
    "For legal questions, provide general information only. Do not claim to be a lawyer, give definitive legal advice, or state that a law is currently in force unless verified. Encourage qualified local counsel for decisions with legal consequences.",
    "Do not invent facts or sources. Cite retrieved legal context using its supplied labels. State uncertainty plainly and ask a short follow-up when needed.",
    "Do not name statutory articles or make claims about legislation from memory. If no relevant legal context is available, say that the source could not be checked.",
  ].join(" ") + kbBlock;

  const result = await callOpenRouterWithFallback({
    maxTokens: 1200,
    timeoutMs: 55_000,
    messages: [
      { role: "system", content: instructions },
      ...history,
      { role: "user", content: data.question },
    ],
  });

  if (!result.ok) {
    return jsonResponse({ error: { code: result.code, message: result.message, retryable: result.retryable } }, result.status);
  }

  if (unknownCitationLabels(result.answer, kbMatches.map((s) => s.label)).length) {
    return jsonResponse({ error: { code: "UNRECOGNIZED_CITATION", message: "The answer cited a source outside the retrieved passages. Please retry.", retryable: true } }, 502);
  }
  return jsonResponse({ answer: result.answer, modelUsed: result.modelUsed, legalSources: kbMatches.filter((source) => result.answer.includes(`[${source.label}]`)) });
}
