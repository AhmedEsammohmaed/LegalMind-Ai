"use client";

import { useEffect, useState } from "react";
import { CONTRACT_TYPES, ContractFormData, generateContractDocument } from "@/lib/contract-generator";
import { openContractPdfPrint } from "@/lib/pdf-export";

type ContractSummary = {
  id: string;
  title: string;
  contractType: string;
  jurisdiction: string;
  language: "en" | "ar";
  status: "draft" | "needs-review" | "reviewed";
  missingItems: string[];
  createdAt: number;
  updatedAt: number;
};

type Props = {
  signedIn: boolean;
  onRequireSignIn: () => void;
  onOpenInCreator: (contract: { id: string; formData: ContractFormData }) => void;
  onAskAboutContract: (contract: { id: string; title: string; text: string; jurisdiction: string; language: "en" | "ar" }) => void;
};

export function MyContracts({ signedIn, onRequireSignIn, onOpenInCreator, onAskAboutContract }: Props) {
  const [contracts, setContracts] = useState<ContractSummary[]>([]);
  const [storageMode, setStorageMode] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function loadContracts() {
    if (!signedIn) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/contracts", { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not load contracts.");
      setContracts(Array.isArray(result.contracts) ? result.contracts : []);
      setStorageMode(typeof result.storageMode === "string" ? result.storageMode : "");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load contracts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    fetch("/api/contracts", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error ?? "Could not load contracts.");
        if (active) {
          setContracts(Array.isArray(result.contracts) ? result.contracts : []);
          setStorageMode(typeof result.storageMode === "string" ? result.storageMode : "");
        }
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load contracts.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [signedIn]);

  async function reopenContract(id: string) {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch(`/api/contracts/${id}`, { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not open contract.");
      onOpenInCreator({ id: result.contract.id, formData: result.contract.formData as ContractFormData });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not open contract.");
    } finally {
      setBusyId(null);
    }
  }

  async function askAboutContract(id: string) {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch(`/api/contracts/${id}`, { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not open contract chat.");
      const contract = result.contract;
      const text = typeof contract.generatedText === "string" ? contract.generatedText.trim() : "";
      if (!text) throw new Error("This saved record has no generated contract text to ask about.");
      onAskAboutContract({ id: contract.id, title: contract.title, text, jurisdiction: contract.jurisdiction, language: contract.language === "ar" ? "ar" : "en" });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not open contract chat.");
    } finally {
      setBusyId(null);
    }
  }

  async function printContract(id: string) {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch(`/api/contracts/${id}`, { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not load contract.");
      const formData = result.contract.formData as ContractFormData;
      const doc = generateContractDocument(formData);
      openContractPdfPrint(doc, `${formData.partyOneRole}: ${formData.partyOneName || "[Party One]"}`, `${formData.partyTwoRole}: ${formData.partyTwoName || "[Party Two]"}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not prepare PDF.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeContract(id: string) {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch(`/api/contracts/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error ?? "Could not delete contract.");
      }
      setContracts((current) => current.filter((item) => item.id !== id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete contract.");
    } finally {
      setBusyId(null);
    }
  }

  async function updateStatus(id: string, status: ContractSummary["status"]) {
    setBusyId(id); setError("");
    try {
      const response = await fetch(`/api/contracts/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not update contract status.");
      setContracts((current) => current.map((item) => item.id === id
        ? { ...item, status: result.contract.status, updatedAt: result.contract.updatedAt }
        : item));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update contract status.");
    } finally { setBusyId(null); }
  }

  if (!signedIn) {
    return (
      <section className="contract-facts-card empty-state-card">
        <div className="step-label"><span>DB</span> MY CONTRACTS</div>
        <h2>Sign in to access your saved contracts</h2>
        <p className="fact-limit-note">Saved contracts are private to your account and stored only when you explicitly consent.</p>
        <button className="primary-button" type="button" onClick={onRequireSignIn}>Sign in or create account</button>
      </section>
    );
  }

  const normalizedSearch = search.trim().toLocaleLowerCase();
  const filtered = contracts.filter((item) =>
    (filterType === "all" || item.contractType === filterType)
    && (filterStatus === "all" || item.status === filterStatus)
    && (!normalizedSearch || `${item.title} ${item.contractType} ${item.jurisdiction}`.toLocaleLowerCase().includes(normalizedSearch)));

  return (
    <section className="contract-facts-card">
      <div className="history-header">
        <div>
          <div className="step-label"><span>DB</span> SAVED IN {storageMode === "postgres" ? "CLOUD POSTGRESQL" : "LOCAL SQLITE"}</div>
          <h2>My Contracts ({filtered.length})</h2>
          <div className="workspace-counts"><span>{contracts.filter((item) => item.status === "draft").length} drafts</span><span>{contracts.filter((item) => item.status === "needs-review").length} need review</span><span>{contracts.filter((item) => item.status === "reviewed").length} reviewed</span></div>
        </div>
        <div className="history-controls">
          <input className="workspace-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search contracts" aria-label="Search contracts" />
          <select value={filterType} onChange={(e) => setFilterType(e.target.value)} aria-label="Filter by contract type">
            <option value="all">All types</option>
            {CONTRACT_TYPES.map((type) => <option key={type.id} value={type.id}>{type.labelEn}</option>)}
          </select>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} aria-label="Filter by review status">
            <option value="all">All statuses</option><option value="draft">Draft</option><option value="needs-review">Needs review</option><option value="reviewed">Reviewed</option>
          </select>
          <button type="button" className="secondary-button" onClick={() => void loadContracts()} disabled={loading}>Refresh</button>
        </div>
      </div>

      {error && <p className="file-error" role="alert">{error}</p>}
      {loading && <p className="chat-loading">Loading saved contracts…</p>}
      {!loading && filtered.length === 0 && (
        <p className="analysis-empty">{contracts.length === 0 ? "No saved contracts yet. Create a contract draft and save it with storage consent to see it here." : "No contracts match these filters."}</p>
      )}

      {filtered.length > 0 && (
        <div className="history-list">
          {filtered.map((item) => (
            <article className="history-item" key={item.id}>
              <div className="history-item-main">
                <strong>{item.title}</strong>
                <span>{item.contractType} · {item.jurisdiction} · {item.language === "ar" ? "Arabic" : "English"} · Updated {new Date(item.updatedAt).toLocaleDateString()}</span>
                <div className="history-badges">
                  <span className={`preview-status-badge ${item.missingItems.length ? "warn" : "ok"}`}>
                    {item.missingItems.length ? `${item.missingItems.length} missing field(s)` : item.status}
                  </span>
                </div>
              </div>
              <div className="history-item-actions">
                <label className="workspace-status-control">Review status<select value={item.status} disabled={busyId === item.id} onChange={(e) => void updateStatus(item.id, e.target.value as ContractSummary["status"])}><option value="draft">Draft</option><option value="needs-review">Needs review</option><option value="reviewed">Reviewed</option></select></label>
                <button type="button" className="secondary-button" disabled={busyId === item.id} onClick={() => void askAboutContract(item.id)}>Ask AI</button>
                <button type="button" className="secondary-button" disabled={busyId === item.id} onClick={() => void reopenContract(item.id)}>Edit</button>
                <button type="button" className="secondary-button" disabled={busyId === item.id} onClick={() => void printContract(item.id)}>PDF</button>
                <button type="button" className="secondary-button danger-ghost" disabled={busyId === item.id} onClick={() => void removeContract(item.id)}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
