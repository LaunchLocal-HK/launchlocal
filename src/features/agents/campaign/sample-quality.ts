import type { PreparedSocialBatch } from './social-records.js';

// Diagnostics for the reviewed selection. Thresholds are review hints, never market estimates.
export function sampleQuality(p: PreparedSocialBatch) {
  const { evidence, stats, manifest } = p;
  const seen = new Set<string>();
  let repeated = 0, posts = 0, consumers = 0, unknown = 0, undated = 0, olderThan90Days = 0;
  for (const e of evidence) {
    const key = [e.kind,e.title,e.text].join('|').normalize('NFKC').replace(/\s+/gu,'').toLowerCase();
    if (seen.has(key)) repeated++;
    seen.add(key);
    if (e.kind === 'post') posts++;
    if (e.kind === 'comment' && e.authorRole === 'consumer') consumers++;
    if (e.authorRole === 'unknown') unknown++;
    if (!e.publishedAt) undated++;
    else if (Date.parse(manifest.capturedAt)-Date.parse(e.publishedAt) > 90*86400000) olderThan90Days++;
  }
  const hints = [
    seen.size < 5 && '独立文本不足5条，仅作个案参考',
    !posts && '没有帖子，不提取标题结构',
    !consumers && '没有已确认的消费者评论，不提取消费者问题',
    unknown && '存在身份未知的样本',
    undated && '部分样本缺少发布时间',
    olderThan90Days && '部分样本距采集时间超过90天',
    (repeated || stats.duplicates) && '存在重复记录，不据此推断热度',
    !manifest.dataWindow.start && '缺少明确时间窗口'
  ].filter((h): h is string => typeof h === 'string');
  return { selected:evidence.length, distinctTexts:seen.size,
    repeatedTextRatio:evidence.length ? repeated / evidence.length : 0, duplicateSourceIds:stats.duplicates,
    repeatedTexts:repeated, posts, consumerComments:consumers, unknownAuthors:unknown, undated, olderThan90Days,
    relevanceReviewed:p.inputReview.status === 'approved', hints };
}
