import type { CampaignOutput } from './campaignOutput.js';
import { AgentError } from './errors.js';

export type SellerApproval = { status: 'pending' | 'approved' | 'rejected'; reviewedAt: string; note: string };
export function pendingApproval(): SellerApproval { return { status: 'pending', reviewedAt: '', note: '' }; }
// Called by trusted server-side code after an actual seller decision, never by the LLM.
export function decideApproval(output: CampaignOutput, decision: 'approved' | 'rejected', note: string): SellerApproval {
  if (!['approved', 'rejected'].includes(decision) || !note.trim() || note.length > 4000)
    throw new AgentError('INVALID_APPROVAL', 'An explicit seller decision and review note are required.');
  if (decision === 'approved' && (output.package.compliance.outcome === 'blocked'
    || Object.values(output.package.customerReplies).some(reply => reply.missingInformation.length)))
    throw new AgentError('APPROVAL_BLOCKED', 'Resolve blocked content and missing reply details and rerun checks before approval.', 409);
  return { status: decision, reviewedAt: new Date().toISOString(), note };
}
