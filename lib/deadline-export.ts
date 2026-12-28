import type { ObligationCandidate } from "@/lib/contract-obligations";

export type DeadlineEntry = {
  id: string;
  partyRole: string;
  dutyVerb: string;
  summary: string;
  pageNumber: number | null;
  amountCandidates: string[];
  status: "exact-date" | "relative-trigger-required" | "ambiguous";
  isoDate: string | null;
  rawTiming: string | null;
  triggers: string[];
  conditions: string[];
};

export type DeadlineSource = Pick<ObligationCandidate,
  "id" | "partyRole" | "dutyVerb" | "evidence" | "pageNumber" | "amountCandidates" | "timingCandidates" | "triggerCandidates" | "conditionCandidates"
>;

const ISO_DATE_RE = /\b(\d{4})-(\d{2})-(\d{2})\b/;
const DMY_DATE_RE = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/;

function validatedDate(year: string, month: string, day: string): string | null {
  const candidate = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const parsed = new Date(`${candidate}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === candidate ? candidate : null;
}

function parseExactIsoDate(value: string): string | null {
  const normalized = value.replace(/[٠-٩]/gu, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
  const iso = ISO_DATE_RE.exec(normalized);
  if (iso) return validatedDate(iso[1], iso[2], iso[3]);
  const dmy = DMY_DATE_RE.exec(normalized);
  if (dmy) return validatedDate(dmy[3], dmy[2], dmy[1]);
  const monthNames: Record<string, string> = {
    january: "01", jan: "01", يناير: "01", february: "02", feb: "02", فبراير: "02",
    march: "03", mar: "03", مارس: "03", april: "04", apr: "04", أبريل: "04", ابريل: "04",
    may: "05", مايو: "05", june: "06", jun: "06", يونيو: "06", july: "07", jul: "07", يوليو: "07",
    august: "08", aug: "08", أغسطس: "08", اغسطس: "08", september: "09", sep: "09", سبتمبر: "09",
    october: "10", oct: "10", أكتوبر: "10", اكتوبر: "10", november: "11", nov: "11", نوفمبر: "11",
    december: "12", dec: "12", ديسمبر: "12",
  };
  const named = /([0-9]{1,2})\s+([\p{L}.]+),?\s+((?:19|20)[0-9]{2})/iu.exec(normalized)
    ?? /([\p{L}.]+)\s+([0-9]{1,2}),?\s+((?:19|20)[0-9]{2})/iu.exec(normalized);
  if (named) {
    const isDayFirst = /^[0-9]/u.test(named[1]);
    const day = Number(isDayFirst ? named[1] : named[2]);
    const month = monthNames[(isDayFirst ? named[2] : named[1]).replace(/\./gu, "").toLocaleLowerCase()];
    const year = named[3];
    if (!month || day < 1 || day > 31) return null;
    return validatedDate(year, month, String(day));
  }
  return null;
}

/**
 * Builds a conservative deadline register from extracted obligations.
 * Relative periods (e.g. "within 30 days") are NEVER converted into guessed dates.
 */
export function buildDeadlineRegister(obligations: DeadlineSource[]): DeadlineEntry[] {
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
      amountCandidates: ob.amountCandidates,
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
