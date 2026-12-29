import { AgentError } from './errors.ts';
import type { TrackingAssets } from './campaignOutput.ts';
import type { TrackingInput } from './campaignInput.ts';

export function validateTracking(input?: TrackingInput): void {
  if (!input) return;
  let url: URL;
  try { url = new URL(input.destinationUrl); } catch {
    throw new AgentError('INVALID_TRACKING', 'Tracking requires an absolute HTTPS destination URL.');
  }
  if (url.protocol !== 'https:' || url.username || url.password || !/^[a-zA-Z0-9_-]{1,100}$/.test(input.campaignId))
    throw new AgentError('INVALID_TRACKING', 'Use an HTTPS URL without credentials and a campaign ID containing letters, digits, underscores or hyphens.');
}

// No model, URL shortener, network request, click collection or invented metrics.
export function buildTracking(platform: string, input?: TrackingInput): TrackingAssets {
  validateTracking(input);
  const utm = { source: platform, medium: 'social', campaign: input?.campaignId ?? '' };
  if (!input) return {
    status: 'needs_configuration', campaignId: '', url: '', utm,
    suggestedEvents: ['campaign_link_click', 'product_view', 'purchase'],
    missingInformation: ['tracking.campaignId', 'tracking.destinationUrl']
  };
  const url = new URL(input.destinationUrl);
  for (const [key, value] of Object.entries(utm)) url.searchParams.set(`utm_${key}`, value);
  return {
    status: 'ready', campaignId: input.campaignId, url: url.toString(), utm,
    suggestedEvents: ['campaign_link_click', 'product_view', 'purchase'], missingInformation: []
  };
}
