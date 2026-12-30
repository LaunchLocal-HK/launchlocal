# campaignInput / campaignOutput

文件名采用campaignInput.ts、campaignOutput.ts，类型采用CampaignInput、CampaignOutput。它们是内部五部分工作流接口，不直接等于团队src/lib/contracts.ts。共享契约来自[PR #5](https://github.com/LaunchLocal-HK/launchlocal/pull/5)，网站适配工作见[PR #12](https://github.com/LaunchLocal-HK/launchlocal/pull/12)。

## 输入

| 字段 | 要求 |
| --- | --- |
| productStory | 必填，1–300字符，不可全空白 |
| platform | 必填，xiaohongshu / douyin / kuaishou |
| market / locale | 可选，默认取playbook |
| productFacts | 最多80条{id,text}；ID唯一；product-story由程序从商品故事创建 |
| outputProfile | 可选；legacy兼容旧Provider（默认），complete启用完整素材组 |
| campaignGoal / brandTone | 可选，传入活动目标和品牌语气 |
| claimsToAvoid | 可选，商家禁用说法；空白项拒绝；程序逐资产检查 |
| variant | 可选，{version:'A'或'B',angle:非空角度}；缺省为单版本 |
| tracking | 可选；{campaignId,destinationUrl,codePrefix?,assets?} |

campaignId只允许1–100个字母/数字/下划线/短横线，codePrefix允许1–40个同类字符。目标URL必须是无用户名密码的绝对HTTPS地址；程序不访问目标页，不证明它可用。价格等事实仍需来自商家输入，输入无独立SKU或价格字段。未知字段被Schema拒绝。

可选`tracking.assets`由Runtime传入完整四项`{uniqueUrl,qrCode,promoCode,dmKeyword}`。四项原样返回，`tracking.url`等于传入的uniqueUrl；不添加A/B后缀、不改写为UTM链接。URL必须为无凭据HTTPS，qrCode必须等于uniqueUrl，两个标识不得全空白。缺项或非法值拒绝，不偷偷重新生成。独立`utmUrl`根据destinationUrl生成；不传assets保留原有生成方式。此字段应由可信适配层分配；Agent不验证资产是否真实注册、也不能代替Mark的campaign/version归属校验。见[追踪兼容说明](TRACKING_COMPATIBILITY.md)。

## 输出

| 字段 | 内容 |
| --- | --- |
| status | 固定needs_approval；不自动批准或发布 |
| outputProfile / variant | 本次模式和可选版本方向，由程序复制输入 |
| caption | package.platformCopy.caption的镜像 |
| platform / market / locale | 规范化上下文 |
| mode / provenance / socialAnalysis / playbook / trace | fixture/live来源、外部资料可用性、规则版本及阶段记录 |
| package.brief | 目标、受众假设、内容角度、事实ID、缺失信息 |
| package.platformCopy | hook/caption/shortVideoScript/communityPost/landingPageCopy、相关术语及事实引用；text保留为caption别名 |
| package.customerReplies | 价格、库存、配送、真伪、售后五类；每项text、sourceFactIds、missingInformation |
| package.compliance | needs_review/blocked、逐资产checks、warnings、flags与待审核改写建议 |
| package.tracking | 原始追踪资产、独立utmUrl、UTM元数据、QR载荷、归因码、DM关键词、事件建议和配置状态 |

complete模型阶段必须返回全部槽位；缺少键会失败，空白文字会被审核阻挡。无相关术语时允许[]。legacy模型仍返回旧CopyAsset，其caption映射到新结构，其他素材为空并注明未生成。单次工作流只返回一个平台、一个版本的package。

模型不能生成状态或追踪资产。程序预检在judge之前执行，新文案和术语均进入审核。改写不自动替换原文、不自动清除阻挡；没有依据的safeRewrite为空，需网站集成层支持待修改状态。

## Schema与Provider

schemas/包含8份导出：campaignInput、campaignOutput、brief、copy（complete素材组）、replies、compliance-audit、social-analysis、social-insights。阶段请求自带responseSchema，旧Provider兼容模式使用copyAssetSchema。不要把complete的copy.schema.json用于legacy响应。

运行时使用本项目轻量Schema子集校验器，另检查事实ID、审核证据和URL。事实ID存在不等于事实真实；Schema通过不等于合规通过。模型transport、供应商结构化输出和外部HTTP目前仍未连接。阶段错误按现有结构化HTTP错误路径返回，不伪装成fixture成功。

共享契约的channel/targetMarket/language仍需映射为platform/market/locale；string[]事实需分配ID，price转为商家事实，trendBriefId由外部分析层解析。AgentStatus生命周期归Runtime管理。详细代码调用、A/B、兼容边界和改动清单见[完整输出与A/B说明](PACKAGE_COMPLETION_AB.md)。
