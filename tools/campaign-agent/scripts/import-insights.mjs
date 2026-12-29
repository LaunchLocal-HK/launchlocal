import { writeFile } from 'node:fs/promises';
import { readTrialFile } from './lib/social-files.mjs';
const [input, platform, destination] = process.argv.slice(2);
if (!input || !destination || !['xiaohongshu', 'douyin', 'kuaishou'].includes(platform)) {
  console.error('Usage: node scripts/import-insights.mjs input.json|csv platform output.json');
  process.exitCode = 1;
} else {
  const insights = await readTrialFile(input, platform);
  // wx prevents silently overwriting an existing export; choose a new destination to re-import.
  await writeFile(destination, JSON.stringify({ platform, insights }, null, 2) + '\n', { flag: 'wx' });
  console.log(insights.available ? 'Imported standard insights (source claims are not independently verified).' : 'Wrote unavailable insights; missing or invalid data was not fabricated.');
}
