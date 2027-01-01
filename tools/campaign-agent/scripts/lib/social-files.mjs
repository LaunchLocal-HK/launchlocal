import { readFile, stat } from 'node:fs/promises';
import { extname } from 'node:path';
import { createSocialAnalysisProvider, readInsights, unavailableInsights, insightFields } from '../../dist/features/agents/campaign/insights.js';

// CSV uses explicit headers and one observation per row. Quoted commas/newlines and "" are supported.
export function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false, closed = false;
  const source = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') { quoted = false; closed = true; }
      else cell += char;
    } else if (char === '"' && !cell && !closed) quoted = true;
    else if (char === ',') { row.push(cell); cell = ''; closed = false; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i++;
      row.push(cell); if (row.some(value => value !== '')) rows.push(row);
      row = []; cell = ''; closed = false;
    } else {
      if (closed || char === '"') throw Error('Malformed CSV quoting.');
      cell += char;
    }
  }
  if (quoted) throw Error('Unclosed CSV quote.');
  if (cell || row.length || closed) { row.push(cell); rows.push(row); }
  return rows;
}

export function normalizeExport(text, format, platform) {
  if (!['xiaohongshu', 'douyin', 'kuaishou'].includes(platform)) throw Error('Unknown platform.');
  if (format === '.json') {
    const doc = JSON.parse(text.replace(/^\uFEFF/, ''));
    // Envelope binds data to a platform. Bare standard insights are explicitly bound by the import command.
    if (doc.platform !== undefined) {
      if (doc.platform !== platform) return unavailableInsights();
      return readInsights(doc.insights);
    }
    return readInsights(doc);
  }
  if (format !== '.csv') throw Error('Expected JSON or CSV.');
  const [headers, ...rows] = parseCsv(text);
  const required = ['platform', 'source', 'captured_at', 'category', 'text', 'confidence'];
  if (!headers || new Set(headers).size !== headers.length || required.some(key => !headers.includes(key))) throw Error('Missing/duplicate CSV headers.');
  const records = rows.map(row => {
    if (row.length !== headers.length) throw Error('Inconsistent CSV row.');
    return Object.fromEntries(headers.map((key, i) => [key, row[i]]));
  }).filter(row => row.platform === platform);
  if (!records.length) return unavailableInsights();
  const first = records[0];
  const result = { ...unavailableInsights(), source: first.source, captured_at: first.captured_at, confidence: first.confidence, available: true };
  for (const record of records) {
    if (!insightFields.includes(record.category) || ['source', 'captured_at', 'confidence'].some(key => record[key] !== first[key]))
      throw Error('Use one source/timestamp/confidence per imported batch and a known category.');
    result[record.category].push(record.text);
  }
  return readInsights(result);
}

export async function readTrialFile(path, platform) {
  try {
    if (!path || (await stat(path)).size > 1024 * 1024) return unavailableInsights();
    return normalizeExport(await readFile(path, 'utf8'), extname(path).toLowerCase(), platform);
  } catch { return unavailableInsights(); }
}
export function socialFromEnvironment(env = process.env, { requestExternal } = {}) {
  const mode = env.SOCIAL_ANALYSIS_MODE || 'trial_file';
  if (!['trial_file', 'external_api'].includes(mode)) throw Error('Unknown SOCIAL_ANALYSIS_MODE.');
  return createSocialAnalysisProvider({
    mode,
    // Fixture is the safe Demo default; actual exports can explicitly opt in to live provenance.
    dataMode: env.SOCIAL_ANALYSIS_DATA_MODE === 'live' ? 'live' : 'fixture',
    readTrial: platform => readTrialFile(env.SOCIAL_ANALYSIS_FILE, platform),
    // Inject only a trusted server-side callback returning standard insights.
    // Environment variables alone still cannot enable HTTP requests.
    requestExternal
  });
}
