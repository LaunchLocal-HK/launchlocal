# 本次仅提交生成内容层

这里的“独立”指不依赖某一种社媒取数方式或某一家模型供应商来定义和校验生成内容，不代表没有模型也能生成真实新文案。

## 纳入

- 内部 CampaignInput/CampaignOutput、完整素材阶段 Schema 和 workflow。
- brief、hook/caption/短视频脚本/社群文案/落地页文案、相关术语、五类客服回复。
- 程序预检、可选语义审核协议、风险分级及不自动应用的改写建议。
- A/B 创作角度，商家事实一致性，Runtime 已分配追踪资产透传和独立 UTM。
- 三平台 draft Playbook、四份原始指南快照和54个来源单元覆盖核对。
- 生成 context/prompt 的事实边界、缺数据时继续生成且不编造趋势的约束。
- 输出示例、Schema、无社媒三平台 A/B Demo 和内容层测试。

## 留到后续 PR

- social-api.ts：供应商取数与标准化回调。
- social-records.ts：原始样本/manifest/整理和复核。
- social-analysis.ts、social-analysis-adapter.ts：分析包、证据复核和 insights 转换。
- openai-shared.ts：分析和生成共用 transport。
- 最新 social-files.mjs、social-analysis-files.mjs、social-analysis.mjs、results-memory.mjs 中与取数/分析批次相关的修改。
- 分析 Demo、分析 Schema、API/分析专项测试、API 研究与分析流程文档。
- OpenAI SDK、HTTP/认证、密钥和环境配置。

已经存在于团队仓库的 provider.ts、openai-provider.ts、insights.ts、approval.ts 等接口保留原状，不在本次上传中删除或替换。index.ts 仅增加内容层类型导出，保留旧接口导出，移除仅本地新增模块的导出，避免缺文件依赖。工具 package.json 仅新增 demo:ab 和 demo:independent；旧命令继续保留。

context.ts 只读取工作流已经提供的标准资料、标记观察缺口，没有文件读写、HTTP、供应商配置或模型调用，因此属于供应商无关的生成约束。本次不修改其来源接口。

## 完成与未完成

代码已定义完整内容槽位、提示词、校验和离线工作流。complete模式必须显式启用；价格/库存等缺事实时不得补造。所有模型阶段仍通过原LLMProvider注入，真实创作和语义审核质量仍需真实模型与人工复核。

共享 contracts.ts 未修改，本地同名类型不能直接替换团队类型。网站完整字段映射、空safeRewrite处理、A/B Runtime编排、生产审批/存储和实际事件采集需要对应模块负责人接入。旧固定版本的Mark校验器测试不是最新线上验证。

上传包是对已交付Agent源码和配套工具的累计更新，不是独立可执行的新仓库。请先与最新main对比，保留Houlai的导入和工具构建兼容修改。不要上传整个本地agent-skeleton；其中包含本次明确排除的分析/API工作。
