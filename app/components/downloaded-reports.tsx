"use client";

import { useEffect, useState } from "react";
import { openContractPdfPrint, openReviewReportPdfPrint, ReviewPdfPayload } from "@/lib/pdf-export";
import type { GeneratedContract } from "@/lib/contract-generator";

type ReportItem = {
  id: string;
  reportType: "review" | "draft" | "negotiation";
  fileName: string;
  jurisdiction: string;
  language: "en" | "ar";
  summary: string;
  payload: Record<string, unknown>;
  createdAt: number;
};

type Props = {
  signedIn: boolean;
  onRequireSignIn: () => void;
};

export function DownloadedReports({ signedIn, onRequireSignIn }: Props) {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [reportType, setReportType] = useState("all");

  async function loadReports() {
    if (!signedIn) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/reports", { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not load reports.");
      setReports(Array.isArray(result.reports) ? result.reports : []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load reports.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    fetch("/api/reports", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error ?? "Could not load reports.");
        if (active) setReports(Array.isArray(result.reports) ? result.reports : []);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load reports.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [signedIn]);

  function reopenReport(item: ReportItem) {
    if (item.reportType === "draft" && item.payload.contract) {
      const doc = item.payload.contract as GeneratedContract;
      openContractPdfPrint(
        doc,
        typeof item.payload.partyOneLabel === "string" ? item.payload.partyOneLabel : "Party One",
        typeof item.payload.partyTwoLabel === "string" ? item.payload.partyTwoLabel : "Party Two",
      );
      return;
    }
    if (item.reportType === "review" && item.payload.reviewPdf) {
      openReviewReportPdfPrint(item.payload.reviewPdf as ReviewPdfPayload);
      return;
    }
    const text = typeof item.payload.markdown === "string" ? item.payload.markdown : JSON.stringify(item.payload, null, 2);
    const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = item.fileName.endsWith(".md") ? item.fileName : `${item.fileName}.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function deleteReport(id: string) {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch(`/api/reports/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error ?? "Could not delete report.");
      }
      setReports((current) => current.filter((item) => item.id !== id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete report.");
    } finally {
      setBusyId(null);
    }
  }

  if (!signedIn) {
    return (
      <section className="contract-facts-card empty-state-card">
        <div className="step-label"><span>PDF</span> DOWNLOADED REPORTS</div>
        <h2>Sign in to track your downloaded reports</h2>
        <p className="fact-limit-note">When signed in, generated PDF and Markdown reports are recorded privately so you can reopen them anytime.</p>
        <button className="primary-button" type="button" onClick={onRequireSignIn}>Sign in or create account</button>
      </section>
    );
  }

  const normalizedSearch = search.trim().toLocaleLowerCase();
  const filteredReports = reports.filter((item) =>
    (reportType === "all" || item.reportType === reportType)
    && (!normalizedSearch || `${item.fileName} ${item.summary} ${item.jurisdiction}`.toLocaleLowerCase().includes(normalizedSearch)));

  return (
    <section className="contract-facts-card">
      <div className="history-header">
        <div>
          <div className="step-label"><span>PDF</span> REPORT HISTORY</div>
          <h2>Workspace activity ({filteredReports.length})</h2>
          <div className="workspace-counts"><span>{reports.filter((item) => item.reportType === "review").length} reviews</span><span>{reports.filter((item) => item.reportType === "draft").length} drafts</span><span>{reports.filter((item) => item.reportType === "negotiation").length} negotiation briefs</span></div>
        </div>
        <div className="history-controls"><input className="workspace-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search reports" aria-label="Search reports"/><select value={reportType} onChange={(event) => setReportType(event.target.value)} aria-label="Filter by report type"><option value="all">All activity</option><option value="review">Reviews</option><option value="draft">Drafts</option><option value="negotiation">Negotiation briefs</option></select><button type="button" className="secondary-button" onClick={() => void loadReports()} disabled={loading}>Refresh</button></div>
      </div>

      {error && <p className="file-error" role="alert">{error}</p>}
      {loading && <p className="chat-loading">Loading report history…</p>}
      {!loading && filteredReports.length === 0 && (
        <p className="analysis-empty">{reports.length === 0 ? "No workspace activity yet. Save a contract or export a review, draft, or negotiation report while signed in." : "No activity matches these filters."}</p>
      )}

      {filteredReports.length > 0 && (
        <div className="history-list">
          {filteredReports.map((item) => (
            <article className="history-item" key={item.id}>
              <div className="history-item-main">
                <strong>{item.fileName}</strong>
                <span>{item.reportType.toUpperCase()} · {item.jurisdiction} · {item.language === "ar" ? "Arabic" : "English"} · {new Date(item.createdAt).toLocaleString()}</span>
                {item.summary && <p className="history-summary">{item.summary}</p>}
              </div>
              <div className="history-item-actions">
                <button type="button" className="secondary-button" onClick={() => reopenReport(item)}>Download</button>
                <button type="button" className="secondary-button danger-ghost" disabled={busyId === item.id} onClick={() => void deleteReport(item.id)}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
