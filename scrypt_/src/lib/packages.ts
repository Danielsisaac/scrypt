import { DegreeLevel, ProjectScope } from "@prisma/client";

export const defaultWordCaps: Record<DegreeLevel, number> = { BACHELORS: 10_000, MASTERS: 20_000, PHD: 45_000 };
export const degreeLabels: Record<DegreeLevel, string> = { BACHELORS: "Bachelor’s", MASTERS: "Master’s", PHD: "PhD" };
export const scopeLabels: Record<ProjectScope, string> = { CHAPTERS_1_2: "Chapters 1–2", FULL_DISSERTATION: "Full dissertation", SELECTED_CHAPTERS: "Selected chapters" };
