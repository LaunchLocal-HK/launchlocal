import type { NormalizedInput } from './campaignInput.js';
import type { SocialAnalysis } from './campaignOutput.js';
import type { Playbook } from './types.js';
import { unavailableInsights } from './insights.js';

export function buildGenerationContext(input: NormalizedInput, playbook: Playbook, socialAnalysis: SocialAnalysis) {
  return structuredClone({
    // Preserve the current four-stage payload keys.
    input, playbook, socialAnalysis,
    product_facts: input.productFacts,
    market_playbook: playbook,
    social_analysis_insights: socialAnalysis.insights ?? unavailableInsights(),
    constraints: {
      social_analysis_available: socialAnalysis.available,
      no_fabricated_trends: true,
      instruction: socialAnalysis.available
        ? 'External observations are context only, not product facts or verified market conclusions.'
        : 'No external social data is available. Do not invent trends, competitor positioning, popularity, rankings or sales.'
    }
  });
}
