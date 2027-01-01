# 五部分完整输出与 A/B 接入说明

本次只修改独立 agent-skeleton，没有修改团队 repo、已合并 PR #9 或 Houlai 的 PR #12，没有推送代码、部署或接入真实 API。

## 启用新增内容

```ts
const output = await runCampaign({
  ...merchantInput,
  outputProfile: 'complete',
  campaignGoal: '介绍商品并帮助用户了解购买条件',
  brandTone: '亲切、具体',
  claimsToAvoid: ['保证防脱发'],
}, { llm: provider });
```

完整模式的 platform_copy 阶段一次返回 hook、caption、shortVideoScript、communityPost、landingPageCopy、decodedTradeTerms、sourceFactIds、missingInformation。五种文字分别生成，不复制一段caption填所有字段。无相关且有依据的术语时数组为空；缺失商品资料时记录缺失项，不虚构库存、价格或政策。每项术语也带事实引用。

最终仍是 brief / platformCopy / customerReplies / compliance / tracking 五部分。`platformCopy.text`始终等于caption，继续支持旧调用者。类型结构完整不表示每个事实都齐全：缺文案会被非空校验阻挡，缺商家信息仍要补充。

## 旧接入兼容性

- 不传outputProfile，或显式传legacy，沿用旧Provider返回{text,sourceFactIds,missingInformation}的约定；只有caption有内容，其余新文案字段为空，附明确缺失提示。
- complete模式必须返回完整新Schema；不能把旧Provider接进去后默默复制/编造缺失内容。
- PR #12已有的platformCopy.text、customerReplies及tracking.url字段保留。测试使用与旧接入相同的单文案Provider形状验证；没有在团队Next.js项目重新验证其完整部署。
- 新Schema产物为本版本输出；以前保存的旧campaignOutput或Memory记录不应直接按新Schema冒充有效。保留历史记录，按新代码重跑示例；没有执行历史存储迁移。
- 仍使用.js本地导入约定。PR #12针对Next.js已调整的导入路径，不应在迁入时被整个旧文件夹覆盖。

## A/B：外层组织，内部理解角度

```ts
const base = { ...merchantInput, outputProfile: 'complete' as const };
const variants = [
  { version: 'A' as const, angle: '先介绍已有事实支持的商品图案，再说包含物' },
  { version: 'B' as const, angle: '先介绍包含物，再展示已有事实支持的细节' },
];
// 外层Runtime决定顺序/并发、费用和请求取消；传入同一个请求signal。
const outputs = await Promise.all(variants.map(variant =>
  runCampaign({ ...structuredClone(base), variant }, { llm: provider }, signal)
));
```

单次runCampaign仍返回一个package，单版本调用不受影响。version只用于身份和归因，angle才是创作方向；不能把A固定为自用或B固定为送礼。基础商品事实、价格、配送和售后保持一致，不允许为制造差异捏造资料。

两版可用同一模型。每版默认3次内容生成+1次可选审核；两版最多8个工作流模型阶段，不含失败重试。关闭judge时共6个。社媒分析仍按每次runCampaign查询一次，外层如需共享/缓存应在Provider或Runtime实现。本次没有改成全局共享状态。

网站接入时优先传入`tracking.assets`：Runtime分配四项资产，Agent原样返回，`tracking.url`保持原链接，UTM派生链接单独放在`tracking.utmUrl`，避免破坏Mark PR #10的严格匹配。Houlai PR #12只需在现有tracking输入中增加`assets: output.trackingAssets`即可启用此兼容路径，已有版本化campaignId无需重命名。

独立使用、不传assets时，仍由基础tracking.campaignId与variant.version生成不同utm_content、promoCode和dmKeyword，utmUrl等于url。调用方负责唯一身份分配；Agent不判断传入资产属于哪个campaign/version，Mark现有归属校验必须保留。详见[追踪兼容说明](TRACKING_COMPATIBILITY.md)。

`promoCode`是确定性的归因标识，不代表折扣、优惠资格或已在电商平台创建优惠券；实际兑换需业务模块实现。无tracking配置时所有资产为空并标needs_configuration，不生成假地址。

运行 `npm run demo:ab`，输出`.local/demo-ab/A.json`与`B.json`；外层按当前团队Mock格式分配资产，验证原值保留和独立UTM链接。都是手写fixture，演示数据流与身份隔离，不证明真实模型一定能写出充分差异。真实接入后还需检查角度遵循、差异质量及A/B素材的一致性。

## 审核与改写

所有五种文案、五类回复、术语解释都进入审核。先执行程序预检，再把预检结果和原文字送给可选judge；最多30条资产（5文案+5回复+20术语），不再只有旧版6条上限。

compliance.flags提供assetId、rule、riskLevel、safeRewrite、sourceFactIds、rewriteStatus、rewriteChecks。fail/error与not_assessed映射为high_requires_native_review；warning失败映射为medium。没有把not_assessed映射为通过。

judge可在资产行的rewrites中返回{ruleId,text,sourceFactIds,missingInformation}。未知事实引用、重复/未知规则ID会被拒绝；改写重新检查程序规则和claimsToAvoid。阻挡或缺资料的建议不暴露为safeRewrite。合格建议仍标needs_review，语义检查明确未评估，不能当作法律保证。原始文案保持不变，原错误仍然阻挡；采用改写后需重新运行审核/人工审批。

没有建议、关闭judge或未能验证时，safeRewrite为空且rewriteStatus=not_provided。团队现有isDraft要求每个flag的safeRewrite非空，因此完整结果不能直接替换Mock后宣称网站已兼容：Houlai/Scott需要支持“待人工修改”的状态，或在进入可用草稿前要求补齐。不能填伪造的安全改写来绕过网页校验。

## 与 PR #5 / PR #12 的字段映射

| 共享契约 | 新package对应字段 |
| --- | --- |
| hook/caption/shortVideoScript/communityPost/landingPageCopy | platformCopy同名字段 |
| decodedTradeTerms | platformCopy.decodedTradeTerms；投影term/explanation，内部保留sourceFactIds |
| dmReplyTemplates四类 | customerReplies四类的text；afterSales保留在额外审核数据中 |
| complianceFlags | compliance.flags投影rule/riskLevel/safeRewrite，内部诊断另外保留 |
| trackingAssets四项 | tracking.uniqueUrl/qrCode/promoCode/dmKeyword |

PR #12仍需将原Mock字段替换为上述真实输出，传入outputProfile、variant、品牌语气和禁用说法；不能继续使用brief.contentAngle充当对外hook，不能把库存/配送从Mock回复当作生产事实。shared CampaignInput的price由适配层转为有ID的事实，trendBriefId的资料检索继续由外部分析适配器负责。本地类型与团队类型不是直接可互换的同名类型。

## 改动文件

- `src/features/agents/campaign/campaignInput.ts`、`input.ts`：新增输出模式、目标、语气、禁用表述和A/B方向。
- `campaignOutput.ts`、`schemas.ts`：完整素材、风险建议、追踪字段和Schema。
- `workflow.ts`、`prompts.ts`：兼容旧Provider、完整生成、逐资产审核、角度传递。
- **新增** `compliance.ts`：程序预检、风险等级、改写建议复核。
- `tracking.ts`、`index.ts`：版本归因、上游已分配资产透传与独立utmUrl；对应输入、输出和Schema同步更新。
- **新增** `tests/tracking-compatibility.test.mjs`、`tests/fixtures/mark-report.reference.ts`：用PR #10固定版本的校验逻辑验证旧/完整模式，并验证PR #12现有输出映射。
- 三个平台playbook及对应`docs/playbooks/*.md`：同步完整输出说明，完整输出扩展时版本升为0.3.0-source-draft；后续四份原文完整性复核更新为0.3.1-source-draft；未声称规则已正式核实。
- **新增** `examples/ab-demo.mjs`；更新小红书输入、fixture、Demo脚本和生成结果。
- **新增** `tests/complete-package.test.mjs`；原有provider测试更新playbook版本断言。
- `scripts/export-schemas.mjs`与`schemas/`：重新导出8份Schema，copy.schema.json现在描述complete阶段。legacy阶段Schema继续由请求的responseSchema提供。
- `package.json`、README及契约/案例文档：新增demo:ab和接入边界。

## 验证与边界

构建、类型检查、61项离线测试、完整Demo、A/B Demo、社媒有数据/无数据Demo和Schema导出通过。当前环境无npm可执行文件，使用Node 24直接执行package.json中的等价脚本，并通过TYPESCRIPT_CLI使用本机已有TypeScript。没有安装新依赖。

所有生成仍是fixture或未配置Provider。没有真实OpenAI/社媒API请求，没有修改网站UI、团队共享contracts、运行状态、发布、订单采集或生产Memory。

后续Playbook来源核对新增`sources/`四份原文、`SOURCE_COVERAGE.md`、`source-coverage.json`及来源映射测试，详见[原文覆盖核对](playbooks/SOURCE_COVERAGE.md)。没有因此新增FAQ或硬事实锁定接口。
