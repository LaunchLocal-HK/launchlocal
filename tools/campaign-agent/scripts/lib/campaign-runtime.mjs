import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createCampaignPost, createAnalyzedSocialProvider, createSocialAnalysisProvider, readAnalysisReport } from '../../dist/features/agents/campaign/index.js';
import { createServerOpenAI } from './openai-transport.mjs';
export async function localSocial(env) {
    const empty = createSocialAnalysisProvider({
        mode: 'external_api'
    });
    if (env.SOCIAL_ANALYSIS_MODE !== 'external_api' || env.SOCIAL_ANALYSIS_DATA_MODE !== 'live' || !env.SOCIAL_REVIEWED_REPORT || !env.SOCIAL_REPORT_SHA256) return empty;
    try {
        const data = await readFile(env.SOCIAL_REVIEWED_REPORT);
        if (data.length > 2097152 || createHash('sha256').update(data).digest('hex') !== env.SOCIAL_REPORT_SHA256) return empty;
        const report = readAnalysisReport(JSON.parse(data.toString('utf8')));
        const { scope, source, sourceType } = report.prepared.manifest;
        if (source !== 'zxkol' || sourceType !== 'authorized_sample' || report.mode !== 'live' || scope.tenantId !== env.SOCIAL_TENANT_ID || scope.taskId !== env.SOCIAL_TASK_ID || scope.category !== env.SOCIAL_CATEGORY) return empty;
        return createAnalyzedSocialProvider({
            report,
            expectedScope: scope,
            mode: 'live'
        });
    } catch  {
        return empty;
    }
}
export async function serveCampaign(request, env, connect = createServerOpenAI) {
    const missing = ()=>Response.json({
            code: 'PROVIDER_NOT_CONFIGURED',
            error: 'Server configuration required.'
        }, {
            status: 503
        });
    if (!env.CAMPAIGN_SERVER_TOKEN?.trim()) return missing();
    const expected = Buffer.from('Bearer ' + env.CAMPAIGN_SERVER_TOKEN.trim());
    const supplied = Buffer.from(request.headers.get('authorization') ?? '');
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return Response.json({
        code: 'UNAUTHORIZED'
    }, {
        status: 401
    });
    try {
        const { llm } = connect(undefined, env);
        return createCampaignPost({
            llm,
            social: await localSocial(env)
        })(request);
    } catch  {
        return missing();
    }
}
