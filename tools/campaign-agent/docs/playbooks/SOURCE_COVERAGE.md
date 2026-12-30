# 四份原始 Markdown 覆盖核对

本次依据用户最初提供的README及三平台指南，重新对照现有配置。所有原文已逐字节复制到sources/，原件未修改；原文所称“已复核/现行/可信度高”是作者记录，本次没有联网重验。

## 为什么上次修改三个playbook

上次调整的是“只生成单个text”的代码适配说明和追踪说明，不代表平台政策改变。多素材输出来自团队PR #5，A/B是工作流编排；这两者不应被写成平台官方规则。本次把平台配置的contentPatterns改回原文要求的标题、正文/脚本、CTA，具体Schema和A/B方向仍由workflow/prompts负责。原文variants是商品SKU，与文案A/B明确区分。

## 完整保留的来源

| 原附件 | 本地完整快照 | 核对单元 |
| --- | --- | --- |
| README(1).md | [sources/README.md](sources/README.md) | 3 |
| xiaohongshu-market-playbook(1).md | [sources/xiaohongshu-market-playbook.md](sources/xiaohongshu-market-playbook.md) | 17 |
| douyin-market-playbook(1).md | [sources/douyin-market-playbook.md](sources/douyin-market-playbook.md) | 17 |
| kuaishou-market-playbook(1).md | [sources/kuaishou-market-playbook.md](sources/kuaishou-market-playbook.md) | 17 |

共54个核对单元：50个二级章节及4个文档开头。逐节映射见[source-coverage.json](source-coverage.json)。这证明原文各节均有保留和落点，不等于54项功能全部实现。

## 共通要求与实现情况

| 原文要求 | 配置/代码落点 | 当前边界 |
| --- | --- | --- |
| 香港小微商家、面向中国内地 | defaultMarket、culturalNotes | 不把商家所在地当目标市场；没有自动切换法域 |
| 每项事实来源、日期、可信度、验证状态 | fact_consistency、citation_and_metrics及证据说明 | Fact仍只有id/text，待结构化支持 |
| 商品款式、币种、库存、物流、退换、养护等输入 | 输入清单、fact_consistency、faq_boundaries | 可写入已确认事实；没有完整SKU/政策结构 |
| 未验证claims与顾客问题 | claims_evidence、FAQ边界 | 无独立claims_under_review/customer_questions输入契约；社媒questions不自动等于已核实商品FAQ |
| trend brief来源、日期、样本、可信度 | socialAnalysis/insights与citation_and_metrics | 已有source/captured_at/confidence，可用性明确；没有专门样本定义字段，真实数据源待接 |
| 标题、正文/脚本、CTA | contentPatterns、完整文案Schema | 没有独立CTA字段，按用途在文字中组织 |
| FAQ及requiresHumanReview | faq_boundaries、来源输出目标 | 当前只有五类客服模板，没有独立FAQ及逐条标记 |
| reviewItems主题/严重度/原因/行动/blockPublish | checks、flags、总outcome | 部分表达；没有完整同名对象、逐项action/blockPublish |
| 价格/运费/政策由程序锁定 | 原文要求保留，事实一致性检查 | 尚未实现确定性硬事实锁定，LLM审核不能当锁定 |
| 追踪模块提供资产，未接入不编造 | tracking.ts及来源说明 | QR是载荷，promoCode是归因标识；不可用状态用空值和status，不是原文null |
| 批准与数据模式分开 | needs_approval、provenance、SellerApproval | 有本地审批函数，未接正式审批UI/发布；无原文完整enum映射 |
| 真实反馈更新指南 | 原文反馈资料清单 | 没有真实投放或自动更新规则 |
| 广告归档、主体公示、税务海关准入 | 完整来源＋运营核实提示 | 不是当前文案校验能证明的运营能力，未实现或待人工核实 |

## 补回的具体细节

- 事实来源/日期/可信度/验证状态要求、待审claims、顾客问题与同意记录。
- 包装、不同SKU/币种、运费门槛/偏远地区/承运商差价、赠送的品种规格数量期限方式。
- FAQ五种边界、独立人工审核标记与reviewItems的目标字段。
- 原文硬事实锁定要求、广告归档、主体展示、批准/dataMode差异、效果反馈所需证据。
- 小红书内容使用权和原创/体验证据；抖音虚构交易/评价、专利资质细节及健康养生推广受限类别；快手限定规则继续保持范围边界。

## 不能省略的三个平台差异

- 小红书：原文交易笔记生效日期同时出现2024-01-30与01-31，保留冲突；中文商业披露/导流细则仍需核实；不得虚构亲测或伪装商业推广。
- 抖音：公益/宗教营销材料是征求意见稿，不升级为现行强制禁令；全球购准入按原文“预计生效”保留待核实。
- 快手：店名词列只适用于店名，美妆词列只适用于美妆推广；两项规则保持关闭，当前无可靠类别/内容类型字段自动判定。

## 三类资料不混用

1. 原文规则：平台风格、证据、FAQ边界、监管摘要及适用范围。
2. 项目适配：五部分package、JSON Schema、A/B方向、字段映射，保留在代码与适配说明。
3. 当前未实现需求：完整保留并标注，不让模型生成Schema之外的字段，也不声称靠playbook文字已经实现。

配置仍为draft；配置版本0.3.1-source-draft不代表官方规则更新。所有来源链接、日期、税务条件与数字保留在全文快照和原附录中，未把它们写成当前商品事实。

## 验证结果

四份快照与最初附件逐字节一致；54个来源单元的映射、规则ID、Markdown JSON与实际TS配置、限定范围均已检查。类型检查、构建和55项离线测试通过；小红书、A/B和社媒两路径Demo已更新。未执行真实模型或外部法规页面验证。
