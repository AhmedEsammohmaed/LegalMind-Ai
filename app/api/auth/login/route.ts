import { readBoundedRequestBody } from "@/lib/request-body";
import { allowAuthAttempt, createSession, hasSameOrigin, normalizeEmail, sessionCookie, verifyAccount } from "@/lib/account-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return Response.json({ error: "Request origin is not allowed." }, { status: 403 });
  const parsed = await readBoundedRequestBody(request, 8 * 1024);
  if (!parsed.ok) return Response.json({ error: "Request is too large or unreadable." }, { status: 400 });
  let data: Record<string, unknown>;
  try { data = JSON.parse(new TextDecoder().decode(parsed.bytes)) as Record<string, unknown>; } catch { return Response.json({ error: "Send valid JSON." }, { status: 400 }); }
  const email = normalizeEmail(data.email);
  const password = typeof data.password === "string" ? data.password : "";
  if (!email || password.length < 1 || password.length > 128) return Response.json({ error: "Enter your email and password." }, { status: 400 });
  if (!allowAuthAttempt(`login:${email}`)) return Response.json({ error: "Too many sign-in attempts. Wait 15 minutes and try again." }, { status: 429 });

  try {
    const user = await verifyAccount(email, password);
    if (!user) return Response.json({ error: "Email or password is incorrect." }, { status: 401 });
    const rememberMe = data.rememberMe === true;
    const session = await createSession(user.id, rememberMe);
    return Response.json({ user: { id: user.id, email: user.email } }, { headers: { "Cache-Control": "no-store", "Set-Cookie": sessionCookie(session.token, rememberMe ? session.maxAge : undefined) } });
  } catch {
    return Response.json({ error: "Could not sign in. Check the account database is configured and reachable." }, { status: 500 });
  }
}
