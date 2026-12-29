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
          Uploaded PDF and DOCX files are processed by the app server for text extraction and optional local OCR.
          The extraction endpoint does not intentionally save the original file. The extracted text remains in the browser
          for the current workspace unless you explicitly save a generated contract or opt in to saving chat history.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-medium">2. AI Chat & Clause Suggestions</h2>
        <p>
          Each AI chat request requires explicit consent. General chat sends the message and recent conversation context.
          Contract chat sends selected extracted-text passages and the question, not the original PDF or DOCX. Clause
          suggestions send the text needed for that request. These requests are processed by the configured AI provider;
          provider retention, region, and training controls depend on the account and deployment configuration.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-medium">3. Optional Account Storage</h2>
        <p>
          Saved contracts and reports are stored only after the save action. Chat history is not saved unless its
          separate save-history option is enabled. Account data uses the configured SQLite or PostgreSQL database.
          You can delete individual saved items or request deletion of your account and its stored records from the
          account controls. Server and backup retention depends on the deployment operator and database provider.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-medium">4. Legal source limitations</h2>
        <p>
          Retrieved legal links are research references, not a guarantee that every AI claim is correct, current, or
          applicable. Some passages are curated summaries and remain pending qualified counsel review. Verify the
          primary source and consult local counsel for decisions with legal consequences.
        </p>
      </section>
      <p className="text-sm text-neutral-600">
        This notice describes the current application behavior, not the retention or security guarantees of the host,
        database, network, browser, or AI provider. Do not submit confidential client information until those services
        and terms have been reviewed for the deployment you use.
      </p>
    </main>
  );
}
