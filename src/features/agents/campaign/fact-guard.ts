import type { Fact } from './campaignInput.js';
import type { ModelStage } from './types.js';
import { AgentError } from './errors.js';

// Conservative quote check for free text. Runtime still owns canonical per-SKU values.
const money = /[¥$€£]|(?:\d|[零一二两三四五六七八九十百千万])\s*(?:元|块|圆|折|港币|人民币|美元)|价格|售价|到手价|原价|特价|优惠价|定价|仅售|\b(?:price|cny|rmb|hkd|usd)\b/iu;
const fulfillment = /库存|现货|预售|售罄|缺货|有货|断货|货号|型号|款号|编码|配送|发货|发出|到货|送达|快递|包邮|运费|免邮|自提|sku|\b(?:stock|shipping|delivery|ships|dispatch)\b/iu;
const quantities = /\d\s*(?:件|套|个|天|小时|日)|[a-z]+[-_]?[0-9]+|\d{2,}/iu;
// Keep conditions before commas and semicolons with the policy they qualify.
const sentences = (text: string) => text.split(/[。！？!?\n]/u).map(s => s.trim()).filter(Boolean);
const policy = /退[换換货貨款费費差]|[换換][货貨新修]|不退|不[换換]|随时退|随时换|无条件退|无条件换|随时可换|七天包换|无忧退|退回全款|全额返还|只换不修|可退|包退|包[换換]|无理由|無理由|保修|保固|[质質]保|[维維]修|[赔賠][付償偿款]|[包必照全][赔賠]|假一[赔賠]|保价|保價|[补補]差价|售[后後]|正品|保真|官方(?:认证|認證|授权|授權)|品牌授[权權]|(?:全天候|全天|二十四小时)客服|客服全天|客服.{0,5}在线|\b(?:refunds?|returns?|exchanges?|warrant(?:y|ies)|guaranteed?|money[ -]back|after[ -]sales)\b/iu;
const referral = /^(?:(?:温馨提醒|购买须知|注意)[：:])?(?:材质(?:细节)?、)?(?:尺寸、)?(?:库存|配送|运费|价格)(?:与售后)?(?:政策)?(?:等细节|等信息)?(?:请(?:参见店铺页或)?向客服咨询|未在此处列明)$/u;
const clarification = /^(?:请问您想了解哪种售后情况|(?:售后|退换货|退款|保修)(?:政策|信息|详情)?(?:请向客服咨询|需向商家核实|待商家确认)|请问您想了解(?:退换货|退款|保修|售后)(?:政策|流程|详情)?吗)$/u;
const clauses = (text: string) => text.split(/[，,。；;！？!?\n]/u).map(part => part.trim()).filter(Boolean);

export function checkFactClaims(value: { sourceFactIds: string[] }, facts: Fact[], stage: ModelStage) {
  const cited = new Set(value.sourceFactIds);
  const sources = facts.filter(f => cited.has(f.id));
  const quotes = new Set(sources.flatMap(f => clauses(f.text)));
  const policyQuotes = new Set(sources.flatMap(f => sentences(f.text)));
  // Only direct content strings. Nested terms and rewrites have their own references.
  for (const [key, text] of Object.entries(value)) {
    if (typeof text !== 'string' || key === 'ruleId') continue;
    for (const sentence of sentences(text)) {
      const normalized = sentence.normalize('NFKC');
      const compact = normalized.replace(/[\p{Cf}\s]/gu, '');
      if ((policy.test(compact) || policy.test(normalized)) && !clarification.test(compact)
        && !referral.test(normalized.replace(/,请以店铺信息为准并咨询客服$/u, ''))
        && !policyQuotes.has(sentence) && !policyQuotes.has(sentence.replace(/^(?:口播|旁白|画外音)[：:]\s*/u, '')))
        throw new AgentError('UNSUPPORTED_FACT_CLAIM', 'Policy must preserve the complete cited merchant sentence.', 502, stage);
    }
    for (const clause of clauses(text)) {
      const normalized = clause.normalize('NFKC').replace(/[\p{Cf}\u200B]/gu, '');
      // In a brief, naming a field in a list is not itself a quote or an offer.
      const checked = stage === 'brief'
        ? normalized.replace(/(^|[、与和(]|介绍|展示|说明|列出)价格(?=$|[、与和)])/gu, '$1')
        : normalized.replace(referral, '');
      if ((money.test(checked) || fulfillment.test(checked) || quantities.test(normalized)) && !quotes.has(clause)
        && !quotes.has(clause.replace(/^(?:口播|旁白|画外音|购买说明|购买信息提示)[：:]\s*/u, '')))
        throw new AgentError('UNSUPPORTED_FACT_CLAIM', 'Protected claim must match a cited merchant fact.', 502, stage);
    }
  }
}
