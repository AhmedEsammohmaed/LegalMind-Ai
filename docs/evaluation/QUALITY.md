# Review quality evaluation

Run the current screening coverage report with:

```powershell
npm run evaluate:quality
```

The report covers targeted bilingual synthetic snippets, explicitly negative synthetic snippets, required evidence fields, and source-span round trips. It prints JSON so the result can be retained by CI or a reviewer. Since positive snippets are not exhaustively labeled, precision and F1 are omitted. The report is a rule-coverage smoke check, not legal accuracy or OCR accuracy.

## Current baseline

The checked-in dataset is `docs/evaluation/analysis-cases.json`, marked `synthetic-unreviewed`. It currently contains 44 bilingual cases: 38 targeted positive labels and 6 explicitly negative examples. The latest local run reports:

- Targeted positive recall: 38/38 (100%).
- Negative-case clean rate: 6/6 (100%).
- Findings with evidence fields: 43/43 (100%).
- Source evidence offsets that round-trip to the exact source span: 43/43 (100%).

These numbers describe only this small synthetic corpus. They do not establish that the rules identify legal issues correctly, generalize to real contracts, or perform accurately on OCR text.

## Adding a permissioned review set

Use `quality-dataset.schema.json`. A case records its language, text, expected finding IDs, and whether its labels are exhaustive. Only set `exhaustive` to `true` when a qualified reviewer has labeled all relevant findings and confirmed the negatives for that case. Run a dataset file with:

```powershell
node scripts/evaluate-review-quality.cjs path\to\permissioned-dataset.json
```

When every case is exhaustively labeled, the tool also reports micro precision, recall, F1, and confusion counts. For lawyer-reviewed data, metadata must state the reviewer role and jurisdiction scope, review date, and permission note. The evaluator prints those declarations but does not verify credentials or permission. Do not commit confidential contracts or identifying reviewer details.

Keep OCR CER/WER results separate from screening metrics. Keep synthetic, permissioned but unreviewed, and lawyer-reviewed sets separate in reports.
