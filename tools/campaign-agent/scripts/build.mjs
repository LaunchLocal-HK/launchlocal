import { createRequire } from 'node:module';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const check = process.argv.includes('--check');
const source = resolve(root, '../../src/features/agents');
for (const file of ['campaign/workflow.ts', 'playbooks/index.ts']) {
  if (!existsSync(join(source, file))) throw Error('Missing Agent source. Place tools/campaign-agent beside repository src/, with PR #9 source present.');
}
// Uses the team's installed TypeScript; no second dependency installation required.
const cli = process.env.TYPESCRIPT_CLI || resolve(dirname(require.resolve('typescript/package.json')), 'bin/tsc');
if (!check) rmSync(join(root, 'dist'), { recursive: true, force: true });
const result = spawnSync(process.execPath, [cli, '--project', join(root, 'tsconfig.json'), '--noEmitOnError', ...(check ? ['--noEmit'] : [])], { cwd: root, stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
if (!process.exitCode) console.log(check ? 'Agent typecheck passed.' : 'Agent build passed.');
