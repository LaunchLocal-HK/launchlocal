import { readSocialManifest, timestamp, type SocialRecord, type SocialPlatform } from './social-records.js';
import { socialQuery } from './social-query-builder.js';
import { normalizeZxkol } from './zxkol-normalizer.js';
import { sampleRecords } from './social-sampling.js';

type FetchData = (platform:SocialPlatform, action:string, value:string, signal:AbortSignal) => Promise<{data:unknown}>;

export async function collectSocialData(raw:unknown, keyword:string, call:FetchData, options:{
  maxRequests?:number; details?:boolean; signal?:AbortSignal
} = {}) {
  const now = new Date().toISOString();
  const m = readSocialManifest({...raw as object, capturedAt:now});
  if (m.sourceType !== 'authorized_sample' || m.source !== 'zxkol' || m.permissions.localAnalysis !== 'allowed'
    || m.permissions.storage !== 'allowed' || timestamp(m.usableUntil) <= Date.now()) throw Error('Check source permissions and expiry.');
  const budget = options.maxRequests ?? 4;
  if (!Number.isInteger(budget) || budget < 1 || budget > 10) throw Error('Invalid request budget.');
  const signal = options.signal ?? AbortSignal.timeout(30000);
  let requests = 0, failures = 0;
  const query = socialQuery(keyword);
  async function fetchPage(action:string, value:string) {
    signal.throwIfAborted();
    if (requests >= budget) return [];
    requests++;
    try {
      const {data} = await call(m.platform,action,value,signal);
      signal.throwIfAborted();
      const comments = action === 'comments/list';
      return normalizeZxkol(data,m,comments ? 'comment' : 'post',comments ? value : '');
    } catch {
      signal.throwIfAborted();
      failures++;
      return [];
    }
  }
  const posts = sampleRecords(await fetchPage('search',query), 5);
  const comments: SocialRecord[] = [];
  for (const post of posts) {
    if (requests >= budget) break;
    if (options.details) {
      const detail = (await fetchPage('get',post.sourceId)).find(r=>r.sourceId === post.sourceId);
      if (detail) {post.text = detail.text || post.text; post.title = detail.title || post.title;}
    }
    comments.push(...sampleRecords(await fetchPage('comments/list',post.sourceId),15));
  }
  m.capturedAt = new Date().toISOString();
  const records = sampleRecords([...posts,...comments],80);
  return {manifest:m,records,requests,failures,available:records.length > 0};
}
