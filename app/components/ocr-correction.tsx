"use client";

import { useState } from "react";
import type { OcrReviewWarning } from "@/lib/ocr-review";

export function OcrCorrection({ warning, onApply }: {
  warning: OcrReviewWarning;
  onApply: (pageNumber: number, context: string, from: string, to: string) => boolean;
}) {
  const [verifiedValue, setVerifiedValue] = useState("");
  const [applied, setApplied] = useState(false);
  const [attempted, setAttempted] = useState(false);
  return <div className="ocr-correction">
    <label>
      Verified value from the original, replacing “{warning.repeatedValue}” on page {warning.pageNumber}
      <input value={verifiedValue} maxLength={80} onChange={(event) => { setVerifiedValue(event.target.value); setApplied(false); setAttempted(false); }} />
    </label>
    <button className="secondary-button" type="button" disabled={!verifiedValue.trim() || verifiedValue.trim() === warning.repeatedValue} onClick={() => { setAttempted(true); setApplied(onApply(warning.pageNumber, warning.correctionContext, warning.repeatedValue, verifiedValue.trim())); }}>
      Apply verified correction
    </button>
    {applied && <span role="status">Correction applied to the reviewed text for this session.</span>}
    {attempted && !applied && <span role="status">Review text did not match this warning. Edit the text manually.</span>}
  </div>;
}
