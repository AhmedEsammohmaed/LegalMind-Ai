import { readBoundedRequestBody } from "@/lib/request-body";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BODY_BYTES = 256 * 1024;
const MAX_QUESTION_CHARACTERS = 4_000;
const MAX_HISTORY_MESSAGES = 24;
const MAX_HISTORY_MESSAGE_CHARACTERS = 4_000;

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store, max-age=0" } });
}

function extractAnswer(result: unknown): string {
  if (!result || typeof result !== "object") return "";
  const choices = (result as { choices?: unknown }).choices;
  const firstChoice = Array.isArray(choices) ? choices[0] : undefined;
  const message = firstChoice && typeof firstChoice === "object" ? (firstChoice as { message?: unknown }).message : undefined;
  const content = message && typeof message === "object" ? (message as { content?: unknown }).content : undefined;
  if (typeof content === "string") return content.trim();
  // Some OpenAI-compatible models return content as an array of text parts.
  if (Array.isArray(content)) {
    return content.flatMap((part) => {
      if (!part || typeof part !== "object") return [];
      const item = part as { type?: unknown; text?: unknown };
      return (item.type === "text" || item.type === undefined) && typeof item.text === "string" ? [item.text] : [];
    }).join("\n").trim();
  }
  return "";
}

export async function POST(request: Request) {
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

  const apiKey = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) return jsonResponse({ error: { code: "AI_NOT_CONFIGURED", message: "Add an OpenRouter API key in the server environment to enable AI chat." } }, 503);

  const history = Array.isArray(data.history)
    ? data.history.slice(-MAX_HISTORY_MESSAGES).flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const entry = item as Record<string, unknown>;
      if ((entry.role !== "user" && entry.role !== "assistant") || typeof entry.content !== "string") return [];
      return [{ role: entry.role, content: entry.content.slice(0, MAX_HISTORY_MESSAGE_CHARACTERS) }];
    })
    : [];

  const instructions = [
    "You are LegalMind, a helpful general-purpose AI assistant. Answer clearly and adapt to the user's language.",
    "For legal questions, provide general information only. Do not claim to be a lawyer, give definitive legal advice, or state that a law is currently in force unless verified. Encourage qualified local counsel for decisions with legal consequences.",
    "Do not invent facts or sources. State uncertainty plainly and ask a short follow-up when needed.",
  ].join(" ");

  let providerResponse: Response;
  try {
    providerResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
        "X-Title": "LegalMind AI",
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || process.env.OPENAI_MODEL || "openrouter/free",
        max_tokens: 1200,
        messages: [
          { role: "system", content: instructions },
          ...history,
          { role: "user", content: data.question },
        ],
      }),
      signal: AbortSignal.timeout(55_000),
    });
  } catch {
    return jsonResponse({ error: { code: "AI_UNAVAILABLE", message: "The AI service could not be reached. Try again shortly." } }, 502);
  }
  if (!providerResponse.ok) {
    const status = providerResponse.status;
    if (status === 401 || status === 403) return jsonResponse({ error: { code: "AI_AUTH_FAILED", message: "The OpenRouter key was rejected. Check that OPENROUTER_API_KEY contains your real key." } }, 502);
    if (status === 429) return jsonResponse({ error: { code: "AI_RATE_LIMITED", message: "OpenRouter is rate-limiting this free model. Wait a little, then try again." } }, 502);
    if (status === 402) return jsonResponse({ error: { code: "AI_PROVIDER_CREDITS", message: "OpenRouter could not fulfill this request with the current account or model." } }, 502);
    if (status === 400 || status === 404) return jsonResponse({ error: { code: "AI_MODEL_UNAVAILABLE", message: "The selected OpenRouter model is invalid or temporarily unavailable. Set OPENROUTER_MODEL=openrouter/free and try again." } }, 502);
    return jsonResponse({ error: { code: "AI_REQUEST_FAILED", message: "OpenRouter could not answer this request. Try again shortly." } }, 502);
  }

  let result: unknown;
  try {
    result = await providerResponse.json();
  } catch {
    return jsonResponse({ error: { code: "AI_INVALID_RESPONSE", message: "The AI service returned an unreadable response." } }, 502);
  }
  if (!result || typeof result !== "object") return jsonResponse({ error: { code: "AI_INVALID_RESPONSE", message: "The AI provider returned an unexpected response. Your question is still available to retry." } }, 502);
  const answer = extractAnswer(result);
  if (!answer) return jsonResponse({ error: { code: "AI_EMPTY_RESPONSE", message: "The AI service returned no answer. Try again." } }, 502);

  return jsonResponse({ answer });
}
