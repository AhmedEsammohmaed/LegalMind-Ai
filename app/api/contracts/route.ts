import { getSessionUser, hasSameOrigin, readSessionToken } from "@/lib/account-auth";
import { readBoundedRequestBody } from "@/lib/request-body";
import { createUserContract, isCloudDatabaseConfigured, listUserContracts, SavedContractStatus } from "@/lib/user-data";

export const runtime = "nodejs";
const MAX_BODY_BYTES = 512 * 1024;

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store, max-age=0" } });
}

function isValidStatus(value: unknown): value is SavedContractStatus {
  return value === "draft" || value === "needs-review" || value === "reviewed";
}

export async function GET(request: Request) {
  const user = await getSessionUser(readSessionToken(request));
  if (!user) return json({ error: "Sign in to view your saved contracts." }, 401);
  try {
    const contracts = await listUserContracts(user.id);
    return json({ contracts, storageMode: isCloudDatabaseConfigured() ? "postgres" : "sqlite" });
  } catch (error) {
    console.error("[contracts:list] Failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not load saved contracts right now." }, 500);
  }
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  const user = await getSessionUser(readSessionToken(request));
  if (!user) return json({ error: "Sign in to save contracts to your account." }, 401);

  const bounded = await readBoundedRequestBody(request, MAX_BODY_BYTES);
  if (!bounded.ok) return json({ error: bounded.reason === "too-large" ? "Contract payload is too large." : "Could not read request body." }, bounded.reason === "too-large" ? 413 : 400);

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bounded.bytes));
  } catch {
    return json({ error: "Send a valid JSON payload." }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "Invalid contract payload." }, 400);

  const data = body as Record<string, unknown>;
  if (data.storageConsent !== true) {
    return json({ error: "Confirm storage consent before saving this contract to your account." }, 400);
  }

  const title = typeof data.title === "string" ? data.title.trim().slice(0, 160) : "";
  const contractType = typeof data.contractType === "string" ? data.contractType.trim().slice(0, 80) : "";
  const jurisdiction = typeof data.jurisdiction === "string" ? data.jurisdiction.trim().slice(0, 80) : "";
  const language = data.language === "ar" ? "ar" : "en";
  const status: SavedContractStatus = isValidStatus(data.status) ? data.status : "draft";
  const generatedText = typeof data.generatedText === "string" ? data.generatedText.slice(0, 180_000) : "";
  const formData = data.formData && typeof data.formData === "object" && !Array.isArray(data.formData)
    ? data.formData as Record<string, unknown>
    : {};
  const missingItems = Array.isArray(data.missingItems)
    ? data.missingItems.filter((item): item is string => typeof item === "string").slice(0, 60).map((item) => item.slice(0, 240))
    : [];
  const sourceCitations = Array.isArray(data.sourceCitations) ? data.sourceCitations.slice(0, 50) : [];

  if (!title || !contractType || !jurisdiction) {
    return json({ error: "Title, contract type, and jurisdiction are required." }, 400);
  }

  try {
    const contract = await createUserContract({
      userId: user.id,
      title,
      contractType,
      jurisdiction,
      language,
      status,
      formData,
      generatedText,
      missingItems,
      sourceCitations,
      storageConsent: true,
    });
    return json({ contract }, 201);
  } catch (error) {
    console.error("[contracts:create] Failed:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not save contract right now." }, 500);
  }
}
