export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export async function ollamaChat(model: string, messages: ChatMessage[], format: "json" | undefined = "json", onProgress?: (responseCharacters: number) => Promise<void> | void) {
  const setting = ["writer", "style", "embedding"].includes(model) ? await (await import("@/lib/prisma")).prisma.modelSetting.findUnique({ where: { slot: model } }) : null;
  if (setting?.provider && setting.provider !== "OLLAMA") throw new Error(`Provider ${setting.provider} is not enabled in this local-first release.`);
  const baseUrl = setting?.baseUrl || process.env.OLLAMA_BASE_URL || "http://localhost:11434";
  const modelName = setting?.modelName || (model === "writer" ? process.env.OLLAMA_WRITER_MODEL : model === "style" ? process.env.OLLAMA_STYLE_MODEL : model) || "qwen3:8b";
  const configuredTimeout = Number(process.env.OLLAMA_CHAT_TIMEOUT_MS);
  const timeoutMs = Number.isFinite(configuredTimeout) && configuredTimeout > 0 ? configuredTimeout : 900000;
  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: modelName, messages, stream: true, format, think: false, options: { temperature: 0.2 } }), signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error(`Ollama ${model} returned ${response.status}. Start Ollama and pull the configured model.`);
  if (!response.body) throw new Error(`Ollama ${model} returned an empty response stream.`);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  let promptTokens = 0;
  let outputTokens = 0;
  let lastProgressLog = Date.now();
  let lastProgressCallback = Date.now();
  let pendingProgress = Promise.resolve();
  const readEvent = async (line: string) => {
    if (!line.trim()) return;
    let event: { message?: { content?: unknown }; done?: boolean; error?: string; prompt_eval_count?: number; eval_count?: number };
    try { event = JSON.parse(line); } catch { throw new Error(`Ollama ${model} returned malformed streaming JSON.`); }
    if (event.error) throw new Error(`Ollama ${model} failed: ${event.error}`);
    if (typeof event.message?.content === "string") text += event.message.content;
    if (typeof event.prompt_eval_count === "number") promptTokens = event.prompt_eval_count;
    if (typeof event.eval_count === "number") outputTokens = event.eval_count;
    if (Date.now() - lastProgressLog >= 30000) {
      console.info(`Ollama ${modelName} is generating (${text.length} response characters so far).`);
      lastProgressLog = Date.now();
    }
    if (onProgress && text.length && Date.now() - lastProgressCallback >= 10000) {
      lastProgressCallback = Date.now();
      pendingProgress = pendingProgress.then(() => onProgress(text.length));
    }
  };
  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) await readEvent(line);
    if (done) break;
  }
  if (buffer.trim()) await readEvent(buffer);
  await pendingProgress;
  if (!text.trim()) throw new Error(`Ollama ${model} returned no generated text.`);
  return { text, promptTokens, outputTokens };
}
export function parseJson<T>(text: string): T {
  try { return JSON.parse(text) as T; } catch { const match = text.match(/\{[\s\S]*\}/); if (!match) throw new Error("The model did not return valid JSON."); return JSON.parse(match[0]) as T; }
}
export async function ollamaEmbedding(text: string): Promise<number[] | null> {
  const setting = await (await import("@/lib/prisma")).prisma.modelSetting.findUnique({ where: { slot: "embedding" } }).catch(() => null);
  const baseUrl = setting?.baseUrl || process.env.OLLAMA_BASE_URL || "http://localhost:11434";
  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/embed`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: setting?.modelName || process.env.OLLAMA_EMBED_MODEL || "nomic-embed-text", input: text }), signal: AbortSignal.timeout(60000) });
  if (!response.ok) return null; const data = await response.json(); return data.embeddings?.[0] ?? null;
}
