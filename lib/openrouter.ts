export type OpenRouterMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type OpenRouterCallResult =
  | { ok: true; answer: string; modelUsed: string }
  | { ok: false; status: number; code: string; message: string; retryable: boolean };

function extractAnswer(result: unknown): string {
  if (!result || typeof result !== "object") return "";
  const choices = (result as { choices?: unknown }).choices;
  const firstChoice = Array.isArray(choices) ? choices[0] : undefined;
  const message = firstChoice && typeof firstChoice === "object" ? (firstChoice as { message?: unknown }).message : undefined;
  const content = message && typeof message === "object" ? (message as { content?: unknown }).content : undefined;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content.flatMap((part) => {
      if (!part || typeof part !== "object") return [];
      const item = part as { type?: unknown; text?: unknown };
      return (item.type === "text" || item.type === undefined) && typeof item.text === "string" ? [item.text] : [];
    }).join("\n").trim();
  }
  return "";
}

export function configuredOpenRouterModels(): string[] {
  const primary = (process.env.OPENROUTER_MODEL || process.env.OPENAI_MODEL || "openrouter/free").trim();
  const extras = (process.env.OPENROUTER_FALLBACK_MODELS || "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const defaults = ["openrouter/free"];
  return [...new Set([primary, ...extras, ...defaults])];
}

export async function callOpenRouterWithFallback(input: {
  messages: OpenRouterMessage[];
  maxTokens: number;
  timeoutMs?: number;
}): Promise<OpenRouterCallResult> {
  const apiKey = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      code: "AI_NOT_CONFIGURED",
      message: "Add OPENROUTER_API_KEY in the server environment to enable AI chat.",
      retryable: false,
    };
  }

  const models = configuredOpenRouterModels();
  let lastError: OpenRouterCallResult = {
    ok: false,
    status: 502,
    code: "AI_UNAVAILABLE",
    message: "The AI service could not be reached. Try again shortly.",
    retryable: true,
  };

  for (const model of models) {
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
          model,
          max_tokens: input.maxTokens,
          messages: input.messages,
        }),
        signal: AbortSignal.timeout(input.timeoutMs ?? 45_000),
      });
    } catch {
      lastError = {
        ok: false,
        status: 502,
        code: "AI_UNAVAILABLE",
        message: "The AI service could not be reached. Try again shortly.",
        retryable: true,
      };
      continue;
    }

    if (!providerResponse.ok) {
      const status = providerResponse.status;
      if (status === 401 || status === 403) {
        return {
          ok: false,
          status: 502,
          code: "AI_AUTH_FAILED",
          message: "The OpenRouter key was rejected. Check that OPENROUTER_API_KEY contains your real key.",
          retryable: false,
        };
      }
      if (status === 429) {
        lastError = {
          ok: false,
          status: 502,
          code: "AI_RATE_LIMITED",
          message: "OpenRouter is rate-limiting this model right now. Wait a moment, then use Retry.",
          retryable: true,
        };
        continue;
      }
      if (status === 402) {
        lastError = {
          ok: false,
          status: 502,
          code: "AI_PROVIDER_CREDITS",
          message: "OpenRouter could not fulfill this request with the current account or model.",
          retryable: false,
        };
        continue;
      }
      if (status === 400 || status === 404) {
        lastError = {
          ok: false,
          status: 502,
          code: "AI_MODEL_UNAVAILABLE",
          message: `The OpenRouter model (${model}) is invalid or temporarily unavailable.`,
          retryable: true,
        };
        continue;
      }
      lastError = {
        ok: false,
        status: 502,
        code: "AI_REQUEST_FAILED",
        message: "OpenRouter could not answer this request. Try again shortly.",
        retryable: true,
      };
      continue;
    }

    let result: unknown;
    try {
      result = await providerResponse.json();
    } catch {
      lastError = {
        ok: false,
        status: 502,
        code: "AI_INVALID_RESPONSE",
        message: "The AI service returned an unreadable response.",
        retryable: true,
      };
      continue;
    }

    const answer = extractAnswer(result);
    if (!answer) {
      lastError = {
        ok: false,
        status: 502,
        code: "AI_EMPTY_RESPONSE",
        message: "The AI service returned no answer. Use Retry to try again.",
        retryable: true,
      };
      continue;
    }

    return { ok: true, answer, modelUsed: model };
  }

  return lastError;
}
