# 唯一维护的小红书木梳案例

先看 [summary.md](summary.md)，需要接口全貌再看 [campaignOutput.json](campaignOutput.json)。它们展示的是同一次离线结果，不是两个不同案例。

| 文件 | 来源与用途 |
| --- | --- |
| [campaignInput.json](campaignInput.json) | 从之前的小红书packageRequest迁移，现为Demo唯一输入源；包含礼盒69元文字与example.com示例链接，不是已核验商家资料 |
| [fixture-provider.mjs](fixture-provider.mjs) | 人工编写的固定测试响应；读取输入JSON，并提供四个阶段响应，无网络请求 |
| [campaignOutput.json](campaignOutput.json) | `examples/demo.mjs`调用真实workflow＋fixture适配器后组装，含五部分结果和全部审核细节 |
| [summary.md](summary.md) | 同一Demo从campaignOutput自动投影出的阅读摘要；不能替代完整API输出 |
| 本README | 来源说明及限制，不参与模型调用 |

## 各部分到底来自哪里

| 输出内容 | 实际来源 |
| --- | --- |
| product-story事实ID | input.ts根据productStory自动生成 |
| brief目标、受众、角度 | fixture-provider.mjs中的预设测试文字，不是真实市场结论 |
| 平台文案 | fixture直接回传本次请求的productStory；没有进行真实本地化写作 |
| 价格回复 | fixture中硬编码的69元礼盒回复，适用于这个固定案例，不能作为任意商品生成器 |
| 库存/配送/真伪/售后 | fixture返回空正文及缺失信息；原输入没有提供这些资料 |
| 小红书14条规则 | src/features/agents/playbooks/xiaohongshu.ts，对应docs/playbooks标准文档 |
| 非空/词表检查 | validation.ts实际执行的程序判断 |
| 语义审核 | fixture仅返回空checklistResults，程序将这些项记为not_assessed；并无真实LLM审核结论 |
| 社媒不可用状态 | workflow在未注入social服务时生成；无社媒请求 |
| UTM、事件建议 | tracking.ts根据输入活动ID/地址生成，事件名为代码建议，不是已采集数据 |
| 状态、来源模式、规则版本、trace | workflow根据配置与执行情况组装；trace耗时不是供应商延迟 |

## 为什么原来的完整输出有805行

旧文件含6份资产报告：1份平台文案＋5类客服回复。每份14项规则，因此共有84条检查记录，每项又包含ID、状态、严重度、证据、说明，加上JSON缩进和各处警告，行数自然很多。它不是805行广告内容，也不是调用了84次模型。

整合后仍保留84条审核记录，避免漏掉失败或未评估状态；只去掉新版流程从未使用的旧coverage观察数组，阅读时用summary.md即可。实际调用fixture的阶段仍为4次，真实LLM调用为0次。

完整结构不代表内容齐备：当前4类客服回复为空，因此总结果blocked；这表明资料不足，不是对商品违法的认定。所有规则仍为draft，空审核结果不能当作通过。example.com不是上线页面，没有真实订单、点击、QR、优惠码、DM关键词或ROI。

## 如何重新生成

在仓库的 tools/campaign-agent 目录执行 `npm run demo`。它读取本目录的campaignInput.json，并覆盖本目录campaignOutput.json和summary.md。输入是唯一来源，不再维护第二份独立导出快照。价格回复等fixture预设值若要改，需同时核对fixture-provider.mjs；真实商品生成应接真实模型，不能把这个fixture当生产provider。

本目录只包含当前木梳fixture案例，历史备份不随本次资料包提交。
