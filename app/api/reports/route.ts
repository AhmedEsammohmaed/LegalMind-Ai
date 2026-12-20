import { getSessionUser, hasSameOrigin, readSessionToken } from "@/lib/account-auth";
import { readBoundedRequestBody } from "@/lib/request-body";
import { createUserReport, isCloudDatabaseConfigured, listUserReports, ReportType } from "@/lib/user-data";

export const runtime = "nodejs";
const MAX_BODY_BYTES = 512 * 1024;

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store, max-age=0" } });
}

function isValidReportType(value: unknown): value is ReportType {
  return value === "review" || value === "draft" || value === "negotiation";
}

export async function GET(request: Request) {
  const user = await getSessionUser(readSessionToken(request));
  if (!user) return json({ error: "Sign in to view your downloaded reports." }, 401);
  try {
    const reports = await listUserReports(user.id);
    return json({ reports, storageMode: isCloudDatabaseConfigured() ? "postgres" : "sqlite" });
  } catch (error) {
    console.error("[reports:list] Failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not load reports right now." }, 500);
  }
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  const user = await getSessionUser(readSessionToken(request));
  if (!user) return json({ error: "Sign in to save downloaded reports." }, 401);

  const bounded = await readBoundedRequestBody(request, MAX_BODY_BYTES);
  if (!bounded.ok) return json({ error: bounded.reason === "too-large" ? "Report payload is too large." : "Could not read request body." }, bounded.reason === "too-large" ? 413 : 400);

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bounded.bytes));
  } catch {
    return json({ error: "Send a valid JSON payload." }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "Invalid report payload." }, 400);
  const data = body as Record<string, unknown>;

  const reportType: ReportType = isValidReportType(data.reportType) ? data.reportType : "review";
  const fileName = typeof data.fileName === "string" ? data.fileName.trim().slice(0, 180) : "";
  const jurisdiction = typeof data.jurisdiction === "string" ? data.jurisdiction.trim().slice(0, 80) : "Egypt";
  const language = data.language === "ar" ? "ar" : "en";
  const summary = typeof data.summary === "string" ? data.summary.trim().slice(0, 600) : "";
  const contractId = typeof data.contractId === "string" && data.contractId.trim() ? data.contractId.trim().slice(0, 80) : null;
  const payload = data.payload && typeof data.payload === "object" && !Array.isArray(data.payload)
    ? data.payload as Record<string, unknown>
    : {};

  if (!fileName) return json({ error: "File name is required." }, 400);

  try {
    const report = await createUserReport({
      userId: user.id,
      contractId,
      reportType,
      fileName,
      jurisdiction,
      language,
      summary,
      payload,
    });
    return json({ report }, 201);
  } catch (error) {
    console.error("[reports:create] Failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not save report history right now." }, 500);
  }
}
