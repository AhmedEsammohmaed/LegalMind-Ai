"use client";

import { FormEvent, useState } from "react";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources: Array<{ id: string; text: string; pageNumber: number | null; startOffset: number; endOffset: number }>;
};

export function ContractChat({ extractedText, language, jurisdiction }: { extractedText: string; language: "ar" | "en"; jurisdiction: string }) {
  const [consented, setConsented] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const isArabic = language === "ar";

  async function sendQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const currentQuestion = question.trim();
    if (!currentQuestion || !consented || sending) return;
    const history = messages.map(({ role, content }) => ({ role, content }));
    setQuestion("");
    setError("");
    setSending(true);
    setMessages((current) => [...current, { id: `user-${Date.now()}`, role: "user", content: currentQuestion, sources: [] }]);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: extractedText,
          question: currentQuestion,
          history,
          language,
          jurisdiction,
          consentToProvider: consented,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error?.message ?? "The assistant could not answer.");
      if (typeof result.answer !== "string" || !result.answer.trim()) throw new Error("The AI returned no readable answer. Your question is still available to retry.");
      setMessages((current) => [...current, {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: result.answer as string,
        sources: Array.isArray(result.sources) ? result.sources : [],
      }]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The assistant could not answer. Try again.");
      setQuestion((current) => current || currentQuestion);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="contract-chat" dir={isArabic ? "rtl" : "ltr"} lang={language} aria-labelledby="contract-chat-title">
      <div className="step-label"><span>07</span> {isArabic ? "اسأل عن العقد" : "ASK ABOUT YOUR CONTRACT"}</div>
      <h2 id="contract-chat-title">{isArabic ? "مساعد لفهم نص العقد" : "Contract understanding assistant"}</h2>
      <p className="fact-limit-note">{isArabic ? "يركز على النص المستخرج. لا يؤكد القانون الساري أو يقدم رأياً قانونياً." : "Answers are grounded in extracted contract passages. It does not verify current law or provide legal advice."}</p>
      <label className="chat-consent">
        <input type="checkbox" checked={consented} onChange={(event) => setConsented(event.target.checked)} />
        <span>{isArabic ? "أوافق على إرسال المقاطع ذات الصلة من النص المستخرج إلى OpenAI للإجابة عن سؤالي. لن تُرسل النسخة الأصلية من الملف." : "I agree to send relevant excerpts of the extracted text to the AI provider to answer my question. The original file will not be sent."}</span>
      </label>
      {messages.length > 0 && <div className="chat-transcript" aria-live="polite">{messages.map((message) => <article className={`chat-message chat-${message.role}`} key={message.id}><strong>{message.role === "user" ? (isArabic ? "أنت" : "You") : "LegalMind"}</strong><p>{message.content}</p>{message.sources.length > 0 && <details><summary>{isArabic ? "المقاطع المصدرية المستخدمة" : "Source passages used"}</summary><ul>{message.sources.map((source) => <li key={source.id}><strong>{source.id}{source.pageNumber !== null ? ` · ${isArabic ? "صفحة" : "page"} ${source.pageNumber}` : ""}</strong><p>{source.text}</p><span>{isArabic ? "موضع النص" : "Text offsets"}: {source.startOffset}–{source.endOffset}</span></li>)}</ul></details>}</article>)}</div>}
      {error && <p className="chat-error" role="alert">{error}</p>}
      {sending && <p className="chat-loading" role="status">{isArabic ? "جارٍ إعداد الإجابة…" : "Preparing an answer…"}</p>}
      <form className="chat-form" onSubmit={sendQuestion}>
        <label className="sr-only" htmlFor="contract-chat-question">{isArabic ? "سؤالك" : "Your question"}</label>
        <textarea id="contract-chat-question" value={question} onChange={(event) => { setQuestion(event.target.value); setError(""); }} maxLength={2000} rows={3} placeholder={isArabic ? "مثال: متى يجب دفع الدفعة الأخيرة؟" : "Example: When is the final payment due?"} disabled={!consented || sending} />
        <button className="primary-button" type="submit" disabled={!consented || sending || !question.trim()}>{isArabic ? "اسأل" : "Ask"}</button>
      </form>
    </section>
  );
}
