# 三平台 Playbook 标准格式说明

本目录将用户提供的四份市场指南整理为现有代码可表达的格式。三个文档第3节的JSON现已同步到 `src/features/agents/playbooks/xiaohongshu.ts`、`douyin.ts` 和 `kuaishou.ts`，由既有注册表供campaign五部分流程加载。Markdown本身不会被运行时读取；API、模型供应商与部署未变。

| 平台 | 标准文档 | 对应运行时代码 |
| --- | --- | --- |
| 小红书 | [xiaohongshu-market-playbook.md](xiaohongshu-market-playbook.md) | [xiaohongshu.ts](../../../../src/features/agents/playbooks/xiaohongshu.ts) |
| 抖音 | [douyin-market-playbook.md](douyin-market-playbook.md) | [douyin.ts](../../../../src/features/agents/playbooks/douyin.ts) |
| 快手 | [kuaishou-market-playbook.md](kuaishou-market-playbook.md) | [kuaishou.ts](../../../../src/features/agents/playbooks/kuaishou.ts) |

来源：用户提供的 `README(1).md` 和三个 `*-market-playbook(1).md`。来源负责人标为Kristine，文档版本/查阅记录为2026-12-28。本次只做整理与代码映射，没有重新联网核验引用的法规或平台页面。四份原文已完整保存在[sources/](sources/)，逐节落点及能力缺口见[SOURCE_COVERAGE.md](SOURCE_COVERAGE.md)。原附录仍保留法规等摘录。征求意见稿、类目范围、日期冲突和未知项均不删除。

## 统一文档结构

每个平台文档包括：版本与范围、平台写作重点、完整Playbook JSON对象、配置适配说明、接口限制、来源附录。**第3节的JSON是配置对象**，其余章节是文档元数据和集成说明，不应整份作为运行时JSON解析。

## 与代码一致的字段

以 [campaign/types.ts](../../../../src/features/agents/campaign/types.ts) 的 `Playbook` / `Rule` 为准，并兼容 [assertPlaybook](../../../../src/features/agents/campaign/input.ts)。

| 字段 | 类型 | 本次填写方式 |
| --- | --- | --- |
| `id` | string | xiaohongshu / douyin / kuaishou，与注册表一致 |
| `displayName` | string | 小红书 / 抖音 / 快手 |
| `version` | string | `0.3.1-source-draft`，是配置版本，不是官方规则版本 |
| `status` | draft / ready | 全部为draft；真实效果和现行规则尚未核验 |
| `defaultMarket` | string | CN；服务对象在香港不等于目标市场是香港 |
| `defaultLocale` | string | zh-CN；运行时仍可显式指定其他语言 |
| `toneGuidelines` | string[] | 平台写作侧重、事实边界和客服语气 |
| `contentPatterns` | string[] | 信息顺序和占位结构，不包含具体商品事实 |
| `culturalNotes` | string[] | 文化寓意、来源限制、市场和适用范围 |
| `approvedExamples` | `{input,output,source}[]` | 空数组；原文没有已批准真实案例 |
| `avoidExamples` | string[] | 原文不应发布的示范，转为简体表达 |
| `checklist` | Rule[] | 程序检查＋语义审核；每项有唯一ID |

`Rule`的必填字段为 `id`、`kind`、`enabled`、`configured`、`severity`、`instruction`；可选参数为 `max` 和 `terms`。没有新增scope、category、source或effectiveDate等运行时字段，相关内容保留在文档中。

| kind | 当前执行方式 | 本次安排 |
| --- | --- | --- |
| non_empty | 程序判断非空 | 启用，error |
| max_codepoints | 程序按Unicode码点计数 | 没有已核实数值，configured=false，不编造平台限额 |
| forbidden_terms | 程序字面子串匹配 | 内部词表含简繁体变体，warning；不是违法自动判定 |
| semantic | 模型按instruction判断，代码校验原句证据 | 事实、价格、披露、引用、FAQ、平台特定风险等 |

`restricted_wording`出现fail只是内部词表命中。比如“最”可命中“最近”，“100%”也可能用于材料组成；因此保留warning并由语义规则结合事实和用途判断。不得将词表未命中解释为安全。语义结果没有逐字证据、缺上下文或规则不适用时用not_assessed；当前协议没有not_applicable状态。

默认市场为CN的这批规则不能直接宣称适用于其他法域。若运行时传入TW等不同market，应另选或审核相应市场规则；当前注册表按平台选择配置，没有实现按法域自动切换。可修改语言不代表法律适用范围自动改变。

## 输入输出映射与现有限制

原指南是目标业务规范，当前代码只实现其中一部分。以下差异不能通过改playbook文字解决。

| 原指南概念 | 当前代码对应 | 限制/处理 |
| --- | --- | --- |
| product_name / product_facts | productStory / productFacts[{id,text}] | 没有单独商品名、来源日期、可信度、验证状态字段；事实ID仅可追溯 |
| variants / shipping / returns_policy / care_instructions | 商家确认的事实可分条写入productFacts | 没有结构化价格、币种、SKU、物流政策字段；未知项不要作为已确认事实传入 |
| claims_under_review | 暂无独立输入字段 | 不应混入已确认productFacts作卖点；需另增待审声明契约 |
| trend_brief含日期、样本、可信度 | socialAnalysis及insights的source/captured_at/confidence | 已有来源、日期、可信度；没有专门样本定义字段，真实资料仍待外部适配器接入 |
| 无趋势资料为null | socialAnalysis.available=false、空summary/sources、reason | 沿用当前契约；旧caption流程已移入备用目录 |
| 平台标题、正文/脚本、CTA | package.platformCopy | complete模式分为hook、caption、shortVideoScript、communityPost、landingPageCopy；text为caption兼容镜像，legacy保留单文案 |
| 客服模板与FAQ | package.customerReplies的price/stock/shipping/authenticity/afterSales | 无独立FAQ列表、养护/适用性槽位或requiresHumanReview字段 |
| 无事实时待确认回复 | text为空、missingInformation列出缺口 | 延续当前生成指令；UI可展示待确认提示，不自动增加客服承诺 |
| reviewItems主题/严重度/行动/blockPublish | checks、flags、safeRewrite和总outcome | 只部分表达；无完整同名reviewItems和逐项action/blockPublish，改写可能为空且待审核 |
| 硬事实由模板/程序锁定 | 事实ID检查＋LLM语义审核 | 未实现结构化金额/政策的确定性锁定，不保证LLM不会改写事实 |
| link / QR / promo code / DM keyword | tracking的URL、QR载荷、归因码和DM关键词 | 已有确定性标识，可区分文案A/B；无图片生成、优惠券兑换或事件采集；调用方保证campaignId唯一 |
| 追踪未接入为null | tracking.status=needs_configuration、空url及missingInformation | 不改当前schema；URL ready也不代表事件采集已部署 |
| draft / awaiting_human / approved | 顶层needs_approval＋独立SellerApproval | 已有本地pending/approved/rejected记录函数；未接正式审批UI和发布，不直接等于原文enum |
| reference_example / mock / live_model | 顶层mode=fixture/live及provenance | 不是同名enum；原文占位结构不应标成live_model或approvedExample |
| 营销效果反馈 | 当前只有追踪资产准备 | 没有曝光/点击/订单等实际数据时不生成效果结论 |

原文中的输入占位符只是说明，不是当前API新增字段。实际请求仍须遵循 [package输入schema](../../schemas/campaignInput.schema.json)；添加未经定义的字段会被拒绝。

## 三个平台的处理差异

- **小红书**：优先产品事实、场景和真实体验。加强标题一致性、真实体验来源、商业推广披露检查；保留源文交易笔记生效日期不一致的问题。
- **抖音**：先展示有依据的使用过程，再说明价格/条件。检查虚构剧情、资质背书、引导私下交易等；公益/宗教通知为征求意见稿，只设风险复核warning。
- **快手**：先说明实用性和已确认的价格/履约条件。店铺命名与美妆规则不适用于所有商品，两个scope相关规则默认关闭；当前缺商品类目/内容类型字段，不宣称已经有自动范围判断。

所有平台保留原文法规模块与税务/海关来源摘要。税率、跨境交易限额、代理人和准入要求依赖主体、路线及时间，故放在来源附录，不写成通用商品承诺或默认税务计算参数。

## 已接入代码与后续维护

1. 已将对应文档第3节的完整JSON对象写入 `src/features/agents/playbooks/<platform>.ts`，以 `const playbook: Playbook` 约束并默认导出；原注册表无需更改，主流程会取得新的配置。调用方仍可通过 `deps.playbooks` 注入替代配置。
2. 后续修改文档第3节JSON时，应同步对应TS对象并运行编译/测试。运行时只加载TS对象，正文来源说明仍保存在文档中；不要将来源附录当作已确认商品事实传给模型。
3. 保持draft直到完成适用范围、来源版本、真实模型质量及团队规则核对；ready还要求所有enabled规则已configured并有toneGuidelines。未设置max的length规则不能仅通过改status绕过校验，应先配置或明确停用该项。
4. 将结果用于商家审核。当前完整模式检查覆盖五种文案、客服回复及术语解释，brief没有独立语义合规审查；警告或not_assessed不能视为审核通过。生成、批准、发布仍是不同步骤。

配置接入不等于真实模型联调完成。三个配置继续保持draft，规则中的enabled/configured控制实际检查；draft不表示整份配置被停用。

## 接入验证

配置最初接入时通过TypeScript 7.1.2编译和41项离线测试；整合后的验证见主README。另已逐平台核对编译后的配置与文档JSON完全相同，确认campaign四个模型角色均收到对应配置，合规调用只收到enabled且configured的语义规则；快手店名/美妆限定规则未进入执行清单。当前只维护一套小红书离线案例，来源模式仍为fixture，没有真实模型请求。

## 本次原文完整性复核

原文54个单元（4个开头＋50个二级章节）均已列入[source-coverage.json](source-coverage.json)，四份快照与原附件逐字节相同。已补充赠送条件、SKU/运费细节、顾客问题来源、FAQ逐项审核、硬事实锁定目标、广告归档和结果反馈要求；后几项仍有接口或运营缺口，见覆盖表，不能只靠配置文字宣称实现。

完整素材字段来自团队契约，A/B来自workflow设计，不写成平台官方要求。平台配置保留原文标题、正文/脚本、CTA结构；具体字段由生成阶段Schema决定。商品variants与文案A/B已明确区分。
