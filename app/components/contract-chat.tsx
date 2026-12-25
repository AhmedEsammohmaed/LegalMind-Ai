"use client";

import { FormEvent, useState } from "react";
import { LegalSources, type DisplayLegalSource } from "@/app/components/legal-sources";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources: Array<{ id: string; text: string; pageNumber: number | null; startOffset: number; endOffset: number }>;
  legalSources?: DisplayLegalSource[];
};

export function ContractChat({
  extractedText,
  language,
  jurisdiction,
  contractFileName,
  signedIn = false,
}: {
  extractedText: string;
  language: "ar" | "en";
  jurisdiction: string;
  contractFileName?: string;
  signedIn?: boolean;
}) {
  const [consented, setConsented] = useState(false);
  const [saveHistory, setSaveHistory] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [lastFailedQuestion, setLastFailedQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const isArabic = language === "ar";

  async function persistContractChat(nextMessages: ChatMessage[], firstQuestion: string) {
    if (!signedIn || !saveHistory) return;
    try {
      if (conversationId) {
        await fetch(`/api/conversations/${conversationId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: nextMessages, language }),
        });
      } else {
        const response = await fetch("/api/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "contract",
            title: `${contractFileName || "Contract"}: ${firstQuestion}`.slice(0, 100),
            jurisdiction,
            language,
            contractRef: contractFileName ?? null,
            messages: nextMessages,
          }),
        });
        const result = await response.json().catch(() => ({}));
        if (response.ok && result.conversation?.id) setConversationId(result.conversation.id as string);
      }
    } catch {
      // Non-blocking
    }
  }

  async function submitQuestion(rawQuestion: string) {
    const currentQuestion = rawQuestion.trim();
    if (!currentQuestion || !consented || sending) return;
    const history = messages.map(({ role, content }) => ({ role, content }));
    const userMessage: ChatMessage = { id: `user-${Date.now()}`, role: "user", content: currentQuestion, sources: [] };
    const nextWithUser = [...messages, userMessage];
    setQuestion("");
    setError("");
    setLastFailedQuestion("");
    setSending(true);
    setMessages(nextWithUser);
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
      if (typeof result.answer !== "string" || !result.answer.trim()) {
        throw new Error("The AI returned no readable answer. Use Retry to send again.");
      }
      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: result.answer as string,
        sources: Array.isArray(result.sources) ? result.sources : [],
        legalSources: Array.isArray(result.legalSources) ? result.legalSources : [],
      };
      const complete = [...nextWithUser, assistantMessage];
      setMessages(complete);
      void persistContractChat(complete, messages[0]?.content ?? currentQuestion);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The assistant could not answer. Try again.");
      setLastFailedQuestion(currentQuestion);
      setMessages(messages);
      setQuestion((current) => current || currentQuestion);
    } finally {
      setSending(false);
    }
  }

  function sendQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitQuestion(question);
  }

  return (
    <section className="contract-chat" dir={isArabic ? "rtl" : "ltr"} lang={language} aria-labelledby="contract-chat-title">
      <div className="step-label"><span>07</span> {isArabic ? "اسأل عن العقد" : "ASK ABOUT YOUR CONTRACT"}</div>
      <h2 id="contract-chat-title">{isArabic ? "مساعد لفهم نص العقد" : "Contract understanding assistant"}</h2>
      <p className="fact-limit-note">
        {isArabic
          ? "يركز على المقاطع المستخرجة مع ذكر المصدر عبر OpenRouter. قد يطبق المزود المجاني حدود استخدام. لا يؤكد القانون الساري أو يقدم رأياً قانونياً."
          : "Answers are grounded in extracted contract passages with source citations via OpenRouter. Free models may be rate-limited. Does not verify current law or provide legal advice."}
      </p>
      <div className="chat-consent-group">
        <label className="chat-consent">
          <input type="checkbox" checked={consented} onChange={(event) => setConsented(event.target.checked)} />
          <span>{isArabic ? "أوافق على إرسال المقاطع ذات الصلة من النص المستخرج إلى OpenRouter للإجابة عن سؤالي. لن تُرسل النسخة الأصلية من الملف." : "I agree to send relevant excerpts of the extracted text to OpenRouter to answer my question. The original file will not be sent."}</span>
        </label>
        {signedIn && (
          <label className="chat-consent chat-consent-sub">
            <input type="checkbox" checked={saveHistory} onChange={(event) => setSaveHistory(event.target.checked)} />
            <span>{isArabic ? "حفظ هذه الأسئلة والأجوبة في سجل حسابي" : "Save this Q&A thread in my account history"}</span>
          </label>
        )}
      </div>
      {messages.length > 0 && (
        <div className="chat-transcript" aria-live="polite">
          {messages.map((message) => (
            <article className={`chat-message chat-${message.role}`} key={message.id}>
              <strong>{message.role === "user" ? (isArabic ? "أنت" : "You") : "LegalMind"}</strong>
              <p>{message.content}</p>
              <LegalSources sources={message.legalSources ?? []} arabic={isArabic}/>
              {message.sources.length > 0 && (
                <details>
                  <summary>{isArabic ? "المقاطع المصدرية المستخدمة" : "Source passages used"}</summary>
                  <ul>
                    {message.sources.map((source) => (
                      <li key={source.id}>
                        <strong>{source.id}{source.pageNumber !== null ? ` · ${isArabic ? "صفحة" : "page"} ${source.pageNumber}` : ""}</strong>
                        <p>{source.text}</p>
                        <span>{isArabic ? "موضع النص" : "Text offsets"}: {source.startOffset}–{source.endOffset}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </article>
          ))}
        </div>
      )}
      {error && (
        <div className="chat-error-box" role="alert">
          <p className="chat-error">{error}</p>
          {lastFailedQuestion && (
            <button type="button" className="secondary-button" disabled={sending || !consented} onClick={() => void submitQuestion(lastFailedQuestion)}>
              {isArabic ? "إعادة المحاولة" : "Retry"}
            </button>
          )}
        </div>
      )}
      {sending && <p className="chat-loading" role="status">{isArabic ? "جارٍ إعداد الإجابة…" : "Preparing an answer…"}</p>}
      <form className="chat-form" onSubmit={sendQuestion}>
        <label className="sr-only" htmlFor="contract-chat-question">{isArabic ? "سؤالك" : "Your question"}</label>
        <textarea id="contract-chat-question" value={question} onChange={(event) => { setQuestion(event.target.value); setError(""); }} maxLength={2000} rows={3} placeholder={isArabic ? "مثال: متى يجب دفع الدفعة الأخيرة؟" : "Example: When is the final payment due?"} disabled={!consented || sending} />
        <button className="primary-button" type="submit" disabled={!consented || sending || !question.trim()}>{isArabic ? "اسأل" : "Ask"}</button>
      </form>
    </section>
  );
}
