import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  project: { id: "project-1" },
  section: { key: "intro", originalContent: "Original sentence.", rewriteCandidates: [] as unknown[], rewriteError: null as string | null },
  candidates: [{ text: "Rewritten sentence.", tone: "scholar", intensity: 80, changeRatio: 0.5, score: 90, flaggedSentences: [], warnings: [] }],
  rewriteText: vi.fn(),
  apply: vi.fn(),
  createExports: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ requireUser: async () => ({ id: "user-1" }), jsonAuthError: () => Response.json({ error: "auth" }, { status: 401 }) }));
vi.mock("@/lib/prisma", () => ({ prisma: {
  project: { findFirst: async () => mocks.project },
  manuscriptSection: { findUnique: async () => mocks.section },
} }));
vi.mock("@/lib/rewriter", () => ({ rewriteText: mocks.rewriteText }));
vi.mock("@/lib/rewrites", () => ({ applySectionCandidate: mocks.apply }));
vi.mock("@/lib/exports", () => ({ createExports: mocks.createExports }));

describe("project rewrite route", () => {
  beforeEach(() => {
    mocks.section = { key: "intro", originalContent: "Original sentence.", rewriteCandidates: [], rewriteError: null };
    mocks.candidates = [{ text: "Rewritten sentence.", tone: "scholar", intensity: 80, changeRatio: 0.5, score: 90, flaggedSentences: [], warnings: [] }];
    mocks.rewriteText.mockReset().mockResolvedValue(mocks.candidates);
    mocks.apply.mockReset().mockImplementation(async (_project, _section, selectedCandidate, candidates) => ({ candidate: candidates[selectedCandidate], candidates, selectedCandidate }));
    mocks.createExports.mockReset().mockResolvedValue({ id: "export-1" });
  });

  it("returns rewritten candidates and activates the top-ranked output", async () => {
    const route = await import("./route");
    const response = await route.POST(new Request("http://local", { method: "POST", body: JSON.stringify({ sectionKey: "intro", tone: "scholar", intensity: 80 }) }), { params: Promise.resolve({ id: "project-1" }) });
    const body = await response.json();
    expect(body.candidates).toHaveLength(1);
    expect(body.candidate.text).toBe("Rewritten sentence.");
    expect(mocks.apply).toHaveBeenCalledWith("project-1", "intro", 0, mocks.candidates, "Original sentence.", "scholar", 80, null);
  });

  it("honors candidate selection and rebuilds the export", async () => {
    mocks.candidates = [mocks.candidates[0], { ...mocks.candidates[0], text: "Alternative sentence." }];
    mocks.section.rewriteCandidates = mocks.candidates;
    const route = await import("./route");
    const response = await route.PATCH(new Request("http://local", { method: "PATCH", body: JSON.stringify({ sectionKey: "intro", selectedCandidate: 1 }) }), { params: Promise.resolve({ id: "project-1" }) });
    expect(response.status).toBe(200);
    expect(mocks.apply).toHaveBeenCalledWith("project-1", "intro", 1, mocks.candidates, undefined, "scholar", 80, null);
    expect(mocks.createExports).toHaveBeenCalledWith("project-1");
  });

  it("falls back to original text with a notice when rewriting fails", async () => {
    mocks.rewriteText.mockRejectedValue(new Error("provider offline"));
    const route = await import("./route");
    const response = await route.POST(new Request("http://local", { method: "POST", body: JSON.stringify({ sectionKey: "intro", tone: "scholar", intensity: 80 }) }), { params: Promise.resolve({ id: "project-1" }) });
    const body = await response.json();
    expect(body.rewriteError).toBe("provider offline");
    expect(body.candidate.text).toBe("Original sentence.");
    expect(body.candidate.warnings).toContain("Original text retained because rewriting failed.");
  });
});
