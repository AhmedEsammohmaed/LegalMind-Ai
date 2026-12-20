import { getSessionUser, hasSameOrigin, readSessionToken } from "@/lib/account-auth";
import { readBoundedRequestBody } from "@/lib/request-body";
import { ChatMessageRecord, deleteUserConversation, getUserConversation, updateUserConversation } from "@/lib/user-data";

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

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(readSessionToken(request));
  if (!user) return json({ error: "Sign in to load this conversation." }, 401);
  const { id } = await context.params;
  if (!id || id.length > 80) return json({ error: "Invalid conversation id." }, 400);
  try {
    const conversation = await getUserConversation(user.id, id);
    if (!conversation) return json({ error: "Conversation not found." }, 404);
    return json({ conversation });
  } catch (error) {
    console.error("[conversations:get] Failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not load conversation." }, 500);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasSameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  const user = await getSessionUser(readSessionToken(request));
  if (!user) return json({ error: "Sign in to update this conversation." }, 401);
  const { id } = await context.params;
  if (!id || id.length > 80) return json({ error: "Invalid conversation id." }, 400);

  const bounded = await readBoundedRequestBody(request, MAX_BODY_BYTES);
  if (!bounded.ok) return json({ error: bounded.reason === "too-large" ? "Conversation payload is too large." : "Could not read request body." }, bounded.reason === "too-large" ? 413 : 400);

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bounded.bytes));
  } catch {
    return json({ error: "Send a valid JSON payload." }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "Invalid update payload." }, 400);
  const data = body as Record<string, unknown>;

  try {
    const conversation = await updateUserConversation(user.id, id, {
      title: typeof data.title === "string" && data.title.trim() ? data.title.trim().slice(0, 120) : undefined,
      language: data.language === "ar" || data.language === "en" ? data.language : undefined,
      messages: Array.isArray(data.messages) ? sanitizeMessages(data.messages) : undefined,
    });
    if (!conversation) return json({ error: "Conversation not found." }, 404);
    return json({ conversation });
  } catch (error) {
    console.error("[conversations:update] Failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not update conversation." }, 500);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasSameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  const user = await getSessionUser(readSessionToken(request));
  if (!user) return json({ error: "Sign in to delete this conversation." }, 401);
  const { id } = await context.params;
  if (!id || id.length > 80) return json({ error: "Invalid conversation id." }, 400);
  try {
    const deleted = await deleteUserConversation(user.id, id);
    if (!deleted) return json({ error: "Conversation not found." }, 404);
    return json({ ok: true });
  } catch (error) {
    console.error("[conversations:delete] Failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not delete conversation." }, 500);
  }
}
