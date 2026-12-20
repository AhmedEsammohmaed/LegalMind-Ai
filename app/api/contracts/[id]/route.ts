import { getSessionUser, hasSameOrigin, readSessionToken } from "@/lib/account-auth";
import { readBoundedRequestBody } from "@/lib/request-body";
import { deleteUserContract, getUserContract, SavedContractStatus, updateUserContract } from "@/lib/user-data";

export const runtime = "nodejs";
const MAX_BODY_BYTES = 512 * 1024;

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store, max-age=0" } });
}

function isValidStatus(value: unknown): value is SavedContractStatus {
  return value === "draft" || value === "needs-review" || value === "reviewed";
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(readSessionToken(request));
  if (!user) return json({ error: "Sign in to view this contract." }, 401);
  const { id } = await context.params;
  if (!id || id.length > 80) return json({ error: "Invalid contract id." }, 400);
  try {
    const contract = await getUserContract(user.id, id);
    if (!contract) return json({ error: "Contract not found." }, 404);
    return json({ contract });
  } catch (error) {
    console.error("[contracts:get] Failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not load this contract right now." }, 500);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasSameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  const user = await getSessionUser(readSessionToken(request));
  if (!user) return json({ error: "Sign in to update this contract." }, 401);
  const { id } = await context.params;
  if (!id || id.length > 80) return json({ error: "Invalid contract id." }, 400);

  const bounded = await readBoundedRequestBody(request, MAX_BODY_BYTES);
  if (!bounded.ok) return json({ error: bounded.reason === "too-large" ? "Update payload is too large." : "Could not read request body." }, bounded.reason === "too-large" ? 413 : 400);

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bounded.bytes));
  } catch {
    return json({ error: "Send a valid JSON payload." }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "Invalid update payload." }, 400);
  const data = body as Record<string, unknown>;

  try {
    const contract = await updateUserContract(user.id, id, {
      title: typeof data.title === "string" && data.title.trim() ? data.title.trim().slice(0, 160) : undefined,
      contractType: typeof data.contractType === "string" && data.contractType.trim() ? data.contractType.trim().slice(0, 80) : undefined,
      jurisdiction: typeof data.jurisdiction === "string" && data.jurisdiction.trim() ? data.jurisdiction.trim().slice(0, 80) : undefined,
      language: data.language === "ar" || data.language === "en" ? data.language : undefined,
      status: isValidStatus(data.status) ? data.status : undefined,
      formData: data.formData && typeof data.formData === "object" && !Array.isArray(data.formData) ? data.formData as Record<string, unknown> : undefined,
      generatedText: typeof data.generatedText === "string" ? data.generatedText.slice(0, 180_000) : undefined,
      missingItems: Array.isArray(data.missingItems) ? data.missingItems.filter((item): item is string => typeof item === "string").slice(0, 60).map((item) => item.slice(0, 240)) : undefined,
      sourceCitations: Array.isArray(data.sourceCitations) ? data.sourceCitations.slice(0, 50) : undefined,
    });
    if (!contract) return json({ error: "Contract not found." }, 404);
    return json({ contract });
  } catch (error) {
    console.error("[contracts:update] Failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not update this contract right now." }, 500);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasSameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  const user = await getSessionUser(readSessionToken(request));
  if (!user) return json({ error: "Sign in to delete this contract." }, 401);
  const { id } = await context.params;
  if (!id || id.length > 80) return json({ error: "Invalid contract id." }, 400);
  try {
    const deleted = await deleteUserContract(user.id, id);
    if (!deleted) return json({ error: "Contract not found." }, 404);
    return json({ ok: true });
  } catch (error) {
    console.error("[contracts:delete] Failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not delete this contract right now." }, 500);
  }
}
