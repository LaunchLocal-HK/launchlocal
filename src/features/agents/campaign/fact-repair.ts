import type { Fact } from './campaignInput.js';
import type { ModelStage } from './types.js';
import { checkFactClaims } from './fact-guard.js';
import { AgentError } from './errors.js';

// Only an independently supplied, explicitly cited merchant fact can authorize a
// correction. Never infer a SKU, strip a condition, or take a value from social text.
const patterns = [
  /^(?:[\p{L}]{1,30}款|售价|价格)\d+(?:\.\d{1,2})?元$/u,
  /^(?:[\p{L}]{1,30}款)?库存\d+(?:件|套|个)$/u,
  /^(?:[\p{L}]{1,30}款)?(?:付款后|下单后)\d+(?:小时|天)内发货$/u
];
const split = /([。！？!?\n])/u;
const number = /\d+(?:\.\d+)?/u;
function replacement(sentence: string, facts: Fact[], ids: string[]) {
  const pattern = patterns.find(p => p.test(sentence));
  if (!pattern) return;
  const shape = sentence.replace(number, '#');
  const candidates = facts.filter(f => ids.includes(f.id) && f.id !== 'product-story'
    && pattern.test(f.text) && f.text.replace(number, '#') === shape);
  if (candidates.length !== 1) return;
  const fact = candidates[0];
  // Limit automatic repairs to a single value in the entire relevant category.
  // Even a second SKU with a different name may change the intended selection.
  const category = pattern === patterns[0] ? /[¥￥$]|\d+(?:\.\d+)?元|售价|价格|折扣/u
    : pattern === patterns[1] ? /库存|售罄|缺货|有货/u : /发货|配送|到货|送达/u;
  if (facts.some(f => f.id !== fact.id && f.text.normalize('NFKC').split(/[，,。；;\n]/u)
      .some(part => category.test(part) && part.trim() !== fact.text))) return;
  return fact.text;
}

export function createFactRepair(facts: Fact[]) {
  let repaired = '';
  function verify<T extends {sourceFactIds: string[]}>(value: T, stage: ModelStage, path: string): T {
    try { checkFactClaims(value, facts, stage); return value; }
    catch (error) {
      if (repaired || stage === 'compliance' || !(error instanceof AgentError) || error.code !== 'UNSUPPORTED_FACT_CLAIM') throw error;
      const copy = structuredClone(value);
      let changed = '';
      for (const [key, raw] of Object.entries<unknown>(value)) {
        if (typeof raw !== 'string' || key === 'ruleId') continue;
        const parts = raw.split(split);
        for (const [i, part] of parts.entries()) {
          const correct = replacement(part.trim(), facts, value.sourceFactIds);
          if (!correct || correct === part.trim()) continue;
          if (changed) throw error;
          parts[i] = part.replace(part.trim(), correct);
          changed = path + '.' + key;
          Object.assign(copy, { [key]: parts.join('') });
        }
      }
      if (!changed) throw error;
      checkFactClaims(copy, facts, stage);
      repaired = changed;
      return copy;
    }
  }
  return { verify, warning: () => repaired ? ['Merchant fact restored in ' + repaired + '. Verify before approval.'] : [] };
}
