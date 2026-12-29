# campaignInput / campaignOutput

主目录现在只有一套公开输入输出：文件采用campaignInput.ts、campaignOutput.ts，类型采用CampaignInput、CampaignOutput。原AgentInput/AgentOutput、PackageInput/PackageOutput及旧schema都已归档，不再出现在运行时代码中。通用类型在types.ts，不再依赖原项目Brief的reference副本。

## 输入 CampaignInput

定义：[campaignInput.ts](../../../src/features/agents/campaign/campaignInput.ts)。JSON约束：[campaignInput.schema.json](../schemas/campaignInput.schema.json)。

| 字段 | 当前要求 |
| --- | --- |
| productStory | 必填，1–300字符，不可全空白 |
| platform | 必填，xiaohongshu / douyin / kuaishou |
| market | 可选，默认来自playbook，当前为CN |
| locale | 可选，默认来自playbook，当前为zh-CN |
| productFacts | 可选，最多80条{id,text}；ID唯一，product-story由程序保留 |
| tracking | 可选；若提供则需campaignId和destinationUrl |

商品价格、库存、配送、售后目前在商家事实文字中表达，没有结构化SKU/金额锁定。禁止为缺项补造事实。campaignId只允许1–100个字母/数字/下划线/短横线，目标地址必须是无用户名密码的绝对HTTPS地址；程序不访问地址，也不检查实际商品页面是否存在。

旧targetMarket=XHS/TW输入兼容路径已随旧流程移到备用目录。当前必须提供platform，地区用market；不把平台当地区。未知字段被schema拒绝，不会悄悄忽略。团队共享契约的新targetMarket含义不同，不能未经适配直接传入。

## 输出 CampaignOutput

定义：[campaignOutput.ts](../../../src/features/agents/campaign/campaignOutput.ts)。JSON约束：[campaignOutput.schema.json](../schemas/campaignOutput.schema.json)。

| 字段 | 内容与来源 |
| --- | --- |
| status | 程序固定needs_approval，不代表已批准 |
| caption | platformCopy.text的便利镜像，保留现有新版返回方式 |
| platform / market / locale | 规范化后的输入上下文 |
| mode / provenance | 生成与社媒适配器fixture/live标识；任一fixture则总体fixture |
| socialAnalysis | 社媒结果/来源，未配置时available=false；新增可选insights，兼容原有字段 |
| playbook | 本次规则的id/version/status |
| package.brief | 目标、受众假设、角度、事实ID、missingInformation |
| package.platformCopy | 一段平台文案、事实ID、missingInformation |
| package.customerReplies | price/stock/shipping/authenticity/afterSales，每项含正文、事实ID和缺失项 |
| package.compliance | needs_review/blocked、逐资产checks和warnings |
| package.tracking | UTM链接、活动ID、配置状态、建议事件和缺失项 |
| trace | 已完成阶段的名称、执行类型和耗时 |

逐条CheckResult含id/status/severity/evidence/note；状态为pass/fail/not_assessed。每条语义结论有对应资产内的连续原句证据才可认定pass/fail，缺证据为not_assessed。没有独立“自动批准”结论。

本次移除了旧caption专用coverage观察机制；当前审核返回不再有空coverage/missing数组，业务资料缺失继续保存在brief、文案、客服、tracking的missingInformation中。四个生成/审核阶段的schema是brief、copy、replies、compliance-audit，另有social-analysis和新增social-insights，共8份导出schema（含输入输出）。最终组装的CampaignOutput同样执行Schema校验。

`socialAnalysis.insights` 的固定字段为source、captured_at、available、trends、hooks、tone、customer_questions、competitor_positioning、confidence。缺数据时available=false、内容数组清空，不补造趋势。独立SellerApproval与本地memory不改变CampaignOutput.status，详见 [Provider预留说明](PROVIDER_SLOTS.md)。

## 与团队main共享契约的差异

名称统一不代表接口已经兼容。以下对照基于上一轮读取的 [main/src/lib/contracts.ts](https://github.com/LaunchLocal-HK/launchlocal/blob/main/src/lib/contracts.ts)，本次没有重新拉取或修改团队仓库。

| 团队契约 | 当前本地契约 | 待做 |
| --- | --- | --- |
| channel: XHS/DOUYIN/KUAISHOU | platform的小写平台名 | 映射 |
| targetMarket / language | market / locale | 映射 |
| productFacts: string[] | {id,text}[] | 分配稳定ID或扩展契约 |
| price / brandTone / claimsToAvoid | 暂无同名输入字段 | 确定结构化事实与逐请求约束处理 |
| trendBriefId | 通过服务端social适配器取分析 | 定义ID检索与无资料状态 |
| trackingCodePrefix | tracking.campaignId和destinationUrl | 定义编号分配、地址来源，不能用前缀替代完整资产 |
| 多个文案槽位 | 一段platformCopy.text | 确认P1实际必需的hook/脚本/社区帖/落地页范围 |
| 四类dmReplyTemplates字符串 | 五类customerReplies对象 | 映射正文并保留缺失项/售后 |
| complianceFlags及safeRewrite | 逐条检查，没有自动改写 | 对齐风险、证据、未评估和阻挡状态 |
| QR/promoCode/dmKeyword | 目前只实现UTM与事件建议 | 后续追踪模块扩展；不让模型编造 |
| AgentStatus多状态 | 成功固定needs_approval，失败为HTTP错误；本地Demo独立记录审批 | 未实现团队运行状态映射及服务端审批集成 |
| 无独立brief/来源模式字段 | 本地具备 | 商定扩展共享契约或运行结果包装 |

在完成适配前，不要将当前CampaignInput当作团队src/lib/contracts.ts的同名类型直接互换，也不要仅写类型别名绕过字段差异。

## 接模型

服务端通过createProvider实现一个LLMProvider，complete接收stage/system/payload/responseSchema/signal并返回解析后的JSON。四个stage共用一个模型即可；不需要五个模型账号。未配置默认503；真实SDK拒绝、截断、限流需转成异常，不能用fixture替代成功。

外部SocialAnalysisProvider可选，analyze接收规范化input和signal。新增InsightsProvider扩展该接口，支持get_insights(platform, query, signal?)；文件分析可将来源与时间放在insights中，原sources保留兼容。读取失败、无数据或超时降级为available=false，取消请求仍终止。结构校验不证明来源真实性或新鲜度。

OpenAI与外部HTTP目前仅为预留接口；未连接真实服务。`generate_package` 是现有阶段请求的校验/重试封装，不是第二套整包工作流；整包入口仍为runCampaign。模型名、额度及供应商原生response_format能力待后续接入验证。
