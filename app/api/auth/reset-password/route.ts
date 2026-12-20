import { hasSameOrigin } from "@/lib/account-auth";
import { consumePasswordResetToken } from "@/lib/auth-recovery";
import { checkRateLimit, clientIpFromRequest } from "@/lib/rate-limit";
import { readBoundedRequestBody } from "@/lib/request-body";

export const runtime = "nodejs";
const MAX_BODY_BYTES = 16 * 1024;

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store, max-age=0" } });
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  const ip = clientIpFromRequest(request);
  const rl = await checkRateLimit(`reset-confirm:${ip}`, 8, 15 * 60);
  if (!rl.allowed) return json({ error: "Too many attempts. Please try again later." }, 429);

  const bounded = await readBoundedRequestBody(request, MAX_BODY_BYTES);
  if (!bounded.ok) return json({ error: "Invalid request body." }, 400);

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bounded.bytes));
  } catch {
    return json({ error: "Send a valid JSON payload." }, 400);
  }
  const data = (body ?? {}) as Record<string, unknown>;
  const token = typeof data.token === "string" ? data.token.trim() : "";
  const newPassword = typeof data.newPassword === "string" ? data.newPassword : "";
  if (newPassword.length < 12 || newPassword.length > 128) {
    return json({ error: "Use a new password between 12 and 128 characters." }, 400);
  }

  try {
    const ok = await consumePasswordResetToken(token, newPassword);
    if (!ok) return json({ error: "This reset link is invalid or expired." }, 400);
    return json({ ok: true, message: "Password updated. Sign in with your new password." });
  } catch (error) {
    console.error("[auth:reset-password] Failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not update password right now." }, 500);
  }
}
