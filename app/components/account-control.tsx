"use client";

import { FormEvent, useEffect, useState } from "react";

type AccountUser = { id: string; email: string };

export function AccountControl({
  onUserChange,
  openSignal = 0,
}: {
  onUserChange?: (user: AccountUser | null) => void;
  openSignal?: number;
}) {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [accountError, setAccountError] = useState("");
  const [error, setError] = useState("");

  const [prevOpenSignal, setPrevOpenSignal] = useState(openSignal);
  if (openSignal !== prevOpenSignal) {
    setPrevOpenSignal(openSignal);
    if (openSignal > 0 && !user) {
      setCreating(false);
      setOpen(true);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((response) => response.json())
      .then((result) => {
        if (active) {
          const loaded = (result.user as AccountUser | null) ?? null;
          setUser(loaded);
          onUserChange?.(loaded);
        }
      })
      .catch(() => undefined)
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [onUserChange]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(creating ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, rememberMe }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Account request failed.");
      setUser(result.user as AccountUser);
      onUserChange?.(result.user as AccountUser);
      setPassword("");
      setOpen(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Account request failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    try { await fetch("/api/auth/logout", { method: "POST" }); } finally { setUser(null); onUserChange?.(null); }
  }

  async function deleteAccount() {
    if (!user || !window.confirm("Delete your LegalMind account and all contracts, reports, and saved chat history? This cannot be undone.")) return;
    setBusy(true);
    setAccountError("");
    try {
      const response = await fetch("/api/auth/me", { method: "DELETE" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Account deletion failed.");
      setUser(null);
      onUserChange?.(null);
    } catch (caught) {
      setAccountError(caught instanceof Error ? caught.message : "Account deletion failed.");
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setOpen(false);
    setError("");
    setPassword("");
  }

  return (
    <>
      {user ? <div className="account-actions"><span className="account-email" title={user.email}>{user.email}</span><button className="account-button" onClick={() => void signOut()} disabled={busy}>Sign out</button><button className="account-delete-button" onClick={() => void deleteAccount()} disabled={busy}>Delete account</button>{accountError && <span className="account-inline-error" role="alert">{accountError}</span>}</div> : <button className="account-button" onClick={() => { setCreating(false); setOpen(true); }} disabled={!ready}>Sign in</button>}
      {open && <div className="account-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
        <section className="account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-title">
          <button className="account-close" type="button" onClick={close} aria-label="Close">×</button>
          <div className="step-label"><span>LM</span> LEGALMIND ACCOUNT</div>
          <h2 id="account-title">{creating ? "Create your account" : "Welcome back"}</h2>
          <p className="account-description">Contracts, reports, and chat history are saved only when you opt in. Passwords are scrypt-hashed and sessions use HTTP-only cookies.</p>
          <form className="account-form" onSubmit={submit}>
            <label htmlFor="account-email">Email</label>
            <input id="account-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
            <label htmlFor="account-password">Password</label>
            <input id="account-password" type="password" autoComplete={creating ? "new-password" : "current-password"} required minLength={creating ? 12 : 1} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} />
            {creating && <span className="account-hint">Use at least 12 characters.</span>}
            <label className="remember-choice"><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} /><span>Remember me on this device for 30 days</span></label>
            {error && <p className="account-error" role="alert">{error}</p>}
            <button className="primary-button account-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : creating ? "Create account" : "Sign in"}</button>
          </form>
          <p className="account-switch">{creating ? "Already have an account?" : "New to LegalMind?"} <button type="button" onClick={() => { setCreating(!creating); setError(""); setPassword(""); }}>{creating ? "Sign in" : "Create an account"}</button></p>
        </section>
      </div>}
    </>
  );
}
