# 小红书木梳 Demo 阅读摘要

此文件由 npm run demo 从同一份campaignOutput自动生成，是阅读视图，不是另一份模型输出或API契约。完整记录见 [campaignOutput.json](campaignOutput.json)，输入见 [campaignInput.json](campaignInput.json)，来源说明见 [README.md](README.md)。

## 运行状态

- 模式：fixture；真实模型请求：0次。
- 状态：needs_approval；合规总结果：needs_review。
- 平台/市场/语言：xiaohongshu / CN / zh-CN。
- Playbook：0.3.1-source-draft，draft。
- 社媒分析：不可用；No external social analysis provider is configured.

## 五部分结果

### 1. 结构化 brief

- 目标：帮助商家准备木梳礼盒的营销素材
- 受众假设：有礼物需求的人群（待验证假设）
- 内容角度：展示礼盒内容
- 缺失/待确认：平台playbook为草案，现行规则和真实模型质量待验证

### 2. 平台文案

| 字段 | 内容 |
| --- | --- |
| hook | 看看这款木梳礼盒包含什么 |
| caption | 看看这款木梳礼盒包含什么。石榴花图案实木梳，礼盒款69元，含梳子、礼盒和寓意卡。 |
| shortVideoScript | 镜头建议：展示商品与礼盒。口播：看看这款木梳礼盒包含什么。石榴花图案实木梳，礼盒款69元，含梳子、礼盒和寓意卡。 |
| communityPost | 看看这款木梳礼盒包含什么。石榴花图案实木梳，礼盒款69元，含梳子、礼盒和寓意卡。 想了解哪项已确认的商品信息？ |
| landingPageCopy | 商品介绍：石榴花图案实木梳，礼盒款69元，含梳子、礼盒和寓意卡。<br>本版介绍重点：礼盒内容。 |

相关术语：无相关且有依据的术语，返回空数组。

### 3. 客服回复

| 类别 | 正文 | 缺失信息 |
| --- | --- | --- |
| price | 礼盒款69元，包含梳子、礼盒和寓意卡。 | 无 |
| stock | 请问您需要哪一款、多少件？ | 商家尚未提供该项资料 |
| shipping | 请问您的收件地区是哪里？ | 商家尚未提供该项资料 |
| authenticity | 请问您想核实商品的哪项来源信息？ | 商家尚未提供该项资料 |
| afterSales | 请问您想了解哪种售后情况？ | 商家尚未提供该项资料 |

### 4. 合规报告摘要

| 资产 | 结果 | 检查数 | 未评估数 | 失败项 |
| --- | --- | --- | --- | --- |
| platformCopy | needs_review | 15 | 12 | 无 |
| platformCopy.hook | needs_review | 15 | 12 | 无 |
| platformCopy.shortVideoScript | needs_review | 15 | 12 | 无 |
| platformCopy.communityPost | needs_review | 15 | 12 | 无 |
| platformCopy.landingPageCopy | needs_review | 15 | 12 | 无 |
| customerReplies.price | needs_review | 15 | 12 | 无 |
| customerReplies.stock | needs_review | 15 | 12 | 无 |
| customerReplies.shipping | needs_review | 15 | 12 | 无 |
| customerReplies.authenticity | needs_review | 15 | 12 | 无 |
| customerReplies.afterSales | needs_review | 15 | 12 | 无 |

共10份资产报告、150条检查记录，其中120条未评估。程序执行非空、词表与商家禁用表述检查；长度未配置，fixture没有提供真实语义审核。完整JSON保留每一条原句证据、说明和状态。

风险提示120项；当前fixture没有生成改写建议，safeRewrite为空、rewriteStatus=not_provided，不能解读为风险已解决。

当前needs_review由具体检查结果决定；本例四类客服仅有澄清问句，补齐资料并重跑前不能批准。所有内容仍需商家审核。

### 5. 追踪资产

- 状态：ready（仅表示链接配置状态，不代表上线采集）。
- 活动ID：gift_box_demo
- 示例URL：https://example.com/products/comb?variant=gift&utm_source=xiaohongshu&utm_medium=social&utm_campaign=gift_box_demo#details
- QR编码载荷：https://example.com/products/comb?variant=gift&utm_source=xiaohongshu&utm_medium=social&utm_campaign=gift_box_demo#details
- 归因码：gift_box_demo（不代表折扣权益）
- 私信关键词：咨询-gift_box_demo
- 建议事件：campaign_link_click、product_view、purchase

example.com是演示地址，非真实商品页面；标识由程序生成，没有实际点击、订单、兑换或ROI数据。

## 输出为什么这么长

它是1份营销包，完整模式对5种文案和5类客服回复分别审核；有术语解释时也纳入审核。小红书14条playbook规则加上商家禁用表述检查，会形成逐资产的详细记录及风险标记。trace中的毫秒是本地fixture耗时，不是真实模型延迟。
