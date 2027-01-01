import { sanitizeSocialText, type SocialRecord, type SocialManifest } from './social-records.js';

type Row = Record<string, unknown>;
function object(value: unknown): value is Row {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function first(row: Row, keys: string[]) {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isSafeInteger(value)) return String(value);
  }
  return '';
}

// Whitelist text only. Unknown response layouts produce no evidence.
export function normalizeZxkol(data: unknown, manifest: SocialManifest, kind: SocialRecord['kind'], parentId = '') {
  const rows = Array.isArray(data) ? data : object(data)
    ? [data.items,data.list,kind === 'comment' ? data.comments : data.posts,data.notes,data.videos].find(Array.isArray) ?? [data] : [];
  const records: SocialRecord[] = [];
  for (const item of rows.slice(0,120)) {
    if (!object(item) || (item.platform && item.platform !== manifest.platform)) continue;
    const row = kind === 'post' && manifest.platform === 'xiaohongshu' && object(item.note) ? item.note : item;
    if (!object(row) || (row.platform && row.platform !== manifest.platform)) continue;
    const post = kind === 'post';
    const sourceId = first(row,post ? ['id','noteId','videoId','aweme_id','note_id','photoId'] : ['id','commentId','comment_id','cid']);
    if (!/^[\w-]{1,64}$/.test(sourceId)) continue;
    const title = post ? sanitizeSocialText(first(row,['title','displayTitle'])).slice(0,2000) : '';
    const text = sanitizeSocialText(first(row,post ? ['text','desc','description','caption','content'] : ['text','content','commentText'])).slice(0,4000);
    if (!title && !text) continue;
    const date = first(row,['publishedAt','publishTime','create_time','timestamp']);
    const ms = /^\d{10}$/.test(date) ? Number(date)*1000 : /^\d{13}$/.test(date) ? Number(date) : Date.parse(date);
    const publishedAt = Number.isFinite(ms) ? new Date(ms).toISOString() : '';
    records.push({sourceId,parentId,title,text,kind,platform:manifest.platform,category:manifest.scope.category,
      publishedAt,authorRole:'unknown'});
  }
  return records;
}
