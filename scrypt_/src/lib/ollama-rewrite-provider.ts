import type { ProviderRewriteResult, RewriteInstructions, RewriteProvider } from "scrypt-rewriter";

const systemPrompt = `You rewrite academic text one sentence at a time. Return only a JSON object matching the requested schema. Preserve the exact number and order of sentences and paragraphs. Preserve facts, numbers, units, names, citations, references, and technical terms. Do not add claims, sources, or details. If a sentence cannot be safely rewritten, return it unchanged and mark its sentenceCoherence value false.`;

export class OllamaRewriteProvider implements RewriteProvider {
  constructor(
    private readonly options: {
      baseUrl?: string;
      model?: string;
      fetch?: typeof globalThis.fetch;
    } = {},
  ) {}

  async rewrite(text: string, instructions: RewriteInstructions): Promise<ProviderRewriteResult> {
    const baseUrl = (this.options.baseUrl ?? process.env.OLLAMA_BASE_URL ?? "http://localhost:11434").replace(/\/$/, "");
    const model = instructions.model ?? this.options.model ?? process.env.OLLAMA_WRITER_MODEL ?? "qwen3:8b";
    const response = await (this.options.fetch ?? globalThis.fetch)(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model,
        stream: false,
        format: "json",
        options: { temperature: 0.2 },
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: JSON.stringify({
              task: "rewrite",
              sourceText: text,
              instructions: {
                tone: instructions.tone,
                intensity: instructions.intensity,
                intensityGuidance: instructions.intensityGuidance,
                constraints: instructions.constraints,
                ...(instructions.styleContract ? { styleContract: instructions.styleContract } : {}),
              },
              responseSchema: {
                text: "string; rewritten text preserving exact sentence and paragraph counts",
                sentenceCoherence: "boolean[]; one per source sentence; false means keep that source sentence",
                paragraphCoherence: "boolean[]; one per source paragraph",
                warnings: "string[]",
              },
            }),
          },
        ],
      }),
      signal: AbortSignal.timeout(180000),
    });

    if (!response.ok) throw new Error(`Ollama rewrite request failed (${response.status}): ${await response.text()}`);
    const payload = await response.json() as { message?: { content?: unknown } };
    const content = payload.message?.content;
    if (typeof content !== "string" || !content.trim()) throw new Error("Ollama returned an empty rewrite response.");

    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new Error("Ollama returned malformed JSON for the rewrite response.");
    }
    if (!parsed || typeof parsed !== "object" || typeof (parsed as Record<string, unknown>).text !== "string") {
      throw new Error("Ollama rewrite response did not contain a text string.");
    }

    const result = parsed as Record<string, unknown>;
    return {
      text: result.text as string,
      ...(Array.isArray(result.sentenceCoherence) ? { sentenceCoherence: result.sentenceCoherence.map(Boolean) } : {}),
      ...(Array.isArray(result.paragraphCoherence) ? { paragraphCoherence: result.paragraphCoherence.map(Boolean) } : {}),
      ...(Array.isArray(result.warnings) ? { warnings: result.warnings.filter((warning): warning is string => typeof warning === "string") } : {}),
    };
  }
}
