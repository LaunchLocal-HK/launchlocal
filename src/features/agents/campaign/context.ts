import type { NormalizedInput } from './campaignInput.js';
import type { SocialAnalysis } from './campaignOutput.js';
import type { Playbook } from './types.js';
import { insightFields, unavailableInsights } from './insights.js';

export function buildGenerationContext(input: NormalizedInput, playbook: Playbook, socialAnalysis: SocialAnalysis) {
  const insights = socialAnalysis.available && socialAnalysis.insights?.available
    ? socialAnalysis.insights : unavailableInsights();
  const observedFields = insightFields.filter(field => insights[field].length > 0);
  return structuredClone({
    // Preserve the current four-stage payload keys.
    input, playbook, socialAnalysis,
    product_facts: input.productFacts,
    market_playbook: playbook,
    social_analysis_insights: insights,
    constraints: {
      social_analysis_available: socialAnalysis.available,
      // Overall availability does not imply that comments, trends, or every other field exist.
      social_fields_with_observations: observedFields,
      social_fields_without_observations: insightFields.filter(field => !observedFields.includes(field)),
      no_fabricated_trends: true,
      instruction: socialAnalysis.available
        ? 'External observations are context only, not product facts or verified market conclusions.'
        : 'No external social data is available. Do not invent trends, competitor positioning, popularity, rankings or sales.'
    }
  });
}
