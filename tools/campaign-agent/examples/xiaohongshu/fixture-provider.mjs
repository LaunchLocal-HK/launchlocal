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
          objective: request.payload.input.campaignGoal || '介绍礼盒产品（演示建议）', audienceHypothesis: '有礼物需求的人群（待验证假设）',
          contentAngle: request.payload.input.variant?.angle || '展示礼盒内容', sourceFactIds: ['product-story'], missingInformation: ['平台playbook为草案，现行规则和真实模型质量待验证']
        };
        case 'platform_copy': {
          const input = request.payload.input;
          if (input.outputProfile !== 'complete') return asset(input.productStory);
          // Handwritten replay only. This demonstrates field wiring, not LLM quality.
          const hook = input.variant ? `本版介绍角度：${input.variant.angle}` : '看看这款木梳礼盒包含什么';
          return {
            hook, caption: `${hook}。${input.productStory}`,
            shortVideoScript: `镜头建议：展示商品与礼盒。口播：${hook}。${input.productStory}`,
            communityPost: `${hook}。${input.productStory} 想了解哪项已确认的商品信息？`,
            landingPageCopy: `商品介绍：${input.productStory}\n本版介绍重点：${input.variant?.angle || '礼盒内容'}。`,
            decodedTradeTerms: [], sourceFactIds: ['product-story'],
            missingInformation: ['库存、配送、售后未提供；术语无可用依据，未生成解释']
          };
        }
        case 'customer_replies': return Object.fromEntries(replyTopics.map(topic => [topic,
          asset(topic === 'price' && request.payload.input.productStory === campaignInput.productStory ? '礼盒款69元，包含梳子、礼盒和寓意卡。' : '')]));
        case 'compliance': return { assets: request.payload.assets.map(({ id }) => ({ id, audit: { checklistResults: [] } })) };
        default: throw Error('Unexpected fixture stage.');
      }
    }
  };
}
