import type { Playbook } from '../campaign/types.js';
import { assertPlaybook } from '../campaign/input.js';
import { AgentError } from '../campaign/errors.js';
import { playbooks } from './index.js';

// Current project uses TS objects, not YAML. Retain that source and fill absent fields only.
export function loadPlaybook(platform: string, registry: Record<string, Partial<Playbook>> = playbooks): Playbook {
  if (!Object.hasOwn(registry, platform)) throw new AgentError('UNSUPPORTED_PLATFORM', 'Unsupported platform.');
  const source = registry[platform];
  const defaults: Playbook = {
    id: platform, displayName: platform, version: 'unversioned-draft', status: 'draft',
    defaultMarket: 'CN', defaultLocale: 'zh-CN', toneGuidelines: [], contentPatterns: [], culturalNotes: [],
    approvedExamples: [], avoidExamples: [], checklist: [
      { id: 'text_present', kind: 'non_empty', enabled: true, configured: true, severity: 'error', instruction: 'Missing text must not be invented.' },
      { id: 'fact_consistency', kind: 'semantic', enabled: true, configured: true, severity: 'error', instruction: 'Check product claims against merchant facts; use literal evidence or mark not_assessed.' }
    ]
  };
  const book = { ...defaults };
  for (const key of Object.keys(defaults) as (keyof Playbook)[]) {
    if (source[key] !== undefined) Object.assign(book, { [key]: structuredClone(source[key]) });
  }
  assertPlaybook(book, platform);
  return book;
}
