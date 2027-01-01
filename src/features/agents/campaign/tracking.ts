import { AgentError } from './errors.js';
import type { TrackingAssets } from './campaignOutput.js';
import type { CampaignVariant, TrackingInput } from './campaignInput.js';

export function validateTracking(input?: TrackingInput): void {
  if (!input) return;
  let url: URL;
  try { url = new URL(input.destinationUrl); } catch {
    throw new AgentError('INVALID_TRACKING', 'Tracking requires an absolute HTTPS destination URL.');
  }
  if (url.protocol !== 'https:' || url.username || url.password || !/^[a-zA-Z0-9_-]{1,100}$/.test(input.campaignId))
    throw new AgentError('INVALID_TRACKING', 'Use an HTTPS URL without credentials and a campaign ID containing letters, digits, underscores or hyphens.');
  if (input.codePrefix !== undefined && !/^[a-zA-Z0-9_-]{1,40}$/.test(input.codePrefix))
    throw new AgentError('INVALID_TRACKING', 'Code prefix must contain 1–40 letters, digits, underscores or hyphens.');
  if (input.assets) {
    let assignedUrl: URL;
    try { assignedUrl = new URL(input.assets.uniqueUrl); } catch {
      throw new AgentError('INVALID_TRACKING', 'Assigned tracking URL must be an absolute HTTPS URL.');
    }
    if (assignedUrl.protocol !== 'https:' || assignedUrl.username || assignedUrl.password
      || input.assets.qrCode !== input.assets.uniqueUrl
      || typeof input.assets.promoCode !== 'string' || !input.assets.promoCode.trim()
      || typeof input.assets.dmKeyword !== 'string' || !input.assets.dmKeyword.trim())
      throw new AgentError('INVALID_TRACKING', 'Assigned assets require an HTTPS URL, identical QR payload and nonempty attribution identifiers.');
  }
}

// No model, URL shortener, network request, click collection or invented metrics.
export function buildTracking(platform: string, input?: TrackingInput, version?: CampaignVariant['version']): TrackingAssets {
  validateTracking(input);
  if (version !== undefined && version !== 'A' && version !== 'B') throw new AgentError('INVALID_TRACKING', 'Unknown campaign variant.');
  const utm = { source: platform, medium: 'social', campaign: input?.campaignId ?? '' };
  if (!input) return {
    status: 'needs_configuration', campaignId: '', url: '', utm,
    uniqueUrl: '', qrCode: '', promoCode: '', dmKeyword: '', utmUrl: '',
    suggestedEvents: ['campaign_link_click', 'product_view', 'purchase'],
    missingInformation: ['tracking.campaignId', 'tracking.destinationUrl']
  };
  const url = new URL(input.destinationUrl);
  for (const [key, value] of Object.entries(utm)) url.searchParams.set(`utm_${key}`, value);
  if (version) url.searchParams.set('utm_content', version);
  // Preserve exact strings used by the current website's approval/attribution checks.
  // UTM metadata remains available separately; it must not silently replace them.
  if (input.assets) return {
    status: 'ready', campaignId: input.campaignId, url: input.assets.uniqueUrl, utm,
    uniqueUrl: input.assets.uniqueUrl, qrCode: input.assets.qrCode,
    promoCode: input.assets.promoCode, dmKeyword: input.assets.dmKeyword,
    utmUrl: url.toString(),
    suggestedEvents: ['campaign_link_click', 'product_view', 'purchase'], missingInformation: []
  };
  // These are attribution identifiers only, not discounts or redeemed coupons.
  const code = [input.codePrefix, input.campaignId, version].filter(Boolean).join('-');
  return {
    status: 'ready', campaignId: input.campaignId, url: url.toString(), utm,
    uniqueUrl: url.toString(), qrCode: url.toString(), promoCode: code, dmKeyword: `咨询-${code}`,
    utmUrl: url.toString(),
    suggestedEvents: ['campaign_link_click', 'product_view', 'purchase'], missingInformation: []
  };
}
