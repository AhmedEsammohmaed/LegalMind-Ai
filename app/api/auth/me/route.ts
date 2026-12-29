import { deleteAccount, expiredSessionCookie, getSessionUser, hasSameOrigin, readSessionToken } from "@/lib/account-auth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return Response.json({ user: await getSessionUser(readSessionToken(request)) }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request) {
  if (!hasSameOrigin(request)) return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
  const user = await getSessionUser(readSessionToken(request));
  if (!user) return Response.json({ error: "Sign in to delete your account." }, { status: 401 });
  try {
    const deleted = await deleteAccount(user.id);
    if (!deleted) return Response.json({ error: "The account could not be found." }, { status: 404 });
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store", "Set-Cookie": expiredSessionCookie() } });
  } catch {
    return Response.json({ error: "The account and its stored data could not be deleted. Try again or contact the administrator." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
