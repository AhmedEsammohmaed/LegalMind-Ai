import { getSessionUser, hasSameOrigin, readSessionToken } from "@/lib/account-auth";
import { readBoundedRequestBody } from "@/lib/request-body";
import { ChatMessageRecord, ConversationMode, createUserConversation, isCloudDatabaseConfigured, listUserConversations } from "@/lib/user-data";

export const runtime = "nodejs";
const MAX_BODY_BYTES = 512 * 1024;

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store, max-age=0" } });
}

function sanitizeMessages(raw: unknown): ChatMessageRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(-100).flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const entry = item as Record<string, unknown>;
    if ((entry.role !== "user" && entry.role !== "assistant") || typeof entry.content !== "string") return [];
    const sources = Array.isArray(entry.sources)
      ? entry.sources.slice(0, 12).flatMap((src) => {
        if (!src || typeof src !== "object") return [];
        const s = src as Record<string, unknown>;
        if (typeof s.id !== "string" || typeof s.text !== "string") return [];
        return [{
          id: s.id.slice(0, 20),
          text: s.text.slice(0, 1600),
          pageNumber: typeof s.pageNumber === "number" ? s.pageNumber : null,
          startOffset: typeof s.startOffset === "number" ? s.startOffset : 0,
          endOffset: typeof s.endOffset === "number" ? s.endOffset : 0,
        }];
      })
      : undefined;
    return [{
      id: typeof entry.id === "string" ? entry.id.slice(0, 80) : `msg-${Date.now()}-${index}`,
      role: entry.role,
      content: entry.content.slice(0, 8_000),
      ...(sources ? { sources } : {}),
      createdAt: typeof entry.createdAt === "number" ? entry.createdAt : Date.now(),
    }];
  });
}

export async function GET(request: Request) {
  const user = await getSessionUser(readSessionToken(request));
  if (!user) return json({ error: "Sign in to view your conversation history." }, 401);
  const url = new URL(request.url);
  const modeParam = url.searchParams.get("mode");
  const mode: ConversationMode | undefined = modeParam === "general" || modeParam === "contract" ? modeParam : undefined;
  try {
    const conversations = await listUserConversations(user.id, mode);
    return json({ conversations, storageMode: isCloudDatabaseConfigured() ? "postgres" : "sqlite" });
  } catch (error) {
    console.error("[conversations:list] Failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not load conversation history." }, 500);
  }
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  const user = await getSessionUser(readSessionToken(request));
  if (!user) return json({ error: "Sign in to save conversations." }, 401);

  const bounded = await readBoundedRequestBody(request, MAX_BODY_BYTES);
  if (!bounded.ok) return json({ error: bounded.reason === "too-large" ? "Conversation payload is too large." : "Could not read request body." }, bounded.reason === "too-large" ? 413 : 400);

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bounded.bytes));
  } catch {
    return json({ error: "Send a valid JSON payload." }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "Invalid conversation payload." }, 400);
  const data = body as Record<string, unknown>;

  const mode: ConversationMode = data.mode === "contract" ? "contract" : "general";
  const title = typeof data.title === "string" && data.title.trim() ? data.title.trim().slice(0, 120) : "New conversation";
  const jurisdiction = typeof data.jurisdiction === "string" ? data.jurisdiction.trim().slice(0, 80) : "Egypt";
  const language = data.language === "ar" ? "ar" : "en";
  const contractRef = typeof data.contractRef === "string" ? data.contractRef.trim().slice(0, 180) : null;
  const messages = sanitizeMessages(data.messages);

  try {
    const conversation = await createUserConversation({
      userId: user.id,
      mode,
      title,
      jurisdiction,
      language,
      contractRef,
      messages,
    });
    return json({ conversation }, 201);
  } catch (error) {
    console.error("[conversations:create] Failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not save conversation right now." }, 500);
  }
}
