"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

type PlaybookRule = { id: string; title: string; keywords: string[]; preferredTerm: string };
type EvidenceMatch = { text: string; pageNumber: number | null; startOffset: number };

function normalizeWithOffsets(text: string) {
  let normalized = "";
  const offsets: number[] = [];
  for (let offset = 0; offset < text.length;) {
    const codePoint = text.codePointAt(offset)!;
    const character = String.fromCodePoint(codePoint);
    const folded = character.normalize("NFKC").toLocaleLowerCase()
      .replace(/[أإآٱ]/gu, "ا").replace(/ى/gu, "ي").replace(/[\u0640\p{M}]/gu, "");
    for (const item of folded) {
      normalized += item;
      offsets.push(offset);
    }
    offset += character.length;
  }
  return { normalized, offsets };
}

function findEvidence(text: string, keywords: string[]): EvidenceMatch[] {
  const source = normalizeWithOffsets(text);
  const found: EvidenceMatch[] = [];
  for (const keyword of keywords) {
    const target = normalizeWithOffsets(keyword.trim()).normalized;
    if (target.length < 2) continue;
    const index = source.normalized.indexOf(target);
    if (index < 0) continue;
    const start = source.offsets[index] ?? 0;
    const end = (source.offsets[index + target.length] ?? text.length);
    const lineStart = Math.max(text.lastIndexOf("\n", start), text.lastIndexOf(".", start), text.lastIndexOf("؟", start), text.lastIndexOf("!", start)) + 1;
    const stops = [text.indexOf("\n", end), text.indexOf(".", end), text.indexOf("؟", end), text.indexOf("!", end)].filter((point) => point >= 0);
    const lineEnd = stops.length ? Math.min(...stops) + 1 : text.length;
    const markerStart = text.lastIndexOf("[Page ", start);
    const marker = markerStart >= 0 ? /^\[Page\s+(\d+)\]/u.exec(text.slice(markerStart, start)) : null;
    found.push({ text: text.slice(lineStart, lineEnd).trim().slice(0, 500), pageNumber: marker ? Number(marker[1]) : null, startOffset: start });
  }
  return found.filter((match, index) => found.findIndex((item) => item.startOffset === match.startOffset) === index).slice(0, 3);
}

const STORAGE_KEY = "legalmind-personal-playbook-v1";

export function PersonalPlaybook({ text, language }: { text: string; language: "ar" | "en" }) {
  const ar = language === "ar";
  const [rules, setRules] = useState<PlaybookRule[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [title, setTitle] = useState("");
  const [keywords, setKeywords] = useState("");
  const [preferredTerm, setPreferredTerm] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        if (Array.isArray(parsed)) setRules(parsed.filter((rule): rule is PlaybookRule =>
          rule && typeof rule.id === "string" && typeof rule.title === "string" && Array.isArray(rule.keywords) && rule.keywords.every((word: unknown) => typeof word === "string") && typeof rule.preferredTerm === "string"));
      }
    } catch { setError(ar ? "تعذر تحميل دليل التفضيلات المحفوظ في هذا المتصفح." : "Could not load this browser’s saved playbook."); }
    setLoaded(true);
  }, [ar]);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rules)); }
    catch { setError(ar ? "تعذر حفظ دليل التفضيلات في هذا المتصفح." : "Could not save the playbook in this browser."); }
  }, [rules, loaded, ar]);

  const results = useMemo(() => rules.map((rule) => ({ rule, matches: findEvidence(text, rule.keywords) })), [rules, text]);

  function addRule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedKeywords = [...new Set(keywords.split(/[,،;；\n]/u).map((word) => word.trim()).filter((word) => word.length >= 2))].slice(0, 12);
    if (!title.trim() || parsedKeywords.length === 0) {
      setError(ar ? "أدخل اسماً وعبارة واحدة على الأقل للبحث عنها." : "Add a name and at least one phrase to look for."); return;
    }
    setRules((current) => [...current, { id: crypto.randomUUID(), title: title.trim().slice(0, 100), keywords: parsedKeywords, preferredTerm: preferredTerm.trim().slice(0, 1000) }]);
    setTitle(""); setKeywords(""); setPreferredTerm(""); setError("");
  }

  return <details className="personal-playbook" dir={ar ? "rtl" : "ltr"} lang={language}>
    <summary>{ar ? "مراجعة العقد وفق تفضيلاتي" : "Check this contract against my preferences"}</summary>
    <p>{ar ? "أضف معياراً من اختيارك وعبارات للبحث عنها. النتائج تعرض مطابقات نصية فقط وليست تقييماً قانونياً أو حكماً على استيفاء المعيار." : "Add your own criterion and phrases to search for. Results show text matches only; they are not legal judgments or confirmation that a criterion is satisfied."}</p>
    <form className="playbook-form" onSubmit={addRule}>
      <label>{ar ? "اسم المعيار" : "Criterion name"}<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} placeholder={ar ? "مثال: دفعة مقدمة" : "Example: Advance payment"} /></label>
      <label>{ar ? "عبارات للبحث عنها (افصل بينها بفاصلة)" : "Phrases to look for (comma-separated)"}<input value={keywords} onChange={(event) => setKeywords(event.target.value)} maxLength={600} placeholder={ar ? "50%، دفعة مقدمة" : "50%, advance payment"} /></label>
      <label>{ar ? "المصطلح الذي تفضله (اختياري)" : "Your preferred term (optional)"}<textarea rows={2} maxLength={1000} value={preferredTerm} onChange={(event) => setPreferredTerm(event.target.value)} /></label>
      <button className="secondary-button" type="submit">{ar ? "إضافة إلى دليلي" : "Add to my playbook"}</button>
    </form>
    {error && <p role="alert" className="chat-error">{error}</p>}
    {results.length > 0 && <ul className="playbook-results">{results.map(({ rule, matches }) => <li key={rule.id}>
      <div className="playbook-result-heading"><strong>{rule.title}</strong><button className="copy-button" type="button" onClick={() => setRules((current) => current.filter((item) => item.id !== rule.id))}>{ar ? "حذف" : "Remove"}</button></div>
      {rule.preferredTerm && <p><strong>{ar ? "تفضيلي" : "My preference"}:</strong> {rule.preferredTerm}</p>}
      <p><strong>{ar ? "عبارات البحث" : "Search phrases"}:</strong> {rule.keywords.join(" · ")}</p>
      {matches.length ? <><span className="playbook-match-status">{ar ? `عُثر على ${matches.length} مطابقة نصية` : `${matches.length} text match(es) found`}</span>{matches.map((match, index) => <blockquote key={index}>{match.pageNumber !== null && <strong>{ar ? `صفحة ${match.pageNumber}: ` : `Page ${match.pageNumber}: `}{" "}</strong>}{match.text}<small>{ar ? `إزاحة النص ${match.startOffset}` : `Text offset ${match.startOffset}`}</small></blockquote>)}</> : <p className="playbook-no-match">{ar ? "لم تُعثر على العبارات. راجع العقد يدوياً؛ هذا لا يعني أن المعيار غير مستوفى." : "No phrase match found. Review the contract manually; this does not mean the criterion is unmet."}</p>}
    </li>)}</ul>}
    <p className="fact-limit-note">{ar ? "يُحفظ دليل التفضيلات في هذا المتصفح فقط. لا يُرفع إلى الخادم ولا يتضمن نص العقد." : "Your playbook is saved in this browser only. It is not uploaded and does not contain contract text."}</p>
  </details>;
}
