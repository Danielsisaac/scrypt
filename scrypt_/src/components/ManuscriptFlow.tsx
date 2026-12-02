"use client";

import { useEffect, useState } from "react";
import { BookOpen, Check, FileText, Quote, Search, Sparkles } from "lucide-react";

const stages = [
  { label: "Research", title: "Your sources, in view", note: "3 documents reviewed", icon: Search },
  { label: "Outline", title: "A clear line of thought", note: "Chapter 2 · Literature review", icon: FileText },
  { label: "Draft", title: "Every claim grounded", note: "Evidence linked to your sources", icon: BookOpen },
];

export default function ManuscriptFlow() {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setStage((current) => (current + 1) % stages.length), 3200);
    return () => window.clearInterval(timer);
  }, []);

  const current = stages[stage];
  const Icon = current.icon;

  return <div className="manuscript-visual" aria-label="Scrypt turns research into an evidence-backed manuscript">
    <div className="visual-topline"><span><span className="live-dot"/> YOUR PROJECT</span><span>0{stage + 1} / 0{stages.length}</span></div>
    <div className={`visual-flow stage-${current.label.toLowerCase()}`} key={stage}>
      <div className="flow-source source-one"><span className="source-icon"><Quote size={15}/></span><span><b>Interview notes</b><small>Primary source · 12 pages</small></span><Check size={15} className="source-check"/></div>
      <div className="flow-source source-two"><span className="source-icon book"><BookOpen size={15}/></span><span><b>Journal article</b><small>Verified literature · 2024</small></span><Check size={15} className="source-check"/></div>
      <div className="flow-paper">
        <div className="paper-head"><span className="paper-mark"><Icon size={16}/></span><span className="paper-tag">{current.label}</span><span className="paper-dots">•••</span></div>
        <div className="paper-title">{current.title}</div>
        <div className="paper-rule rule-long"/><div className="paper-rule rule-mid"/>
        <div className="paper-highlight"><span/><div><i/><i/><i/></div></div>
        <div className="paper-rule rule-long"/><div className="paper-rule rule-short"/>
        <div className="paper-citation"><Quote size={12}/> Source linked <span>p. 08</span></div>
      </div>
      <div className="flow-note"><Sparkles size={15}/><span>{current.note}</span></div>
      <div className="flow-connector connector-a"/><div className="flow-connector connector-b"/>
    </div>
    <div className="visual-progress"><div className="progress-label"><span>FROM QUESTION TO MANUSCRIPT</span><b>{current.label}</b></div><div className="progress-track"><span style={{ width: `${(stage + 1) * 33.333}%` }}/></div><div className="stage-labels">{stages.map((item, index) => <span key={item.label} className={stage === index ? "active" : ""}>{item.label}</span>)}</div></div>
    <span className="visual-orbit orbit-one"/><span className="visual-orbit orbit-two"/>
  </div>;
}
