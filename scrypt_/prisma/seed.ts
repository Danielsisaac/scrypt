import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

const templates = {
  "disease-first": { name: "Disease-first", tags: ["medicine", "health", "physiology", "nursing"], adaptationNotes: "Move from burden and epidemiology to mechanisms, methods, findings, and implications.", mappingRules: { disease: "background", population: "scope", mechanism: "literature review" }, sections: [{ chapter: 1, title: "Introduction", subsections: ["Background to the study", "Problem statement", "Aim and objectives", "Research questions or hypotheses", "Significance", "Scope and limitations"] }, { chapter: 2, title: "Literature Review", subsections: ["Conceptual review", "Theoretical framework", "Empirical review", "Research gap"] }, { chapter: 3, title: "Methodology", subsections: ["Study design", "Population and sampling", "Data collection", "Analysis", "Ethics"] }, { chapter: 4, title: "Results and Discussion", subsections: ["Findings", "Interpretation", "Comparison with prior work"] }, { chapter: 5, title: "Conclusion and Recommendations", subsections: ["Summary", "Conclusion", "Recommendations", "Limitations and future research"] }] },
  "mechanism-first": { name: "Mechanism-first", tags: ["biology", "physiology", "biochemistry", "engineering", "psychology"], adaptationNotes: "Lead with the process or mechanism, then connect outcomes, population, method, and application.", mappingRules: { mechanism: "background", process: "conceptual review", outcome: "research questions" }, sections: [{ chapter: 1, title: "Introduction", subsections: ["Mechanistic context", "Problem statement", "Aim and objectives", "Research questions or hypotheses", "Significance", "Scope and limitations"] }, { chapter: 2, title: "Mechanistic Literature Review", subsections: ["Core concepts", "Mechanistic models", "Empirical evidence", "Unresolved questions"] }, { chapter: 3, title: "Methodology", subsections: ["Design", "Materials or participants", "Procedures", "Analysis", "Ethics"] }, { chapter: 4, title: "Results and Discussion", subsections: ["Results by objective", "Mechanistic interpretation", "Comparison with literature"] }, { chapter: 5, title: "Conclusion", subsections: ["Key findings", "Conclusion", "Implications", "Recommendations"] }] },
  "generic": { name: "Generic five-chapter", tags: ["general", "education", "social sciences", "business", "humanities"], adaptationNotes: "Use a discipline-neutral structure and rename sections to match the project and institutional requirements.", mappingRules: { problem: "introduction", theory: "literature review", method: "methodology" }, sections: [{ chapter: 1, title: "Introduction", subsections: ["Background", "Problem statement", "Aim and objectives", "Research questions or hypotheses", "Significance", "Scope and limitations"] }, { chapter: 2, title: "Literature Review", subsections: ["Conceptual review", "Theoretical framework", "Empirical review", "Research gap"] }, { chapter: 3, title: "Methodology", subsections: ["Research design", "Population and sampling", "Instruments and procedures", "Analysis", "Ethics"] }, { chapter: 4, title: "Findings and Discussion", subsections: ["Findings", "Discussion", "Implications"] }, { chapter: 5, title: "Summary and Conclusion", subsections: ["Summary", "Conclusion", "Recommendations", "Limitations"] }] }
};

async function main() {
  for (const [slug, archetype] of Object.entries(templates)) {
    const { sections, name, tags, adaptationNotes, mappingRules } = archetype;
    await prisma.outlineArchetype.upsert({ where: { slug }, create: { slug, name, disciplineTags: tags, template: { sections }, adaptationNotes, mappingRules }, update: { name, disciplineTags: tags, template: { sections }, adaptationNotes, mappingRules } });
  }
  for (const degree of ["BACHELORS", "MASTERS", "PHD"] as const) {
    const maxWords = degree === "BACHELORS" ? 10000 : degree === "MASTERS" ? 20000 : 45000;
    await prisma.package.upsert({ where: { scope_degree: { scope: "CHAPTERS_1_2", degree } }, create: { name: `${degree} Chapters 1–2`, scope: "CHAPTERS_1_2", degree, maxWords, maxChapters: 2, enabled: false }, update: { maxWords, maxChapters: 2 } });
  }
  for (const [slot, modelName] of [["writer", process.env.OLLAMA_WRITER_MODEL || "qwen3:8b"], ["style", process.env.OLLAMA_STYLE_MODEL || "qwen3:8b"], ["embedding", process.env.OLLAMA_EMBED_MODEL || "nomic-embed-text"]] as const) {
    await prisma.modelSetting.upsert({ where: { slot }, create: { slot, provider: "OLLAMA", modelName, baseUrl: null }, update: {} });
  }
  const styles = ["apa", "mla", "chicago-author-date", "harvard", "vancouver", "ieee"];
  console.log(`Seeded archetypes and disabled package defaults. Citation styles: ${styles.join(", ")}`);
}
main().finally(() => prisma.$disconnect());
