import { describe, expect, it, vi } from "vitest";
import { OllamaRewriteProvider } from "@/lib/ollama-rewrite-provider";
import type { RewriteInstructions } from "scrypt-rewriter";

const instructions: RewriteInstructions = {
  tone: { name: "scholar", description: "Academic", styleRules: ["precise"], forbiddenMoves: ["change facts"] },
  intensity: 70,
  intensityGuidance: "Rewrite substantially while preserving meaning.",
  constraints: { preserveCitations: true, preserveTerminology: true, maxChangePerSentence: 1, allowFactChange: false },
};

function response(content: unknown, status = 200) {
  return new Response(JSON.stringify({ message: { content } }), { status, headers: { "content-type": "application/json" } });
}

describe("Ollama rewrite provider", () => {
  it("sends the structured rewrite request to the configured local model", async () => {
    let requestInit: RequestInit | undefined;
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      requestInit = init;
      return response(JSON.stringify({ text: "Rewritten.", sentenceCoherence: [true], warnings: [] }));
    });
    const provider = new OllamaRewriteProvider({ baseUrl: "http://ollama:11434/", model: "qwen3:8b", fetch: fetchMock as typeof fetch });

    await expect(provider.rewrite("Original [1].", instructions)).resolves.toEqual({ text: "Rewritten.", sentenceCoherence: [true], warnings: [] });
    expect(fetchMock).toHaveBeenCalledWith("http://ollama:11434/api/chat", expect.objectContaining({ method: "POST" }));
    const request = JSON.parse(String(requestInit?.body));
    expect(request).toMatchObject({ model: "qwen3:8b", stream: false, format: "json" });
    expect(request.messages[1].content).toContain('"preserveCitations":true');
    expect(request.messages[1].content).toContain("Original [1].");
  });

  it("rejects malformed, empty, and structurally invalid model responses", async () => {
    const malformed = new OllamaRewriteProvider({ fetch: vi.fn(async () => response("not json")) as typeof fetch });
    const empty = new OllamaRewriteProvider({ fetch: vi.fn(async () => response("  ")) as typeof fetch });
    const invalid = new OllamaRewriteProvider({ fetch: vi.fn(async () => response(JSON.stringify({ value: "missing text" }))) as typeof fetch });

    await expect(malformed.rewrite("Source.", instructions)).rejects.toThrow("malformed JSON");
    await expect(empty.rewrite("Source.", instructions)).rejects.toThrow("empty rewrite response");
    await expect(invalid.rewrite("Source.", instructions)).rejects.toThrow("did not contain a text string");
  });

  it("reports Ollama HTTP failures", async () => {
    const provider = new OllamaRewriteProvider({ fetch: vi.fn(async () => new Response("model unavailable", { status: 503 })) as typeof fetch });
    await expect(provider.rewrite("Source.", instructions)).rejects.toThrow("Ollama rewrite request failed (503)");
  });
});
