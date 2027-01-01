// Synthetic replay only. Shares one transport shape with the generation fixture; no OpenAI/API request.
import { fixtureProvider } from '../../xiaohongshu/fixture-provider.mjs';
export const mode = 'fixture';
export async function transport(request) {
  if (request.stage !== 'social_analysis') return fixtureProvider().complete(request);
  const evidence = request.payload.evidence;
  const post = evidence.find(e => e.kind === 'post');
  const comment = evidence.find(e => e.kind === 'comment' && e.authorRole === 'consumer');
  const observations = [];
  if (post) observations.push({ id: 'hook-1', field: 'hooks', text: '演示候选：先介绍使用场景，再说明礼盒内容。', evidenceIds: [post.evidenceId] });
  if (comment) observations.push({ id: 'question-1', field: 'customer_questions', text: '演示候选：消费者询问礼盒内是否附有卡片。', evidenceIds: [comment.evidenceId] });
  return { observations, limitations: ['人工合成样本与固定重放，不代表真实消费者、模型质量或市场趋势。'] };
}
