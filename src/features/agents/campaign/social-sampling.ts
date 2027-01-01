import type { SocialRecord } from './social-records.js';

export function sampleRecords(rows: SocialRecord[], limit: number) {
  const selected: SocialRecord[] = [];
  const ids = new Set<string>(), texts = new Set<string>();
  let chars = 0;
  for (const row of rows) {
    if (selected.length >= limit) break;
    const text = row.title + '\n' + row.text;
    if (ids.has(row.sourceId) || texts.has(text) || chars + text.length > 95000) continue;
    selected.push(row);
    ids.add(row.sourceId); texts.add(text); chars += text.length;
  }
  return selected;
}
