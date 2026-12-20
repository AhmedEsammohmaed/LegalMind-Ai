import { getSessionUser, hasSameOrigin, readSessionToken } from "@/lib/account-auth";
import { deleteUserReport } from "@/lib/user-data";

export const runtime = "nodejs";

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store, max-age=0" } });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasSameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  const user = await getSessionUser(readSessionToken(request));
  if (!user) return json({ error: "Sign in to delete reports." }, 401);
  const { id } = await context.params;
  if (!id || id.length > 80) return json({ error: "Invalid report id." }, 400);
  try {
    const deleted = await deleteUserReport(user.id, id);
    if (!deleted) return json({ error: "Report not found." }, 404);
    return json({ ok: true });
  } catch (error) {
    console.error("[reports:delete] Failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not delete report right now." }, 500);
  }
}
