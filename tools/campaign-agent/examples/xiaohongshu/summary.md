# 小红书木梳 Demo 阅读摘要

此文件由 npm run demo 从同一份campaignOutput自动生成，是阅读视图，不是另一份模型输出或API契约。完整记录见 [campaignOutput.json](campaignOutput.json)，输入见 [campaignInput.json](campaignInput.json)，来源说明见 [README.md](README.md)。

## 运行状态

- 模式：fixture；真实模型请求：0次。
- 状态：needs_approval；合规总结果：blocked。
- 平台/市场/语言：xiaohongshu / CN / zh-CN。
- Playbook：0.2.0-source-draft，draft。
- 社媒分析：不可用；No external social analysis provider is configured.

## 五部分结果

### 1. 结构化 brief

- 目标：介绍礼盒产品（演示建议）
- 受众假设：有礼物需求的人群（待验证假设）
- 内容角度：展示礼盒内容
- 缺失/待确认：平台playbook为草案，现行规则和真实模型质量待验证

### 2. 平台文案

石榴花图案实木梳，礼盒款69元，含梳子、礼盒和寓意卡。

### 3. 客服回复

| 类别 | 正文 | 缺失信息 |
| --- | --- | --- |
| price | 礼盒款69元，包含梳子、礼盒和寓意卡。 | 无 |
| stock | （空） | 商家尚未提供该项资料 |
| shipping | （空） | 商家尚未提供该项资料 |
| authenticity | （空） | 商家尚未提供该项资料 |
| afterSales | （空） | 商家尚未提供该项资料 |

### 4. 合规报告摘要

| 资产 | 结果 | 检查数 | 未评估数 | 失败项 |
| --- | --- | --- | --- | --- |
| platformCopy | needs_review | 14 | 12 | 无 |
| customerReplies.price | needs_review | 14 | 12 | 无 |
| customerReplies.stock | blocked | 14 | 12 | text_present |
| customerReplies.shipping | blocked | 14 | 12 | text_present |
| customerReplies.authenticity | blocked | 14 | 12 | text_present |
| customerReplies.afterSales | blocked | 14 | 12 | text_present |

共6份资产报告、84条检查记录，其中72条未评估。程序执行非空和词表检查；长度未配置，fixture没有提供真实语义审核。完整JSON保留每一条原句证据、说明和状态，不为缩短文件而隐藏风险。

当前blocked由具体检查结果决定；本例四类客服回复为空，非空检查失败，不能据此推断商品违法。所有内容仍需商家审核。

### 5. 追踪资产

- 状态：ready（仅表示链接配置状态，不代表上线采集）。
- 活动ID：gift_box_demo
- 示例URL：https://example.com/products/comb?variant=gift&utm_source=xiaohongshu&utm_medium=social&utm_campaign=gift_box_demo#details
- 建议事件：campaign_link_click、product_view、purchase

example.com是演示地址，非真实商品页面；没有实际点击、订单、优惠码或ROI数据。

## 输出为什么这么长

它是1份营销包，加上对1条文案和5类客服回复分别执行的逐项检查，不是多份独立案例。小红书有14条规则，因此审核记录为6×14=84条；JSON缩进、重复字段名、空证据和审核说明进一步增加行数。trace中的毫秒是本地fixture耗时，不是真实模型延迟。
