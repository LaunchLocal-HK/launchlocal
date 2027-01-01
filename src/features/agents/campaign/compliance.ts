import type { Fact } from './campaignInput.js';
import { checkClaimEvidence } from './claim-evidence.js';
import type { Audit, Playbook, Validation } from './types.js';
import type { Compliance, CopyAsset } from './campaignOutput.js';
import { validateText } from './validation.js';

export type AssetAudit = { id: string; audit: Audit; rewrites?: (CopyAsset & { ruleId: string })[] };

// The same deterministic rules apply to originals and proposed rewrites.
export function checkAsset(text: string, book: Playbook, claimsToAvoid: string[], audit: Audit = { checklistResults: [] }, sources: Fact[] = []): Validation {
  const result = validateText(text, book, audit);
  checkClaimEvidence(result, text, sources);
  if (claimsToAvoid.length) {
    const found = claimsToAvoid.filter(term => text.toLocaleLowerCase().includes(term.toLocaleLowerCase()));
    result.checks.push({ id: 'merchant_claims_to_avoid', status: found.length ? 'fail' : 'pass', severity: 'error',
      evidence: '', note: found.length ? 'Merchant-prohibited wording matched.' : 'No merchant-prohibited wording matched.' });
    if (found.length) result.outcome = 'blocked';
  }
  return result;
}

export function buildComplianceFlags(assets: Compliance['assets'], audit: AssetAudit[], book: Playbook, claimsToAvoid: string[], facts: Fact[] = []): Compliance['flags'] {
  return assets.flatMap(asset => asset.validation.checks.filter(check => check.status !== 'pass').map(check => {
    const proposal = audit.find(row => row.id === asset.id)?.rewrites?.find(row => row.ruleId === check.id);
    const review = proposal?.text.trim() ? checkAsset(proposal.text, book, claimsToAvoid, undefined, facts.filter(f => proposal.sourceFactIds.includes(f.id))) : undefined;
    const rejected = !!review && (review.outcome === 'blocked' || !!proposal?.missingInformation.length);
    return {
      assetId: asset.id, rule: check.id,
      riskLevel: check.status === 'not_assessed' || check.severity === 'error'
        ? 'high_requires_native_review' as const : 'medium' as const,
      // No proposal, or one failing deterministic checks, is never a fabricated safe alternative.
      safeRewrite: review && !rejected ? proposal!.text : '',
      sourceFactIds: review && !rejected ? proposal!.sourceFactIds : [],
      rewriteStatus: rejected ? 'blocked' as const : review ? 'needs_review' as const : 'not_provided' as const,
      rewriteChecks: review?.checks ?? []
    };
  }));
}
