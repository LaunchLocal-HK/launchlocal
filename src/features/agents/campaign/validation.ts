import type { Audit, CheckResult, Playbook, Validation } from './types.js';

export function validateText(text: string, book: Playbook, audit: Audit): Validation {
  const warnings: string[] = [];
  if (book.status !== 'ready') warnings.push('Playbook is a draft: platform-specific quality has not been established.');
  const literal = (s: string) => !!s.trim() && text.includes(s);
  const knownRules = new Set(book.checklist.map(r => r.id));
  if (audit.checklistResults.some(r => !knownRules.has(r.id)))
    warnings.push('Unknown model audit IDs were ignored.');

  const checks: CheckResult[] = book.checklist.map(rule => {
    const base = { id: rule.id, severity: rule.severity, evidence: '', note: '' };
    if (!rule.enabled || !rule.configured) return {
      ...base, status: 'not_assessed', note: !rule.enabled ? 'Rule disabled.' : 'Rule is not configured.'
    };
    if (rule.kind === 'non_empty') return { ...base, status: text.trim() ? 'pass' : 'fail', note: 'Presence check only; missing text was not filled.' };
    if (rule.kind === 'max_codepoints') return {
      ...base, status: Array.from(text).length <= rule.max! ? 'pass' : 'fail', note: `Configured maximum: ${rule.max} Unicode code points.`
    };
    if (rule.kind === 'forbidden_terms') {
      const found = rule.terms!.filter(term => {
        const candidate = rule.id === 'restricted_wording' && term === '最' ? text.replaceAll('最近', '') : text;
        return candidate.toLocaleLowerCase().includes(term.toLocaleLowerCase());
      });
      return { ...base, status: found.length ? 'fail' : 'pass', note: found.length ? 'Configured wording matched; review in context.' : 'No configured term matched.' };
    }
    const matches = audit.checklistResults.filter(row => row.id === rule.id);
    if (matches.length !== 1) return { ...base, status: 'not_assessed', note: 'Missing or duplicate semantic audit result.' };
    const row = matches[0];
    if (row.status === 'not_assessed') return { ...base, status: 'not_assessed', note: row.note };
    if (!literal(row.evidence)) return { ...base, status: 'not_assessed', note: 'Audit evidence is absent or not an exact excerpt.' };
    return { ...base, status: row.status, evidence: row.evidence, note: row.note };
  });

  if (checks.some(r => r.status === 'not_assessed')) warnings.push('Some checklist items were not assessed; human review is required.');
  const blocked = checks.some(r => r.severity === 'error' && r.status === 'fail');
  return { outcome: blocked ? 'blocked' : 'needs_review', checks, warnings };
}
