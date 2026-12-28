// Offline test data only: no trained agents, real model calls or trend retrieval.
import { readFileSync } from 'node:fs';
import { replyTopics } from '../../dist/features/agents/campaign/campaignOutput.js';
export const campaignInput = JSON.parse(readFileSync(new URL('./campaignInput.json', import.meta.url), 'utf8'));
export function fixtureProvider(overrides = {}) {
  const calls = [];
  const asset = text => ({ text, sourceFactIds: text ? ['product-story'] : [], missingInformation: text ? [] : ['商家尚未提供该项资料'] });
  return {
    mode: 'fixture', calls,
    async complete(request) {
      calls.push(request);
      if (Object.hasOwn(overrides, request.stage)) return structuredClone(overrides[request.stage]);
      switch (request.stage) {
        case 'brief': return {
          objective: '介绍礼盒产品（演示建议）', audienceHypothesis: '有礼物需求的人群（待验证假设）',
          contentAngle: '展示礼盒内容', sourceFactIds: ['product-story'], missingInformation: ['平台playbook为草案，现行规则和真实模型质量待验证']
        };
        case 'platform_copy': return asset(request.payload.input.productStory);
        case 'customer_replies': return Object.fromEntries(replyTopics.map(topic => [topic,
          asset(topic === 'price' ? '礼盒款69元，包含梳子、礼盒和寓意卡。' : '')]));
        case 'compliance': return { assets: request.payload.assets.map(({ id }) => ({ id, audit: { checklistResults: [] } })) };
        default: throw Error('Unexpected fixture stage.');
      }
    }
  };
}
