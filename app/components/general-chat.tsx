"use client";

import { FormEvent, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };

export function GeneralChat() {
  const [consented, setConsented] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function sendQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const currentQuestion = question.trim();
    if (!currentQuestion || !consented || sending) return;
    const history = messages.slice(-24);
    setQuestion("");
    setError("");
    setSending(true);
    setMessages((current) => [...current, { role: "user", content: currentQuestion }]);
    try {
      const response = await fetch("/api/assistant-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: currentQuestion, history, consentToProvider: consented }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error?.message ?? "The assistant could not answer.");
      if (typeof result.answer !== "string" || !result.answer.trim()) throw new Error("The AI returned no readable answer. Your question is still available to retry.");
      setMessages((current) => [...current, { role: "assistant", content: result.answer as string }]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The assistant could not answer. Try again.");
      setQuestion((current) => current || currentQuestion);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="contract-chat general-chat" aria-labelledby="general-chat-title">
      <div className="general-chat-heading"><div><div className="step-label"><span>AI</span> OPEN CONVERSATION</div><h2 id="general-chat-title">What would you like help with?</h2><p className="fact-limit-note">Chat turns are not capped by LegalMind. The free AI provider can still have usage and context limits.</p></div><button className="secondary-button" type="button" onClick={() => { setMessages([]); setError(""); setQuestion(""); }}>New chat</button></div>
      <label className="chat-consent">
        <input type="checkbox" checked={consented} onChange={(event) => setConsented(event.target.checked)} />
        <span>I agree to send my messages to the AI provider to generate replies. Do not include confidential or identifying information.</span>
      </label>
      {messages.length > 0 && <div className="chat-transcript" aria-live="polite">{messages.map((message, index) => <article className={`chat-message chat-${message.role}`} key={`${message.role}-${index}`}><strong>{message.role === "user" ? "You" : "LegalMind"}</strong><p>{message.content}</p></article>)}</div>}
      {error && <p className="chat-error" role="alert">{error}</p>}
      {sending && <p className="chat-loading" role="status">Preparing an answer…</p>}
      <form className="chat-form" onSubmit={sendQuestion}>
        <label className="sr-only" htmlFor="general-chat-question">Your message</label>
        <textarea id="general-chat-question" value={question} onChange={(event) => { setQuestion(event.target.value); setError(""); }} maxLength={4000} rows={3} placeholder="Ask a question or start a conversation…" disabled={!consented || sending} />
        <button className="primary-button" type="submit" disabled={!consented || sending || !question.trim()}>Send</button>
      </form>
    </section>
  );
}
