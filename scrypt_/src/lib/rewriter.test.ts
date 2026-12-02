import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  profiles: [{ name: "academic-plus", description: "extra", styleRules: [], forbiddenMoves: [] }],
  registryError: false,
  rewrite: vi.fn(),
}));

vi.mock("@/lib/rewriter-package", () => ({ loadRewriterPackage: async () => ({
  BUILTIN_TONES: ["scholar", "formal", "technical", "literary", "casual", "journalistic", "neutral"],
  TextRewritingEngine: class { rewrite = mocks.rewrite; },
  ToneRegistry: { load: async () => { if (mocks.registryError) throw new Error("registry unavailable"); return { list: () => mocks.profiles }; } },
  rankCandidates: (candidates: unknown[]) => candidates,
}) }));

describe("rewriter adapter", () => {
  beforeEach(() => { vi.resetModules(); mocks.registryError = false; mocks.rewrite.mockReset(); });

  it("uses the tone registry and requested defaults/constraints", async () => {
    mocks.rewrite.mockResolvedValue([{ text: "Rewritten.", tone: "academic-plus", intensity: 80, changeRatio: 0.5, score: 90, flaggedSentences: [], warnings: [] }]);
    const adapter = await import("@/lib/rewriter");
    expect(await adapter.listRewriteTones()).toEqual(["academic-plus"]);
    expect(await adapter.rewriteText("Original.", "academic-plus", 80)).toMatchObject([{ text: "Rewritten." }]);
    expect(mocks.rewrite).toHaveBeenCalledWith(expect.objectContaining({ text: "Original.", tone: "academic-plus", intensity: 80, n: 3, constraints: { preserveCitations: true, preserveTerminology: true } }));
  });

  it("uses the requested fallback tone list if registry loading fails", async () => {
    mocks.registryError = true;
    const adapter = await import("@/lib/rewriter");
    expect(await adapter.listRewriteTones()).toEqual(["scholar", "formal", "technical", "literary", "casual", "journalistic", "neutral"]);
  });
});
