declare module "scrypt-rewriter" {
  export const BUILTIN_TONES: string[];
  export interface RewriteCandidate {
    text: string;
    tone: string;
    intensity: number;
    changeRatio: number;
    score: number;
    flaggedSentences: Array<{ index: number; source: string; reason: string }>;
    warnings: string[];
  }
  export interface RewriteInstructions {
    tone: { name: string; description: string; styleRules: string[]; forbiddenMoves: string[] };
    intensity: number;
    intensityGuidance: string;
    constraints: { preserveCitations: boolean; preserveTerminology: boolean; maxChangePerSentence: number; allowFactChange: boolean };
    styleContract?: string;
    model?: string;
  }
  export interface ProviderRewriteResult { text: string; sentenceCoherence?: boolean[]; paragraphCoherence?: boolean[]; warnings?: string[] }
  export interface RewriteProvider { rewrite(text: string, opts: RewriteInstructions): Promise<ProviderRewriteResult> }
  export class TextRewritingEngine {
    constructor(config: { provider: RewriteProvider; model?: string }, registry?: ToneRegistry);
    rewrite(input: { text: string; tone: string; intensity: number; constraints?: { preserveCitations?: boolean; preserveTerminology?: boolean }; n?: number }): Promise<RewriteCandidate[]>;
  }
  export class ToneRegistry {
    static load(directory?: string): Promise<ToneRegistry>;
    list(): Array<{ name: string; description: string; styleRules: string[]; forbiddenMoves: string[] }>;
  }
  export function rankCandidates(candidates: RewriteCandidate[], targetIntensity: number): RewriteCandidate[];
  export function splitSentences(text: string): string[];
}
