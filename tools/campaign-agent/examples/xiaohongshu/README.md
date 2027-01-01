# 小红书木梳完整素材案例

先看[summary.md](summary.md)，接口全貌见[campaignOutput.json](campaignOutput.json)。这是同一份结果的两种视图。

| 文件 | 来源 |
| --- | --- |
| campaignInput.json | 手写69元礼盒案例，启用outputProfile=complete；不是已核实商家资料 |
| fixture-provider.mjs | 手写四阶段响应，无网络请求；完整模式提供五种文案，legacy仍返回旧单文案 |
| campaignOutput.json | 工作流+fixture的真实本地执行产物，不是真实模型输出 |
| summary.md | demo.mjs根据同一个输出生成的阅读摘要 |

brief和营销文字来自fixture，价格回复来自固定69元礼盒示例；库存、配送、真伪和售后没有依据，继续留空。语义审核返回空结果，标not_assessed；程序规则照常检查，所以当前案例仍blocked。没有相关且有依据的术语，decodedTradeTerms为空；没有编造安全改写。

完整模式分别审核五种文案与五类客服回复，术语非空时也审核。每份资产都有多项规则与风险标记，所以完整JSON较长；这不代表有很多案例或很多次模型调用。默认四个fixture阶段，真实模型请求0次。

tracking.ts生成UTM、二维码编码载荷、归因码和DM关键词，不代表已经产生二维码图片、优惠资格、订单或ROI。example.com是示例地址。

运行npm run demo会从同一输入重新生成输出和摘要。npm run demo:ab使用同一商品事实和两个不同表达角度，结果写到.local/demo-ab/。A/B是fixture重放，仅证明输入传递与追踪隔离，不证明真实模型质量。

旧案例保留在_backup，未修改。向团队repo接入时要沿用当前选中SKU的事实，不能把本例69元礼盒覆盖到网站39元日常款。
