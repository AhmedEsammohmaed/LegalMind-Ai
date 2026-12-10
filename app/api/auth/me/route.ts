import { getSessionUser, readSessionToken } from "@/lib/account-auth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return Response.json({ user: await getSessionUser(readSessionToken(request)) }, { headers: { "Cache-Control": "no-store" } });
}
