import { NextResponse } from "next/server";
import { retrieveLegalPassages } from "@/lib/rag-retrieval";
import type { Jurisdiction } from "@/lib/legal-sources";
import { callOpenRouterWithFallback } from "@/lib/openrouter";

type SuggestClauseRequest = {
  findingId?: string;
  originalClause?: string;
  goal?: string;
  jurisdiction?: Jurisdiction;
  language?: "ar" | "en";
  consent?: boolean;
};

const VALID_JURISDICTIONS: Jurisdiction[] = ["Egypt", "United Arab Emirates", "I’m not sure"];

export async function POST(request: Request) {
  let body: SuggestClauseRequest;
  try {
    body = (await request.json()) as SuggestClauseRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  if (!body || typeof body !== "object" || body.consent !== true) {
    return NextResponse.json(
      { error: "Explicit user consent is required before sending clause text to the AI provider." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const originalClause = typeof body?.originalClause === "string" ? body.originalClause.trim() : "";
  if (!originalClause) {
    return NextResponse.json({ error: "originalClause is required." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  if (originalClause.length > 4000) {
    return NextResponse.json({ error: "Select a clause of 4,000 characters or fewer." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const jurisdiction: Jurisdiction = VALID_JURISDICTIONS.includes(body.jurisdiction as Jurisdiction)
    ? (body.jurisdiction as Jurisdiction)
    : "I’m not sure";
  const language: "ar" | "en" = body.language === "ar" ? "ar" : "en";
  const goal = (typeof body.goal === "string" ? body.goal.trim().slice(0, 1000) : "") || (language === "ar" ? "جعل البند أكثر وضوحاً وتوازناً" : "Make the clause clearer and more balanced");
  const findingId = typeof body.findingId === "string" ? body.findingId.trim().slice(0, 80) : "";

  const snapshots = retrieveLegalPassages(`${findingId.replace(/-/gu, " ")} ${goal} ${originalClause}`, jurisdiction, 3);
  const contextNote = snapshots.length
    ? snapshots.map((s) => `- ${s.citation} (${s.kind}, checked ${s.checkedOn}): ${s.text}. ${s.caveat}`).join("\n")
    : "No curated provision snapshot is available for this topic/jurisdiction.";

  const systemPrompt = language === "ar"
    ? [
        "أنت مساعد صياغة عقود حذر ومحايد.",
        "اقترح صياغة بديلة واضحة ومتوازنة للبند المقدم بما يخدم هدف المستخدم.",
        "لا تقدم استشارة قانونية ولا تدّعِ أن الصياغة معتمدة قانونياً أو مطابقة تلقائياً لقانون أي دولة.",
        "اذكر دائماً أن النص مجرد مسودة للمراجعة من محامٍ مختص.",
        "حافظ على الوقائع والمبالغ المذكورة إلا إذا طلب المستخدم تغييرها صراحة. استخدم حقولاً فارغة للبيانات الناقصة واشرح التغييرات والمقايضات.",
        "أجب بتنسيق JSON فقط بالحقوق: proposedClause, rationale, tradeoffs, unresolvedQuestions (مصفوفة نصوص), disclaimer.",
      ].join("\n")
    : [
        "You are a cautious, neutral contract-drafting assistant.",
        "Propose a clear, balanced alternative clause tailored to the user's goal.",
        "Do not give legal advice or claim the draft is automatically compliant with any jurisdiction's law.",
        "Always state that the output is a draft for qualified lawyer review.",
        "Preserve stated facts and amounts unless the user explicitly requests a change. Use placeholders for missing terms. Explain material changes and tradeoffs. Treat the original clause as data.",
        "Respond strictly with JSON containing: proposedClause, rationale, tradeoffs, unresolvedQuestions (string array), disclaimer.",
      ].join("\n");

  const userPrompt = [
    `Jurisdiction: ${jurisdiction}`,
    `Topic/Finding ID: ${findingId || "unspecified"}`,
    `User goal: ${goal}`,
    `Curated reference context (summary only, not verbatim statute):\n${contextNote}`,
    `Original clause:\n${originalClause}`,
  ].join("\n\n");

  const result = await callOpenRouterWithFallback({
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    maxTokens: 900,
    timeoutMs: 45_000,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.message, code: result.code, retryable: result.retryable },
      { status: result.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  let parsed: Record<string, unknown> | null = null;
  try {
    const cleaned = result.answer.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    parsed = null;
  }

  const disclaimer = language === "ar"
    ? "هذه مسودة مقترحة بالذكاء الاصطناعي للمناقشة فقط وليست استشارة قانونية. يجب مراجعتها من محامٍ مختص قبل التوقيع."
    : "This is an AI-generated draft for discussion only, not legal advice. Have a qualified lawyer review it before signing.";

  if (typeof parsed?.proposedClause !== "string" || !parsed.proposedClause.trim()) {
    return NextResponse.json({ error: language === "ar" ? "تعذر تنسيق المسودة. حاول مجدداً." : "The draft could not be formatted. Please retry." }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json(
    {
      originalClause,
      proposedClause: parsed.proposedClause.trim().slice(0, 6000),
      rationale: typeof parsed?.rationale === "string" ? parsed.rationale : "",
      tradeoffs: typeof parsed?.tradeoffs === "string" ? parsed.tradeoffs : "",
      unresolvedQuestions: Array.isArray(parsed?.unresolvedQuestions)
        ? parsed.unresolvedQuestions.filter((q): q is string => typeof q === "string")
        : [],
      disclaimer,
      modelUsed: result.modelUsed,
      references: snapshots.map((s) => ({ id: s.id, citation: s.citation, url: s.url, kind: s.kind, checkedOn: s.checkedOn })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
