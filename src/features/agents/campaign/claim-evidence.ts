import type { Fact } from './campaignInput.js';
import type { Validation } from './types.js';

// High-specificity patterns only. The semantic judge checks paraphrases and context.
const rules = [
  ['personal_experience', /我(?:自己|亲自)?(?:用了|试了|买了|亲测|实测)|亲测有效|我最近.{0,8}(?:买了|用了)|用完.{0,8}明显/u],
  ['health_promise', /(?:保证|一定|彻底|从此|再也不用担心).{0,10}(?:脱发|生发|治愈)|(?:治疗|根治)脱发|头发明显变多/u],
  ['social_proof', /(?:很多|大量|无数|众多).{0,6}(?:回购|复购|好评)|全网(?:爆火|热卖)|销量第一|好评如潮/u],
  ['craft_origin', /(?:纯手工|全手工|手工打造|手工制作|老师傅.{0,6}制作|亲手制作|原装进口|原产于|非遗传承人)/u],
  ['guaranteed_outcome', /(?:一定|保证|百分百)(?:会)?(?:喜欢|满意|见效)|不满意随时找我们解决/u]
] as const;

export function checkClaimEvidence(result: Validation, text: string, sources: Fact[]) {
  const fragments = text.split(/[。！？!?\n]/u).map(s => s.trim()).filter(Boolean);
  const cited = new Set(sources.flatMap(f => f.text.split(/[。！？!?\n]/u).map(s => s.trim())));
  for (const [id, pattern] of rules) {
    const evidence = fragments.find(s => pattern.test(s.normalize('NFKC').replace(/[\p{Cf}\s]/gu,''))
      && (id === 'personal_experience' || id === 'health_promise' || id === 'guaranteed_outcome' || !cited.has(s)));
    if (!evidence) continue;
    result.checks.push({id:'unsupported_' + id, severity:'error', status:'fail', evidence:evidence.slice(0,20000),
      note:'Unverified or high-risk claim. Verify the evidence and wording before use.'});
    result.outcome = 'blocked';
  }
}
