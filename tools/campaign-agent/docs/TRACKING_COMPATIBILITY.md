# 与当前团队追踪结构的最小兼容

核对依据：[Mark PR #10](https://github.com/LaunchLocal-HK/launchlocal/pull/10) 的 `90dbf2a`，以及 [Houlai PR #12](https://github.com/LaunchLocal-HK/launchlocal/pull/12) 的 `7f409c5`。这是固定版本的兼容核对；迁入前应再次核对最新差异。本次只修改本地骨架，没有修改或部署团队网站。

## 差异与处理

Mark 当前 Dashboard 验证 campaign/version 对应的四项 Mock 资产：promoCode 为 `${campaignId}-${version}`，dmKeyword 为 `${campaignId}-咨询${version}`，uniqueUrl 为 `https://example.invalid/c/${encodeURIComponent(campaignId)}/${version}`，qrCode 等于 uniqueUrl。它也验证结果身份与指标，不接受串版资产。

骨架原先自行生成关键词并给链接加 UTM；Houlai 的适配层又用 tracking.url 覆盖网站链接。因此直接拼接这两条流程会破坏 Mark 的严格匹配。新增可选输入 tracking.assets，以原样保留上游分配的资产解决此差异，不将网站 Mock 格式写死进 Agent。

| 输入/用途 | 输出及处理 |
| --- | --- |
| assets.uniqueUrl | 原样返回 tracking.uniqueUrl 和 tracking.url |
| assets.qrCode | 原样返回 tracking.qrCode；输入必须等于 uniqueUrl |
| assets.promoCode / dmKeyword | 原样返回，不追加前缀或版本 |
| destinationUrl + campaignId + 可选variant.version | 单独生成 tracking.utmUrl，不覆盖四项资产 |
| 未传 assets | 保留原有独立生成逻辑；utmUrl 等于 url |
| 未传 tracking | needs_configuration，资产及 utmUrl 为空 |

utmUrl 是保留信息的派生字段，并不代表已注册或正在收集事件。网站仍使用原来的 trackingAssets 四项；不要直接用 utmUrl 替换 uniqueUrl/qrCode。后续如启用该链接，要同时确认分配、注册、审批快照和回报验证的约定。

## Houlai 的最小接入点

在 `src/features/protocol/offline-campaign.ts` 现有 runCampaign 输入中，仅增加 assets 这一项：

```ts
tracking: {
  campaignId: `${seed.campaignId}-${version}`,
  destinationUrl: output.trackingAssets.uniqueUrl,
  assets: output.trackingAssets, // 新增：保留网站已分配的四项值
},
```

当前输出映射使用 tracking.url 填 uniqueUrl/qrCode 可以继续保留。不要用 Agent 内部的版本化 campaignId 覆盖外层 Draft 的基础 campaignId。只有本地骨架更新、适配层未传 assets 时，旧的 URL 差异仍存在。

这一步只解决追踪兼容。完整文案接入还要启用 outputProfile: 'complete'、使用完整 Provider Schema，并映射各项文案与审核信息；参见 [完整输出与 A/B 说明](PACKAGE_COMPLETION_AB.md)。保留 PR #12 为 Next.js 修改的导入后缀和工具构建配置，不整目录覆盖。

## 信息保留与验证范围

五部分 package、新增文案、售后回复、事实引用、审核记录、A/B angle 和来源信息均保留。共享契约只投影所需字段，额外诊断仍留在内部结果；本次没有修改共享 contracts.ts、Playbook 或 Dashboard。

新增六项测试覆盖旧/完整模式与 Mark 校验器快照、响应乱序、资产串版与跨活动拒绝、PR #12 的现有输出映射、非法输入在模型调用前拒绝、输入快照隔离、独立旧模式。校验器参考文件标明源 commit，仅测试使用，不进入生产代码。这些不是团队 Next.js 构建、真实 API 或线上集成验证。

## 发给 Mark 的窄范围同步草稿

Mark，我已按你 PR #10 当前的 A/B 资产校验做了本地兼容：Runtime 传入 uniqueUrl、qrCode、promoCode、dmKeyword，Agent 原样返回；UTM 链接另存 utmUrl，不覆盖你校验的链接。你现有 Dashboard 校验暂时不需要改，串版/跨活动拒绝也保留。Houlai 的适配层需要补一行 assets: output.trackingAssets；我会单独同步给他。

当前 Mock 格式已经明确，不用再选一套。只有进入真实追踪时需要确认：真实链接和归因标识由哪个模块分配/注册，Dashboard 是继续按格式校验，还是核对已批准的资产记录？如果你近期准备改变这部分，请提前告诉我；本次兼容不依赖现在就决定真实追踪方案。

以上为消息草稿，尚未发送。完整素材字段映射找 Houlai；缺少安全改写时的待人工处理状态找 Houlai/Scott，不需要让 Mark 决定 Agent 的五部分生成范围。
