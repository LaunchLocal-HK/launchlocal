import type { Fact } from './campaignInput.js';
import type { ModelStage } from './types.js';
import { AgentError } from './errors.js';

// Conservative quote check for free text. Runtime still owns canonical per-SKU values.
const money = /[¥$€£]|(?:\d|[零一二两三四五六七八九十百千万])\s*(?:元|块|圆|折|港币|人民币|美元)|价格|售价|到手价|原价|特价|优惠价|定价|仅售|\b(?:price|cny|rmb|hkd|usd)\b/iu;
const fulfillment = /库存|现货|预售|售罄|缺货|有货|断货|货号|型号|款号|编码|配送|发货|发出|到货|送达|快递|包邮|运费|免邮|自提|sku|\b(?:stock|shipping|delivery|ships|dispatch)\b/iu;
const quantities = /\d\s*(?:件|套|个|天|小时|日)|[a-z]+[-_]?[0-9]+|\d{2,}/iu;
const clauses = (text: string) => text.split(/[，,。；;！？!?\n]/u).map(part => part.trim()).filter(Boolean);

export function checkFactClaims(value: { sourceFactIds: string[] }, facts: Fact[], stage: ModelStage) {
  const cited = new Set(value.sourceFactIds);
  const quotes = new Set(facts.filter(f => cited.has(f.id)).flatMap(f => clauses(f.text)));
  // Only direct content strings. Nested terms and rewrites have their own references.
  for (const [key, text] of Object.entries(value)) {
    if (typeof text !== 'string' || key === 'ruleId') continue;
    for (const clause of clauses(text)) {
      const normalized = clause.normalize('NFKC').replace(/[\p{Cf}\u200B]/gu, '');
      // In a brief, naming a field in a list is not itself a quote or an offer.
      const checked = stage === 'brief'
        ? normalized.replace(/(^|[、与和(]|介绍|展示|说明|列出)价格(?=$|[、与和)])/gu, '$1')
        : normalized.replace(/^(?:(?:温馨提醒|购买须知|注意)[：:])?(?:材质(?:细节)?、)?(?:尺寸、)?(?:库存|配送|运费|价格)(?:与售后)?(?:政策)?(?:等细节|等信息)?(?:请(?:参见店铺页或)?向客服咨询|未在此处列明)$/u, '');
      if ((money.test(checked) || fulfillment.test(checked) || quantities.test(normalized)) && !quotes.has(clause)
        && !quotes.has(clause.replace(/^(?:口播|旁白|画外音|购买说明|购买信息提示)[：:]\s*/u, '')))
        throw new AgentError('UNSUPPORTED_FACT_CLAIM', 'Protected claim must match a cited merchant fact.', 502, stage);
    }
  }
}
