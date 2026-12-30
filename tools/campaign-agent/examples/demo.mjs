import { writeFileSync } from 'node:fs';
import { runCampaign } from '../dist/features/agents/campaign/workflow.js';
import { assertSchema, campaignInputSchema, campaignOutputSchema } from '../dist/features/agents/campaign/schemas.js';
import { fixtureProvider, campaignInput } from './xiaohongshu/fixture-provider.mjs';

assertSchema(campaignInput, campaignInputSchema);
const campaignOutput = await runCampaign(campaignInput, { llm: fixtureProvider() });
assertSchema(campaignOutput, campaignOutputSchema);
writeFileSync(new URL('./xiaohongshu/campaignOutput.json', import.meta.url), JSON.stringify(campaignOutput, null, 2) + '\n');

const pkg = campaignOutput.package;
const cell = value => String(value).replaceAll('|', '\\|').replaceAll('\n', '<br>');
const checks = pkg.compliance.assets.flatMap(asset => asset.validation.checks);
const summary = `# 小红书木梳 Demo 阅读摘要

此文件由 npm run demo 从同一份campaignOutput自动生成，是阅读视图，不是另一份模型输出或API契约。完整记录见 [campaignOutput.json](campaignOutput.json)，输入见 [campaignInput.json](campaignInput.json)，来源说明见 [README.md](README.md)。

## 运行状态

- 模式：${campaignOutput.mode}；真实模型请求：0次。
- 状态：${campaignOutput.status}；合规总结果：${pkg.compliance.outcome}。
- 平台/市场/语言：${campaignOutput.platform} / ${campaignOutput.market} / ${campaignOutput.locale}。
- Playbook：${campaignOutput.playbook.version}，${campaignOutput.playbook.status}。
- 社媒分析：${campaignOutput.socialAnalysis.available ? '可用' : '不可用'}；${campaignOutput.socialAnalysis.reason}

## 五部分结果

### 1. 结构化 brief

- 目标：${pkg.brief.objective}
- 受众假设：${pkg.brief.audienceHypothesis}
- 内容角度：${pkg.brief.contentAngle}
- 缺失/待确认：${pkg.brief.missingInformation.join('；') || '无'}

### 2. 平台文案

| 字段 | 内容 |
| --- | --- |
${['hook', 'caption', 'shortVideoScript', 'communityPost', 'landingPageCopy'].map(key => `| ${key} | ${cell(pkg.platformCopy[key] || '（空，待补充）')} |`).join('\n')}

相关术语：${pkg.platformCopy.decodedTradeTerms.map(row => `${row.term}：${row.explanation}`).join('；') || '无相关且有依据的术语，返回空数组。'}

### 3. 客服回复

| 类别 | 正文 | 缺失信息 |
| --- | --- | --- |
${Object.entries(pkg.customerReplies).map(([topic, reply]) => `| ${topic} | ${cell(reply.text || '（空）')} | ${cell(reply.missingInformation.join('；') || '无')} |`).join('\n')}

### 4. 合规报告摘要

| 资产 | 结果 | 检查数 | 未评估数 | 失败项 |
| --- | --- | --- | --- | --- |
${pkg.compliance.assets.map(asset => `| ${asset.id} | ${asset.validation.outcome} | ${asset.validation.checks.length} | ${asset.validation.checks.filter(check => check.status === 'not_assessed').length} | ${asset.validation.checks.filter(check => check.status === 'fail').map(check => check.id).join(', ') || '无'} |`).join('\n')}

共${pkg.compliance.assets.length}份资产报告、${checks.length}条检查记录，其中${checks.filter(check => check.status === 'not_assessed').length}条未评估。程序执行非空、词表与商家禁用表述检查；长度未配置，fixture没有提供真实语义审核。完整JSON保留每一条原句证据、说明和状态。

风险提示${pkg.compliance.flags.length}项；当前fixture没有生成改写建议，safeRewrite为空、rewriteStatus=not_provided，不能解读为风险已解决。

当前${pkg.compliance.outcome}由具体检查结果决定；本例四类客服回复为空，非空检查失败，不能据此推断商品违法。所有内容仍需商家审核。

### 5. 追踪资产

- 状态：${pkg.tracking.status}（仅表示链接配置状态，不代表上线采集）。
- 活动ID：${pkg.tracking.campaignId}
- 示例URL：${pkg.tracking.url}
- QR编码载荷：${pkg.tracking.qrCode}
- 归因码：${pkg.tracking.promoCode}（不代表折扣权益）
- 私信关键词：${pkg.tracking.dmKeyword}
- 建议事件：${pkg.tracking.suggestedEvents.join('、')}

example.com是演示地址，非真实商品页面；标识由程序生成，没有实际点击、订单、兑换或ROI数据。

## 输出为什么这么长

它是1份营销包，完整模式对5种文案和5类客服回复分别审核；有术语解释时也纳入审核。小红书14条playbook规则加上商家禁用表述检查，会形成逐资产的详细记录及风险标记。trace中的毫秒是本地fixture耗时，不是真实模型延迟。
`;
writeFileSync(new URL('./xiaohongshu/summary.md', import.meta.url), summary);
console.log('Wrote one fixture case: examples/xiaohongshu/campaignOutput.json and its summary.md. No real model or social API calls.');
