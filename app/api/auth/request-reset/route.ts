import { hasSameOrigin, isValidEmail, normalizeEmail } from "@/lib/account-auth";
import { createPasswordResetToken, sendResetEmailIfConfigured } from "@/lib/auth-recovery";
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
  const rl = await checkRateLimit(`reset-req:${ip}`, 5, 15 * 60);
  if (!rl.allowed) return json({ error: "Too many reset requests. Please try again later." }, 429);

  const bounded = await readBoundedRequestBody(request, MAX_BODY_BYTES);
  if (!bounded.ok) return json({ error: "Invalid request body." }, 400);

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bounded.bytes));
  } catch {
    return json({ error: "Send a valid JSON payload." }, 400);
  }
  const email = normalizeEmail((body as Record<string, unknown> | null)?.email);
  if (!isValidEmail(email)) return json({ error: "Enter a valid email address." }, 400);

  try {
    const created = await createPasswordResetToken(email);
    const appUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
    let emailSent = false;
    if (created) {
      const resetUrl = `${appUrl}/?resetToken=${encodeURIComponent(created.token)}`;
      emailSent = await sendResetEmailIfConfigured(email, resetUrl);
    }
    return json({
      ok: true,
      emailDeliveryConfigured: Boolean(process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim()),
      message: emailSent
        ? "If an account exists for that email, a reset link has been sent."
        : "Reset request received. Configure RESEND_API_KEY and EMAIL_FROM to deliver reset emails.",
    });
  } catch (error) {
    console.error("[auth:request-reset] Failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not process password reset right now." }, 500);
  }
}
