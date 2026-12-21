import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/errors";
import { DEFAULT_API_BASE_URL } from "../api/createClient";
import { UploadPanel } from "../components/UploadPanel";
import { ErrorState, Loading } from "../components/StatusViews";
import { useI18n } from "../i18n/I18nProvider";
import { useAsync } from "../state/useAsync";

type Edition = { id: string; filename: string; candidate_count: number };
type Candidate = { id: string; page: number; source_pages?: number[]; continued_on?: number | null; headline: string };
function sourcePages(a: Candidate, hi: boolean) {
  const pages = a.source_pages ?? [a.page];
  const label = hi ? "PDF पृष्ठ" : pages.length > 1 ? "PDF pages" : "PDF page";
  const next = a.continued_on ? (hi ? " · आगे मुद्रित पृष्ठ " : " · Continues on printed page ") + a.continued_on : "";
  return label + " " + pages.join(", ") + next;
}

type EditionDetail = { id: string; filename: string; candidates: Candidate[]; excluded_advertisements: number };
type Article = Candidate & { edition_id: string; filename: string; text: string; review_required: boolean };

async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  const base = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, "");
  let response: Response;
  try {
    response = await fetch(`${base}/real${path}`, { signal });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new ApiError({ code: "network_error", message: "Could not reach the server", retryable: true });
  }
  if (!response.ok) throw new ApiError({ code: response.status === 404 ? "not_found" : "http_error", message: `Request failed (${response.status})`, retryable: response.status >= 500 });
  return response.json() as Promise<T>;
}

export function RealHome() {
  const { lang } = useI18n();
  const { state, reload } = useAsync((signal) => get<{items: Edition[]}>("/editions", signal), []);
  const hi = lang === "hi";
  return <>
    <h1>{hi ? "आपके समाचार पत्र" : "Your newspapers"}</h1>
    <p className="notice">{hi ? "वास्तविक PDF से निकाला गया पाठ। हर लेख पर AI अभ्यास उपलब्ध है। नोट्स और पुनरावृत्ति अभी उपलब्ध नहीं हैं।" : "Text extracted from real PDFs. AI practice is available on each extracted article. Study notes and revision are not available yet."}</p>
    <UploadPanel />
    <section className="card">
      <h2>{hi ? "पहले अपलोड किए गए" : "Previous uploads"}</h2>
      {state.status === "loading" && <Loading />}
      {state.status === "error" && <ErrorState error={state.error} onRetry={reload} />}
      {state.status === "ready" && (state.data.items.length === 0
        ? <p>{hi ? "अभी कोई समाचार पत्र नहीं है।" : "No newspapers uploaded yet."}</p>
        : <ul className="plain-list">{state.data.items.map((e) => <li key={e.id} className="row-between">
          <span><strong>{e.filename}</strong> · {e.candidate_count} {hi ? "संभावित लेख" : "article candidates"}</span>
          <Link className="btn" to={`/edition/${encodeURIComponent(e.id)}`}>{hi ? "खोलें" : "Open"}</Link>
        </li>)}</ul>)}
    </section>
  </>;
}

export function RealEdition() {
  const { editionId = "" } = useParams();
  const { lang } = useI18n();
  const { state, reload } = useAsync((signal) => get<EditionDetail>(`/editions/${encodeURIComponent(editionId)}`, signal), [editionId]);
  const hi = lang === "hi";
  return <>
    <p><Link to="/">← {hi ? "समाचार पत्र" : "Newspapers"}</Link></p>
    {state.status === "loading" && <Loading />}
    {state.status === "error" && <ErrorState error={state.error} onRetry={reload} />}
    {state.status === "ready" && <>
      <h1>{state.data.filename}</h1>
      <p className="notice">{hi ? "ये संभावित लेख हैं। लेखों में त्रुटियाँ, विज्ञापन या मिला हुआ पाठ हो सकता है। मूल PDF से जाँचें।" : "These are article candidates. They may contain errors, ads or mixed text. Check against the original PDF."}</p>
      <p>{state.data.candidates.length} {hi ? "संभावित लेख" : "article candidates"} · {state.data.excluded_advertisements} {hi ? "संभावित विज्ञापन छिपाए गए" : "possible ads hidden"}</p>
      {state.data.candidates.length === 0 ? <p>{hi ? "कोई संभावित लेख नहीं मिला।" : "No article candidates found."}</p> :
        <ol className="headline-list">{state.data.candidates.map((a) => <li className="headline card" key={a.id}>
          <div className="headline-body"><h2 className="headline-title"><Link to={`/article/${encodeURIComponent(a.id)}`}>{a.headline}</Link></h2>
            <p className="muted small">{sourcePages(a, hi)}</p></div>
        </li>)}</ol>}
    </>}
  </>;
}

type Practice = { mcqs: { question: string; options: string[]; answer: number; explanation: string }[]; mains: string[]; model: string };

export function ArticlePractice({ articleId, hi, source = "article" }: { articleId: string; hi: boolean; source?: "article" | "pyq" }) {
  const [data, setData] = useState<Practice | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [shown, setShown] = useState<number[]>([]);
  async function generate() {
    setLoading(true); setMessage(""); setData(null); setShown([]);
    const base = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, "");
    try {
      const res = await fetch(base + (source === "pyq" ? "/pyqs/" : "/real/articles/") + encodeURIComponent(articleId) + "/practice?language=" + (hi ? "hi" : "en"), { method: "POST" });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error?.message || "Generation failed. Please try again.");
      setData(body as Practice);
    } catch (e) { setMessage(e instanceof Error ? e.message : "Could not reach the backend."); }
    finally { setLoading(false); }
  }
  return <section className="card">
    <h2>{hi ? "AI अभ्यास प्रश्न" : "AI practice questions"}</h2>
    <p>{hi ? "ये AI द्वारा बनाए गए प्रश्न हैं। उत्तर स्रोत से जाँचें।" : "AI-generated practice, not past UPSC questions. Check answers against reliable sources."}</p>
    <button className="btn btn-primary" onClick={generate} disabled={loading}>{loading ? (hi ? "प्रश्न बन रहे हैं…" : "Generating questions…") : (hi ? "प्रश्न बनाएँ" : "Generate questions")}</button>
    {message && <p role="alert">{message}</p>}
    {data && <><h3>Prelims MCQs</h3>{data.mcqs.map((q, i) => <div key={i}>
      <h4>{i + 1}. {q.question}</h4><ol type="a">{q.options.map((o, j) => <li key={j}>{o}</li>)}</ol>
      <button className="btn" onClick={() => setShown(old => old.includes(i) ? old.filter(x => x !== i) : [...old, i])}>{shown.includes(i) ? "Hide answer" : "Show answer"}</button>
      {shown.includes(i) && <p><strong>{String.fromCharCode(65 + q.answer)}. {q.options[q.answer]}</strong> — {q.explanation}</p>}
    </div>)}<h3>Mains questions</h3><ol>{data.mains.map((q, i) => <li key={i}>{q}</li>)}</ol><p className="muted small">Model: {data.model}</p></>}
  </section>;
}

export function RealArticle() {
  const { articleId = "" } = useParams();
  const { lang } = useI18n();
  const { state, reload } = useAsync((signal) => get<Article>(`/articles/${encodeURIComponent(articleId)}`, signal), [articleId]);
  const hi = lang === "hi";
  return <>
    {state.status === "loading" && <Loading />}
    {state.status === "error" && <ErrorState error={state.error} onRetry={reload} />}
    {state.status === "ready" && <>
      <p><Link to={`/edition/${encodeURIComponent(state.data.edition_id)}`}>← {hi ? "संभावित लेख" : "Article candidates"}</Link></p>
      <h1>{state.data.headline}</h1>
      <p className="muted">{state.data.filename} · {sourcePages(state.data, hi)}</p>
      <p className="notice">{hi ? "निकाला गया पाठ जाँचें। इसमें त्रुटियाँ या दूसरे लेख का पाठ हो सकता है।" : "Review this extracted text. It may contain errors or text from another article."}</p>
      <section className="card"><h2>{hi ? "निकाला गया पाठ" : "Extracted text"}</h2><p style={{whiteSpace: "pre-wrap"}}>{state.data.text}</p></section>
      <ArticlePractice key={articleId} articleId={articleId} hi={hi} />
    </>}
  </>;
}
