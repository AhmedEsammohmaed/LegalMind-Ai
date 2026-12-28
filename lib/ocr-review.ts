export type OcrReviewWarning = {
  id: string;
  pageNumber: number;
  repeatedValue: string;
  correctionContext: string;
  evidence: string;
  message: string;
};

/** Flags repeated amount-like numbers in Arabic payment wording for source review. */
export function findOcrReviewWarnings(
  pages: Array<{ pageNumber: number; text: string }>,
): OcrReviewWarning[] {
  const warnings: OcrReviewWarning[] = [];
  for (const page of pages) {
    const lines = page.text.split(/\n/u);
    for (let index = 0; index < lines.length; index += 1) {
      const evidence = [lines[index], lines[index + 1] ?? ""].join(" ").trim().slice(0, 280);
      if (!/[^\u0000-\u00ff]/u.test(evidence)) continue;
      if (!/(?:يدفع|يسدد|تسدد|سداد|الأتعاب|الدفعة)/u.test(evidence)) continue;
      const numbers: string[] = evidence.match(/[0-9٠-٩]{4,}/gu) ?? [];
      const repeated = numbers.find((value, numberIndex) => numbers.indexOf(value) !== numberIndex);
      if (!repeated) continue;
      warnings.push({
        id: `payment-number-review-${page.pageNumber}-${index}`,
        pageNumber: page.pageNumber,
        repeatedValue: repeated,
        correctionContext: lines[index].trim().slice(0, 280),
        evidence,
        message: "OCR read the same long number more than once in Arabic payment wording. Check whether the original uses a percentage sign (%) or currency amount; the extracted text has not been corrected.",
      });
    }
  }
  return warnings.filter((warning, index, all) => all.findIndex((item) => item.pageNumber === warning.pageNumber && item.evidence === warning.evidence) === index);
}
