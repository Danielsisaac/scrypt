import type { RewriteCandidate, TextRewritingEngine, ToneRegistry } from "scrypt-rewriter";
import { loadRewriterPackage } from "@/lib/rewriter-package";
import { OllamaRewriteProvider } from "@/lib/ollama-rewrite-provider";

const fallbackTones = ["scholar", "formal", "technical", "literary", "casual", "journalistic", "neutral"];
let enginePromise: Promise<{ engine: TextRewritingEngine; registry: ToneRegistry }> | undefined;

async function engineAndRegistry() {
  enginePromise ??= (async () => {
    const { TextRewritingEngine, ToneRegistry } = await loadRewriterPackage();
    const registry = await ToneRegistry.load();
    const engine = new TextRewritingEngine({ provider: new OllamaRewriteProvider() });
    return { engine, registry };
  })();
  return enginePromise;
}

export async function listRewriteTones(): Promise<string[]> {
  try {
    const { registry } = await engineAndRegistry();
    const names = registry.list().map(tone => tone.name);
    return names.length ? names : [...fallbackTones];
  } catch {
    return [...fallbackTones];
  }
}

export async function rewriteText(text: string, tone = "scholar", intensity = 80): Promise<RewriteCandidate[]> {
  const { engine, registry } = await engineAndRegistry();
  const packageApi = await loadRewriterPackage();
  const available = registry.list().map(item => item.name);
  const safeTone = available.includes(tone) ? tone : packageApi.BUILTIN_TONES.includes(tone as typeof packageApi.BUILTIN_TONES[number]) ? tone : "scholar";
  const candidates = await engine.rewrite({
    text,
    tone: safeTone,
    intensity: Math.max(0, Math.min(100, Math.round(intensity))),
    constraints: { preserveCitations: true, preserveTerminology: true },
    n: 3,
  });
  return packageApi.rankCandidates(candidates, intensity);
}

export type { RewriteCandidate };
