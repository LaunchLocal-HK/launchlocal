// Internal model, validation and playbook types. Public IO is in campaignInput/Output.ts.
import type { NormalizedInput } from './campaignInput.js';

export type JsonSchema = {
  type?: string; properties?: Record<string, JsonSchema>; required?: readonly string[];
  additionalProperties?: boolean; items?: JsonSchema; enum?: readonly unknown[];
  pattern?: string; minLength?: number; maxLength?: number; minItems?: number; maxItems?: number;
  minimum?: number; maximum?: number;
};
export type Rule = {
  id: string; kind: 'non_empty' | 'max_codepoints' | 'forbidden_terms' | 'semantic';
  enabled: boolean; configured: boolean; severity: 'error' | 'warning';
  instruction: string; max?: number; terms?: string[];
};
export type Playbook = {
  id: string; displayName: string; version: string; status: 'draft' | 'ready';
  defaultMarket: string; defaultLocale: string;
  toneGuidelines: string[]; contentPatterns: string[]; culturalNotes: string[];
  approvedExamples: { input: string; output: string; source: string }[];
  avoidExamples: string[]; checklist: Rule[];
};
export type ModelStage = 'brief' | 'platform_copy' | 'customer_replies' | 'compliance';
export type Stage = ModelStage | 'social_fetch' | 'tracking';
export type Audit = {
  checklistResults: { id: string; status: 'pass' | 'fail' | 'not_assessed'; evidence: string; note: string }[];
};
export type CheckResult = {
  id: string; status: 'pass' | 'fail' | 'not_assessed';
  severity: 'error' | 'warning'; evidence: string; note: string;
};
export type Validation = {
  outcome: 'needs_review' | 'blocked'; checks: CheckResult[]; warnings: string[];
};
export type ModelRequest = {
  stage: ModelStage; system: string; payload: unknown; responseSchema: JsonSchema; signal: AbortSignal;
};
export interface LLMProvider {
  readonly mode: 'fixture' | 'live';
  complete(request: ModelRequest): Promise<unknown>;
}
export interface SocialAnalysisProvider {
  readonly mode: LLMProvider['mode'];
  analyze(request: { input: NormalizedInput; signal: AbortSignal }): Promise<unknown>;
}
