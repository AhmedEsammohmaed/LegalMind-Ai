export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12 space-y-6">
      <h1 className="text-3xl font-semibold">Privacy Policy / سياسة الخصوصية</h1>
      <p className="text-sm text-neutral-600">
        LegalMind AI is an assistive contract-review tool, not a law firm and not legal advice.
      </p>
      <section className="space-y-2">
        <h2 className="text-xl font-medium">1. Document Processing</h2>
        <p>
          Uploaded PDF and DOCX files are processed in server memory for text extraction and optional local OCR.
          The extraction endpoint does not write your uploaded files to disk.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-medium">2. AI Chat & Clause Suggestions</h2>
        <p>
          AI chat and clause-suggestion requests require explicit consent and send only selected text excerpts to
          OpenRouter — never your original PDF or DOCX files.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-medium">3. Optional Account Storage</h2>
        <p>
          Saved contracts, exported reports, and chat conversations are stored only when you explicitly opt in while
          signed in. Account credentials use scrypt password hashing and hashed session tokens.
        </p>
      </section>
    </main>
  );
}
