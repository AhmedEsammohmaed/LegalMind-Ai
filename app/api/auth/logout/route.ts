import { expiredSessionCookie, hasSameOrigin, readSessionToken, revokeSession } from "@/lib/account-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
  await revokeSession(readSessionToken(request));
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store", "Set-Cookie": expiredSessionCookie() } });
}
