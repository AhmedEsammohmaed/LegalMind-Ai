export default function TermsOfServicePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12 space-y-6">
      <h1 className="text-3xl font-semibold">Terms of Service / شروط الاستخدام</h1>
      <section className="space-y-2">
        <h2 className="text-xl font-medium">1. Not Legal Advice</h2>
        <p>
          LegalMind AI provides automated text screening, curated research leads, and draft suggestions. It is not a
          law firm, does not create an attorney-client relationship, and does not replace qualified legal counsel in
          Egypt, the UAE (including DIFC/ADGM), or any other jurisdiction.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-medium">2. Human Review Required</h2>
        <p>
          Always verify OCR text, dates, amounts, and legal references against the original contract and Official
          Gazette sources. Any exported draft or PDF must be reviewed by a qualified lawyer before signature.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-medium">3. Acceptable Use</h2>
        <p>
          During beta, avoid uploading highly confidential contracts unless you have verified your deployment security,
          rate limits, database RLS policies, and third-party AI provider retention terms.
        </p>
      </section>
    </main>
  );
}
