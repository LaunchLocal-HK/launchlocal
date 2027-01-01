import type { CampaignInput, NormalizedInput } from './campaignInput.js';
import type { Playbook } from './types.js';
import { assertSchema, campaignInputSchema } from './schemas.js';
import { AgentError } from './errors.js';

export function normalizeInput(raw: unknown, registry: Record<string, Playbook>): NormalizedInput {
  assertSchema(raw, campaignInputSchema);
  const v = raw as CampaignInput;
  if (!v.productStory.trim()) throw new AgentError('INVALID_INPUT', 'productStory must not be blank.');
  const platform = v.platform;
  if (!Object.hasOwn(registry, platform)) throw new AgentError('UNSUPPORTED_PLATFORM', 'Unsupported platform.');
  const book = registry[platform];
  const market = v.market ?? book.defaultMarket;
  const locale = v.locale ?? book.defaultLocale;
  if (!market.trim() || !locale.trim()) throw new AgentError('INVALID_INPUT', 'market and locale cannot be blank.');
  const facts = v.productFacts ?? [];
  if (v.variant && !v.variant.angle.trim()) throw new AgentError('INVALID_INPUT', 'A/B angle must not be blank.');
  if (v.claimsToAvoid?.some(term => !term.trim())) throw new AgentError('INVALID_INPUT', 'Avoided claims must not be blank.');
  const ids = new Set(['product-story']);
  for (const fact of facts) {
    if (!fact.id.trim() || !fact.text.trim() || ids.has(fact.id))
      throw new AgentError('INVALID_INPUT', 'Fact IDs must be unique; product-story is reserved.');
    ids.add(fact.id);
  }
  return {
    productStory: v.productStory.trim(), platform, market, locale,
    productFacts: [{ id: 'product-story', text: v.productStory.trim() }, ...facts],
    outputProfile: v.outputProfile ?? 'legacy', brandTone: v.brandTone?.trim() ?? '',
    claimsToAvoid: v.claimsToAvoid?.map(term => term.trim()) ?? [], campaignGoal: v.campaignGoal?.trim() ?? '',
    ...(v.variant ? { variant: { version: v.variant.version, angle: v.variant.angle.trim() } } : {})
  };
}

export function assertPlaybook(book: Playbook, expectedId: string): void {
  const bad = () => { throw new AgentError('INVALID_PLAYBOOK', 'Playbook configuration is invalid.', 500); };
  if (!book || book.id !== expectedId || !['draft', 'ready'].includes(book.status)) bad();
  if (!book.version || !book.displayName || !book.defaultLocale || !book.defaultMarket) bad();
  for (const items of [book.toneGuidelines, book.contentPatterns, book.culturalNotes, book.avoidExamples]) {
    if (!Array.isArray(items) || items.some(x => typeof x !== 'string')) bad();
  }
  if (!Array.isArray(book.approvedExamples) || book.approvedExamples.some(x =>
    !x || typeof x.input !== 'string' || typeof x.output !== 'string' || typeof x.source !== 'string')) bad();
  if (!Array.isArray(book.checklist) || !book.checklist.length) return bad();
  const ids = new Set<string>();
  for (const r of book.checklist) {
    if (!r || !r.id || ids.has(r.id) || typeof r.enabled !== 'boolean' || typeof r.configured !== 'boolean'
      || !['non_empty', 'max_codepoints', 'forbidden_terms', 'semantic'].includes(r.kind)
      || !['error', 'warning'].includes(r.severity) || typeof r.instruction !== 'string') bad();
    ids.add(r.id);
    if (!r.enabled) continue;
    if (!r.configured) { if (book.status === 'ready') bad(); continue; }
    if (r.kind === 'semantic' && !r.instruction.trim()) bad();
    if (r.kind === 'max_codepoints' && (!Number.isInteger(r.max) || r.max! < 1)) bad();
    if (r.kind === 'forbidden_terms' && (!r.terms?.length || r.terms.some(t => typeof t !== 'string' || !t.trim()))) bad();
  }
  if (book.status === 'ready' && !book.toneGuidelines.length) bad();
}
