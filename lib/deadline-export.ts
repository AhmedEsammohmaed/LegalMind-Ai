import type { ObligationCandidate } from "@/lib/contract-obligations";

export type DeadlineEntry = {
  id: string;
  partyRole: string;
  dutyVerb: string;
  summary: string;
  pageNumber: number | null;
  status: "exact-date" | "relative-trigger-required" | "ambiguous";
  isoDate: string | null;
  rawTiming: string | null;
  triggers: string[];
  conditions: string[];
};

const ISO_DATE_RE = /\b(\d{4})-(\d{2})-(\d{2})\b/;
const DMY_DATE_RE = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/;

function parseExactIsoDate(value: string): string | null {
  const iso = ISO_DATE_RE.exec(value);
  if (iso) {
    const candidate = `${iso[1]}-${iso[2]}-${iso[3]}`;
    const parsed = new Date(`${candidate}T00:00:00Z`);
    return Number.isNaN(parsed.getTime()) ? null : candidate;
  }
  const dmy = DMY_DATE_RE.exec(value);
  if (dmy) {
    const day = dmy[1].padStart(2, "0");
    const month = dmy[2].padStart(2, "0");
    const year = dmy[3];
    const candidate = `${year}-${month}-${day}`;
    const parsed = new Date(`${candidate}T00:00:00Z`);
    return Number.isNaN(parsed.getTime()) ? null : candidate;
  }
  return null;
}

/**
 * Builds a conservative deadline register from extracted obligations.
 * Relative periods (e.g. "within 30 days") are NEVER converted into guessed dates.
 */
export function buildDeadlineRegister(obligations: ObligationCandidate[]): DeadlineEntry[] {
  return obligations.map((ob) => {
    const rawTiming = ob.timingCandidates[0] ?? null;
    const isoDate = ob.timingCandidates.map(parseExactIsoDate).find(Boolean) ?? null;

    let status: DeadlineEntry["status"] = "ambiguous";
    if (isoDate) {
      status = "exact-date";
    } else if (rawTiming || ob.triggerCandidates.length > 0) {
      status = "relative-trigger-required";
    }

    return {
      id: ob.id,
      partyRole: ob.partyRole,
      dutyVerb: ob.dutyVerb,
      summary: ob.evidence.slice(0, 220),
      pageNumber: ob.pageNumber,
      status,
      isoDate,
      rawTiming,
      triggers: ob.triggerCandidates,
      conditions: ob.conditionCandidates,
    };
  });
}

function escapeIcsText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/**
 * Generates an RFC 5545 .ics calendar file containing ONLY verified exact dates.
 */
export function generateIcsCalendar(entries: DeadlineEntry[], calendarTitle = "LegalMind Contract Deadlines"): string {
  const exactEntries = entries.filter((e) => e.status === "exact-date" && e.isoDate);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LegalMind AI//Contract Deadline Register//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcsText(calendarTitle)}`,
  ];

  for (const entry of exactEntries) {
    const compactDate = entry.isoDate!.replace(/-/g, "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${escapeIcsText(entry.id)}@legalmind.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compactDate}`,
      `SUMMARY:${escapeIcsText(`${entry.partyRole}: ${entry.dutyVerb}`)}`,
      `DESCRIPTION:${escapeIcsText(entry.summary)}`,
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
