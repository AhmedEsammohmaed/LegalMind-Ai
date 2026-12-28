# Text extraction and OCR evaluation

These fixtures are synthetic software test data, not legal templates or legal advice. They contain no real parties and make no claims about Egyptian or UAE law.

## Fixture map

- `output/pdf/synthetic_contract_english_mixed.pdf`: page 1 has selectable digital text; page 2 is image-only English and should be OCRed.
- `output/pdf/synthetic_contract_arabic_scanned.pdf`: two image-only Arabic pages; request Arabic OCR, then repeat with Arabic + English.
- `docs/evaluation/ground-truth/freelance_contract_english.txt`: expected English text.
- `docs/evaluation/ground-truth/freelance_contract_arabic.txt`: expected Arabic text.

The fixture generator is `scripts/create_synthetic_contract_fixtures.py`. It requires ReportLab, Pillow, `arabic-reshaper`, and `python-bidi`, plus Arial fonts at `C:\Windows\Fonts`. The generated PDFs are committed so OCR can be evaluated without regenerating them.

## Run a manual extraction check

Start the app with `npm run dev`, then in PowerShell from the project directory run:

```powershell
curl.exe -F "file=@output/pdf/synthetic_contract_english_mixed.pdf" -F "ocrLanguage=eng" http://localhost:3000/api/extract
curl.exe -F "file=@output/pdf/synthetic_contract_arabic_scanned.pdf" -F "ocrLanguage=ara" http://localhost:3000/api/extract
curl.exe -F "file=@output/pdf/synthetic_contract_arabic_scanned.pdf" -F "ocrLanguage=ara+eng" http://localhost:3000/api/extract
```

The English response should report OCR on page 2 only. The Arabic response should report OCR on pages 1 and 2. Use the output text and `ocrConfidence` only as signals to inspect; OCR confidence is not an accuracy score.

## Repeatable text scores

Save each `/api/extract` JSON response, then run the benchmark. Example PowerShell commands:

```powershell
npm run benchmark:ocr -- docs/evaluation/ground-truth/freelance_contract_english.txt tmp/english-extract.json --synthetic-fixture --require="EGP 24,500" --require="50%" --require="5 business days" --require="14 calendar days" --fail-on-missing
npm run benchmark:ocr -- docs/evaluation/ground-truth/freelance_contract_arabic.txt tmp/arabic-extract.json --arabic --synthetic-fixture --require="50%" --require="24,500" --require="16 نوفمبر 2026" --require="30 نوفمبر 2026" --fail-on-missing
```

The benchmark can read plain text or the extraction JSON. It removes only the known synthetic fixture banners and page markers when `--synthetic-fixture` is set. Arabic mode folds alef variants, removes diacritics and tatweel, and preserves punctuation. Report OCR pages, language, and the confidence signal separately from CER/WER. A required-phrase failure returns exit code 1.

## Review checklist

- [ ] English page 1 is extracted from its text layer; page 2 is identified as an OCR page.
- [ ] Both English pages retain the date `16 November 2026`, `EGP 24,500`, `50%`, `5 business days`, and `14 calendar days`.
- [ ] Both Arabic pages are readable in the correct right-to-left order.
- [ ] Arabic output retains `16 نوفمبر 2026`, `24,500`, `50%`, `5 أيام عمل`, `14 يوما تقويميا`, and `30 نوفمبر 2026`.
- [ ] Names, section order, negations, and ownership/termination wording are compared with the ground truth.
- [ ] Record OCR language, OCR page numbers, confidence estimates, missing/changed words, and manual corrections separately for each run.
- [ ] Confirm scanned pages without usable text produce a clear OCR warning; confirm digital text pages do not invoke OCR unnecessarily.
- [ ] Confirm oversized, malformed, and password-protected files fail with understandable errors.
- [ ] Confirm the upload endpoint does not persist the document or include document text in server logs.

## Observed first run (16 November 2026)

- English mixed PDF: HTTP 200; only page 2 was OCRed. The digital page retained the test date, amount, and percentages. The English OCR page retained the key payment, ownership, and deadline terms after removing a decorative dark header that produced OCR noise.
- Arabic scanned PDF: HTTP 200; pages 1 and 2 were OCRed in both Arabic-only and Arabic + English modes. Dates, the `24,500` amount, `5` business days, and `14` calendar days were recognized. Arabic-only misread the Latin `PNG` and `SVG` labels; Arabic + English recognized those labels.
- **Known accuracy failure:** both Arabic language settings read `50%` as `9650` on page 1. The average confidence signal was still about `91/100` and did not flag the error. Treat OCR confidence as diagnostic metadata only; verify every amount, date, name, and negation against the original. The UI now adds a targeted field-level warning when OCR repeats the same long number in Arabic payment wording. This is a review prompt only: it does not recover or correct the percentage. Keep the fixture marked as an OCR accuracy failure until `50%` is recognized correctly.
- Latest repeatable comparison against the committed ground truth: English mixed fixture scored 0.00% CER / 0.00% WER after fixture-banner cleanup. Arabic-only scored 1.66% CER / 3.40% WER after the documented Arabic normalization; Arabic + English scored 1.22% CER / 3.40% WER. Both Arabic configurations failed the critical `50%` phrase check, despite low aggregate error. These tiny synthetic fixtures are not product accuracy evidence.
- Recognition experiments varied render scale (2.0, 2.5, 3.0), Tesseract page segmentation (automatic, single column, single block), cropped numeric-only recognition, and an English-only secondary pass. None recovered `50%` reliably; some introduced different digit errors. Keep the UI correction user-verified and session-only rather than applying a heuristic replacement.

## Results record

| Fixture and page | Language selection | OCR pages returned | Key fields correct | CER / WER | Confidence estimate | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| English, pages 1-2 (mixed) | English | 2 | Required date, amount, percentage, and payment periods present | 0.00 / 0.00 | 95/100 signal | Synthetic banners and page markers excluded |
| Arabic, pages 1-2 (scan) | Arabic | 1, 2 | `50%` misread as `9650`; dates and amount phrases present | 1.66 / 3.40 | 91/100 signal | OCR accuracy fail; guided correction still needed |
| Arabic, pages 1-2 (scan) | Arabic + English | 1, 2 | `50%` misread as `9650`; Latin labels correct | 1.22 / 3.40 | 91/100 signal | OCR accuracy fail; lower aggregate CER does not repair critical field |

The reported CER/WER use the normalization described above. Keep digital extraction and OCR scores separate. This tiny synthetic set is a smoke-check only; it cannot support product-level accuracy claims. Expand it with licensed or synthetic variations and qualified legal review before relying on analysis results.
