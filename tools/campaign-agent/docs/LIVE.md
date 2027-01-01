# 智选达人与 Vercel AI Gateway 联调

使用 Node 24。在仓库根目录运行 npm ci，再到 tools/campaign-agent 运行 npm ci 和 npm run build。以下命令都在该工具目录中运行。更新 TypeScript 后重建 dist。仅在服务端 .env 设置变量。不要提交 .env、.local、原始评论或密钥。

## 先确认模型

填入 OPENAI_API_KEY、OPENAI_BASE_URL=https://ai-gateway.vercel.sh/v1 和 OPENAI_MODEL（有权使用且支持严格结构化输出的 provider/model）。第一条只检查配置，network 为 false 表示未联网。带 --live 的命令会发起真实请求，可能产生费用。check --live 只请求一次，超时上限为 20 秒。正式生成的每个模型阶段仍最多尝试三次。

检查失败时，终端会显示诊断 JSON，包括失败阶段 stage、错误码 code 和排查建议 hint。如果有 HTTP 状态码或可安全显示的上游错误码，也会列出 status 或 providerCode。排查时只需分享这段 JSON，请勿发送 .env 或原始请求。

```sh
npm run live -- check
npm run live -- check --live
npm run live -- campaign examples/xiaohongshu/campaignInput.json --live
```

未绑定报告时只使用商品和 Playbook。campaign 保存 .local 下的独立 JSON，不覆盖 Mock。检查 social 和 outcome。成功生成不代表通过审核。

## 采集、审核与复用

[三平台接口目录](https://zxkol.com/docs/api)使用一把 Key。设置 SOCIAL_ANALYSIS_MODE=external_api、SOCIAL_ANALYSIS_DATA_MODE=live、SOCIAL_ANALYSIS_BASE_URL=https://zxkol.com/api/v1/zxkol、SOCIAL_ANALYSIS_API_KEY。SOCIAL_ANALYSIS_FILE 可留空。默认最多 4 次请求，上限 10 次。SOCIAL_INCLUDE_DETAILS=true 会在同一预算内追加详情查询。热榜可用独立的 createZxkol 调用 trends/list，不自动作为商品趋势。

1. 复制 examples/social/zxkol.manifest.json 到 .local/manifest.json。按实际授权填写 license、permissionEvidence、usableUntil（UTC ISO 时间）及分项 permissions。仅明确获准的项设为 allowed。存储与本地分析许可在取数前检查，外部模型处理和衍生展示分别另行检查。每批用唯一 batchId，按实际填写 tenantId、taskId、category 和 productStory。平台选 xiaohongshu、douyin 或 kuaishou。首次建议 SOCIAL_MAX_REQUESTS=1 只检查搜索。关键词仅使用非敏感商品名。

```sh
npm run live -- collect .local/manifest.json 木梳 --live
```

2. 查看输出目录中的 records.json、selection.json 和 manifest.json。手动核实相关性、隐私、时间、来源和角色，移除无关 ID。评论默认 unknown，有依据时才标为 consumer 用于 FAQ。已核对小红书搜索的嵌套 note 结构，其他平台和评论结构尚待实测，未识别的数据可能被丢弃。没有样本时不要绑定旧报告。将下面的 DIR、BATCH、REPORT 和 REVISION 替换为实际目录或 ID。

```sh
node scripts/social-analysis.mjs import DIR/manifest.json DIR/records.json DIR/selection.json .local/batches
node scripts/social-analysis.mjs review-input BATCH .local/input-review.json
npm run live -- analyze BATCH --live
node scripts/social-analysis.mjs review-result BATCH REPORT .local/decisions.json
npm run live -- pin BATCH REVISION
```

input-review.json 必须包含 reviewer、note 和实际核实后的 privacyChecked、relevanceChecked 两个布尔值。decisions.json 包含 revisionId、reviewer、note、decisions，每条观察都要填 observationId、decision（accepted 或 rejected）、note。参阅 [人工审核说明](SOCIAL_ANALYSIS_HUMAN_REVIEW.md)。pin 离线校验已审核报告，输出五项绑定配置。将它们逐项写入服务端 .env 后再执行 campaign 命令。A/B 复用同一份有效报告，避免重复采买。切换任务前清除旧报告配置。没有可比较的时间窗口时，不输出增长趋势。

## 网站接入

本分支只提供工具目录内的服务端适配器和本地请求处理示例，不注册 Next.js 路由。网站接入、商家隔离、鉴权、限流和预算由 Runtime 负责。请勿将模型密钥或本地报告交给浏览器。

## 木梳全流程联调

先运行 npm run build。以下两条命令都只使用脚本内固定的合成小红书笔记和评论，以模拟 HTTP 响应经过智选达人适配器。样本审核和分析复核仅在此合成示例中模拟，商家审批保持 pending。第一条完全离线，使用固定的合成回复，资料缺失时仅返回澄清问句，不能批准。第二条会产生模型费用，调用已配置的模型做样本分析、brief、平台文案、客服和合规。结果保存在 .local/comb-synthetic-*，通过 provenance 区分真实模型和合成数据。不得作为真实趋势或实际消费者反馈展示。

```sh
node examples/comb-pipeline.mjs
node --env-file=.env examples/comb-pipeline.mjs --live-model
```

真实授权数据沿用上文 collect、import、review-input、analyze、review-result。完成复核后，可用以下命令替代 pin 和 campaign。先在服务端配置 external_api、live 和当前任务对应的 SOCIAL_TENANT_ID、SOCIAL_TASK_ID、SOCIAL_CATEGORY。命令从指定批次读取复核版本，校验完整性和任务范围，不更改 .env。若无可用证据，会在付费生成前终止。结果及证据引用写入 .local/results。普通网站接口仍允许无社媒数据时降级。

```sh
npm run live -- full examples/xiaohongshu/campaignInput.json BATCH REVISION --live
```
