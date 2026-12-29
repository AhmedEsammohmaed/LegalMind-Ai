"use client";

import { FormEvent, useEffect, useState } from "react";
import { LegalSources, type DisplayLegalSource } from "@/app/components/legal-sources";

type Message = { id: string; role: "user" | "assistant"; content: string; createdAt?: number; legalSources?: DisplayLegalSource[] };
type ConversationSummary = { id: string; title: string; language: "en" | "ar"; messageCount: number; updatedAt: number };

type Props = {
  signedIn?: boolean;
};

export function GeneralChat({ signedIn = false }: Props) {
  const [consented, setConsented] = useState(false);
  const [saveHistory, setSaveHistory] = useState(false);
  const [language, setLanguage] = useState<"en" | "ar">("en");
  const [jurisdiction, setJurisdiction] = useState("I’m not sure");
  const [question, setQuestion] = useState("");
  const [lastFailedQuestion, setLastFailedQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const isAr = language === "ar";

  async function refreshHistory() {
    if (!signedIn) return;
    setHistoryLoading(true);
    try {
      const response = await fetch("/api/conversations?mode=general", { cache: "no-store" });
      if (!response.ok) return;
      const result = await response.json().catch(() => ({}));
      setConversations(Array.isArray(result.conversations) ? result.conversations : []);
    } catch {
      // Non-blocking
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    fetch("/api/conversations?mode=general", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const result = await response.json().catch(() => ({}));
        if (active) setConversations(Array.isArray(result.conversations) ? result.conversations : []);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [signedIn]);

  async function loadConversation(id: string) {
    setError("");
    try {
      const response = await fetch(`/api/conversations/${id}`, { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not load conversation.");
      const conv = result.conversation;
      setConversationId(conv.id);
      setLanguage(conv.language === "ar" ? "ar" : "en");
      setMessages(Array.isArray(conv.messages) ? conv.messages : []);
      setLastFailedQuestion("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load conversation.");
    }
  }

  async function removeConversation(id: string) {
    try {
      const response = await fetch(`/api/conversations/${id}`, { method: "DELETE" });
      if (!response.ok) return;
      setConversations((current) => current.filter((item) => item.id !== id));
      if (conversationId === id) {
        setConversationId(null);
        setMessages([]);
      }
    } catch {
      // Ignore
    }
  }

  async function persistConversation(nextMessages: Message[], firstPrompt: string) {
    if (!signedIn || !saveHistory) return;
    const title = firstPrompt.slice(0, 64) || (isAr ? "محادثة جديدة" : "New conversation");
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
          body: JSON.stringify({ mode: "general", title, language, jurisdiction, messages: nextMessages }),
        });
        const result = await response.json().catch(() => ({}));
        if (response.ok && result.conversation?.id) {
          setConversationId(result.conversation.id as string);
        }
      }
      void refreshHistory();
    } catch {
      // Keep chat functional even if history persistence fails
    }
  }

  async function submitPrompt(rawQuestion: string) {
    const currentQuestion = rawQuestion.trim();
    if (!currentQuestion || !consented || sending) return;
    const history = messages.slice(-24).map(({ role, content }) => ({ role, content }));
    const userMessage: Message = { id: `u-${Date.now()}`, role: "user", content: currentQuestion, createdAt: Date.now() };
    const nextWithUser = [...messages, userMessage];
    setQuestion("");
    setError("");
    setLastFailedQuestion("");
    setSending(true);
    setMessages(nextWithUser);
    try {
      const response = await fetch("/api/assistant-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: currentQuestion, history: history.slice(-10), jurisdiction, language, consentToProvider: consented }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error?.message ?? "The assistant could not answer.");
      if (typeof result.answer !== "string" || !result.answer.trim()) {
        throw new Error("The AI returned no readable answer. Use Retry to send again.");
      }
      const assistantMessage: Message = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: result.answer as string,
        legalSources: Array.isArray(result.legalSources) ? result.legalSources : [],
        createdAt: Date.now(),
      };
      const complete = [...nextWithUser, assistantMessage];
      setMessages(complete);
      void persistConversation(complete, messages[0]?.content ?? currentQuestion);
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
    void submitPrompt(question);
  }

  function startNewChat() {
    setConversationId(null);
    setMessages([]);
    setError("");
    setLastFailedQuestion("");
    setQuestion("");
  }

  return (
    <div className={`chat-layout ${signedIn ? "with-history" : ""}`} dir={isAr ? "rtl" : "ltr"} lang={language}>
      {signedIn && (
        <aside className="chat-history-sidebar" aria-label={isAr ? "سجل المحادثات" : "Conversation history"}>
          <div className="chat-history-head">
            <strong>{isAr ? "المحادثات" : "History"}</strong>
            <button type="button" className="secondary-button chat-new-btn" onClick={startNewChat}>{isAr ? "+ جديدة" : "+ New"}</button>
          </div>
          {historyLoading && <p className="chat-history-empty">{isAr ? "جارٍ التحميل…" : "Loading…"}</p>}
          {!historyLoading && conversations.length === 0 && (
            <p className="chat-history-empty">{isAr ? "لا توجد محادثات محفوظة بعد." : "No saved chats yet."}</p>
          )}
          <div className="chat-history-list">
            {conversations.map((item) => (
              <div className={`chat-history-item ${conversationId === item.id ? "active" : ""}`} key={item.id}>
                <button type="button" onClick={() => void loadConversation(item.id)}>
                  <strong>{item.title}</strong>
                  <span>{item.messageCount} msg · {new Date(item.updatedAt).toLocaleDateString()}</span>
                </button>
                <button type="button" className="chat-history-del" aria-label="Delete conversation" onClick={() => void removeConversation(item.id)}>×</button>
              </div>
            ))}
          </div>
        </aside>
      )}

      <section className="contract-chat general-chat" aria-labelledby="general-chat-title">
        <div className="general-chat-heading">
          <div>
            <div className="step-label"><span>AI</span> {isAr ? "المساعد القانوني الذكي" : "AI LEGAL ASSISTANT"}</div>
            <h2 id="general-chat-title">{isAr ? "كيف يمكنني مساعدتك اليوم؟" : "What would you like help with?"}</h2>
            <p className="fact-limit-note">
              {isAr
                ? "يعمل عبر OpenRouter. قد يطبق المزود المجاني حدود استخدام (Rate Limits) أو سياق محدودة."
                : "Answers use retrieved legal references when available. Choose a jurisdiction to get relevant source links; verify the source text before relying on it."}
            </p>
          </div>
          <div className="chat-toolbar">
            <select aria-label="Legal jurisdiction" value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)}>
              <option value="I’m not sure">{isAr ? "غير محدد" : "Jurisdiction unknown"}</option>
              <option value="Egypt">{isAr ? "مصر" : "Egypt"}</option>
              <option value="United Arab Emirates">{isAr ? "الإمارات" : "United Arab Emirates"}</option>
            </select>
            <select aria-label="Chat language" value={language} onChange={(e) => setLanguage(e.target.value as "en" | "ar")}>
              <option value="en">English</option>
              <option value="ar">العربية</option>
            </select>
            <button className="secondary-button" type="button" onClick={startNewChat}>{isAr ? "محادثة جديدة" : "New chat"}</button>
          </div>
        </div>

        <div className="chat-consent-group">
          <label className="chat-consent">
            <input type="checkbox" checked={consented} onChange={(event) => setConsented(event.target.checked)} />
            <span>{isAr ? "أوافق على إرسال رسائلي إلى OpenRouter لتوليد الإجابات. لا تُدرج بيانات سرية أو شخصية حساسة." : "I agree to send my messages to OpenRouter to generate replies. Do not include confidential or identifying information."}</span>
          </label>
          {signedIn && (
            <label className="chat-consent chat-consent-sub">
              <input type="checkbox" checked={saveHistory} onChange={(event) => setSaveHistory(event.target.checked)} />
              <span>{isAr ? "حفظ سجل هذه المحادثة في حسابي" : "Save this conversation in my account history"}</span>
            </label>
          )}
        </div>

        {messages.length > 0 && (
          <div className="chat-transcript" aria-live="polite">
            {messages.map((message) => (
              <article className={`chat-message chat-${message.role}`} key={message.id}>
                <strong>{message.role === "user" ? (isAr ? "أنت" : "You") : "LegalMind"}</strong>
                <p>{message.content}</p>
                <LegalSources sources={message.legalSources ?? []} arabic={isAr}/>
              </article>
            ))}
          </div>
        )}

        {error && (
          <div className="chat-error-box" role="alert">
            <p className="chat-error">{error}</p>
            {lastFailedQuestion && (
              <button type="button" className="secondary-button" disabled={sending || !consented} onClick={() => void submitPrompt(lastFailedQuestion)}>
                {isAr ? "إعادة المحاولة" : "Retry"}
              </button>
            )}
          </div>
        )}
        {sending && <p className="chat-loading" role="status">{isAr ? "جارٍ إعداد الإجابة…" : "Preparing an answer…"}</p>}

        <form className="chat-form" onSubmit={sendQuestion}>
          <label className="sr-only" htmlFor="general-chat-question">{isAr ? "رسالتك" : "Your message"}</label>
            <textarea
            id="general-chat-question"
            value={question}
            onChange={(event) => { setQuestion(event.target.value); setError(""); }}
            maxLength={4000}
            rows={3}
            placeholder={isAr ? "اسأل سؤالاً أو اطلب شرح بند…" : "Ask a question, explain a clause, or request sources…"}
            disabled={!consented || sending}
          />
          <button className="primary-button" type="submit" disabled={!consented || sending || !question.trim()}>
            {isAr ? "إرسال" : "Send"}
          </button>
        </form>
      </section>
    </div>
  );
}
