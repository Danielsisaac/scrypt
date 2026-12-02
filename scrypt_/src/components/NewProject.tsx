"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Package = { id: string; name: string; scope: string; degree: string; maxWords: number; maxChapters: number; priceNgnMinor: number | null; priceUsdMinor: number | null };
type Folder = { id: string; name: string };
const degreeWordCaps: Record<string, number> = { BACHELORS: 10_000, MASTERS: 20_000, PHD: 45_000 };

export default function NewProject({ initialFolder = "" }: { initialFolder?: string }) {
  const router = useRouter();
  const [packages, setPackages] = useState<Package[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [discipline, setDiscipline] = useState("");
  const [degree, setDegree] = useState("BACHELORS");
  const [scope, setScope] = useState("CHAPTERS_1_2");
  const [folderId, setFolderId] = useState(initialFolder);
  const [chapters, setChapters] = useState<number[]>([1, 2]);
  const [targetWords, setTargetWords] = useState("");
  const [currency, setCurrency] = useState("NGN");
  const [citationStyle, setCitationStyle] = useState("apa");
  const [minYear, setMinYear] = useState("");
  const [maxYear, setMaxYear] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wordWarning, setWordWarning] = useState(false);

  useEffect(() => {
    Promise.all([fetch("/api/packages").then(r => r.json()), fetch("/api/folders").then(r => r.ok ? r.json() : { folders: [] })])
      .then(([p, f]) => { setPackages(p.packages || []); setFolders(f.folders || []); })
      .catch(() => setError("Could not load project options. Refresh the page and try again."));
  }, []);

  const selectedPackage = packages.find(p => p.scope === scope && p.degree === degree);
  const degreeCap = degreeWordCaps[degree] ?? 10_000;
  const wordMax = scope === "CHAPTERS_1_2"
    ? Math.min(degreeCap, selectedPackage?.maxWords ?? degreeCap)
    : selectedPackage?.maxWords ?? degreeCap;
  const effectiveWords = targetWords === "" ? wordMax : Number(targetWords);
  const valid = title.trim().length >= 2 && topic.trim().length >= 5 && discipline.trim().length >= 2 &&
    Number.isInteger(effectiveWords) && effectiveWords >= 100 && effectiveWords <= wordMax &&
    (scope !== "SELECTED_CHAPTERS" || chapters.length > 0) &&
    (!minYear || (Number(minYear) >= 1800 && Number(minYear) <= 2100)) &&
    (!maxYear || (Number(maxYear) >= 1800 && Number(maxYear) <= 2100)) &&
    (!minYear || !maxYear || Number(minYear) <= Number(maxYear));
  const capText = useMemo(() => wordMax ? `max = ${wordMax.toLocaleString()}` : "Package maximum applies", [wordMax]);

  function warnAtCap() {
    setWordWarning(false);
    requestAnimationFrame(() => setWordWarning(true));
    window.setTimeout(() => setWordWarning(false), 500);
  }

  function updateWords(value: string) {
    if (wordMax && value && Number(value) > wordMax) {
      setTargetWords(String(wordMax));
      warnAtCap();
    } else setTargetWords(value);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || busy) return;
    setBusy(true); setError("");
    const payload = {
      title: title.trim(), topic: topic.trim(), discipline: discipline.trim(), folderId: folderId || undefined,
      packageId: selectedPackage?.id, scope, selectedChapters: scope === "SELECTED_CHAPTERS" ? chapters : [], degree,
      citationStyle, minPublicationYear: minYear ? Number(minYear) : undefined,
      maxPublicationYear: maxYear ? Number(maxYear) : undefined, targetWords: effectiveWords, currency,
    };
    try {
      const response = await fetch("/api/projects", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) { setError(result.error || "Could not create the project."); setBusy(false); return; }
      router.push(`/projects/${result.project.id}`);
    } catch { setError("Could not create the project. Check your connection and try again."); setBusy(false); }
  }

  function toggleChapter(chapter: number) {
    setChapters(current => current.includes(chapter) ? current.filter(n => n !== chapter) : [...current, chapter].sort());
  }

  return <div className="project-panel">
    <div className="app-title"><div><div className="eyebrow">New project</div><h1>Start your research</h1><p>Set up your topic and choose what you need.</p></div></div>
    {error && <div className="message error">{error}</div>}
    <form className="card form" onSubmit={submit}>
      <div className="field"><label htmlFor="project-title">Project title</label><input id="project-title" required minLength={2} maxLength={180} value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Student use of digital libraries" /></div>
      <div className="field"><label htmlFor="project-topic">Research topic</label><textarea id="project-topic" required minLength={5} maxLength={2000} value={topic} onChange={e => setTopic(e.target.value)} placeholder="Describe the research question or topic" /></div>
      <div className="field"><label htmlFor="project-discipline">Discipline</label><input id="project-discipline" required minLength={2} maxLength={120} value={discipline} onChange={e => setDiscipline(e.target.value)} placeholder="e.g. Sociology" /></div>
      <div className="form-row">
        <div className="field"><label htmlFor="project-degree">Degree</label><select id="project-degree" value={degree} onChange={e => { setDegree(e.target.value); setTargetWords(""); }}><option value="BACHELORS">Bachelor's</option><option value="MASTERS">Master's</option><option value="PHD">PhD</option></select></div>
        <div className="field"><label htmlFor="project-scope">Scope</label><select id="project-scope" value={scope} onChange={e => { setScope(e.target.value); setTargetWords(""); }}><option value="CHAPTERS_1_2">Chapters 1-2</option><option value="FULL_DISSERTATION">Full dissertation</option><option value="SELECTED_CHAPTERS">Selected chapters</option></select></div>
      </div>
      {scope === "SELECTED_CHAPTERS" && <fieldset className="field section-card"><legend>Chapters</legend><div className="toolbar">{[1, 2, 3, 4, 5].map(ch => <label className="check-row" key={ch}><input type="checkbox" checked={chapters.includes(ch)} onChange={() => toggleChapter(ch)} />Chapter {ch}</label>)}</div></fieldset>}
      <div className="form-row">
        <div className="field"><label htmlFor="project-folder">Folder</label><select id="project-folder" value={folderId} onChange={e => setFolderId(e.target.value)}><option value="">No folder</option>{folders.map(folder => <option value={folder.id} key={folder.id}>{folder.name}</option>)}</select></div>
        <div className="field"><label htmlFor="project-words">Target word count</label><div className={`word-count-box${wordWarning ? " over-limit" : ""}`}><input id="project-words" type="number" min={100} max={wordMax} required value={targetWords} onChange={e => updateWords(e.target.value)} placeholder="e.g. 8000" /><small className="word-cap">{capText}</small></div></div>
      </div>
      <div className="form-row">
        <div className="field"><label htmlFor="project-currency">Payment currency</label><select id="project-currency" value={currency} onChange={e => setCurrency(e.target.value)}><option value="NGN">Nigerian naira (NGN)</option><option value="USD">US dollar (USD)</option></select></div>
        <div className="field"><label htmlFor="project-citation">Citation style</label><select id="project-citation" value={citationStyle} onChange={e => setCitationStyle(e.target.value)}><option value="apa">APA</option><option value="mla">MLA</option><option value="chicago">Chicago</option><option value="harvard">Harvard</option></select></div>
      </div>
      <div className="form-row"><div className="field"><label htmlFor="min-year">Publication year from <span className="muted">(optional)</span></label><input id="min-year" type="number" min="1800" max="2100" value={minYear} onChange={e => setMinYear(e.target.value)} /></div><div className="field"><label htmlFor="max-year">Publication year to <span className="muted">(optional)</span></label><input id="max-year" type="number" min="1800" max="2100" value={maxYear} onChange={e => setMaxYear(e.target.value)} /></div></div>
      {scope !== "CHAPTERS_1_2" && !selectedPackage && <div className="alert">A payment package for this scope and degree is not configured yet. You can save the project and payment will appear when a package is enabled.</div>}
      <button className={`button${valid ? "" : " disabled"}`} type="submit" disabled={!valid || busy}>{busy ? "Creating project…" : "Continue to payment"}</button>
    </form>
  </div>;
}
