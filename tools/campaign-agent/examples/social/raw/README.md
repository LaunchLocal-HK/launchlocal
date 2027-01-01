# 三平台原始样本模板（全部合成）

每个平台有 manifest.json、samples.csv、selection.json。文字、个人信息示例和时间均用于程序测试，不是实际平台导出；不能宣称已完成市场调查。

运行 `npm run demo:analysis` 可以重放完整路径。脚本中的输入确认和逐条接受是明确的合成测试模拟，不是产品自动审核；最终商家审批保留 pending。

真实操作及 CLI 见 [实施说明](../../../docs/SOCIAL_ANALYSIS_IMPLEMENTATION_PLAN.md)，人工检查见 [复核清单](../../../docs/SOCIAL_ANALYSIS_HUMAN_REVIEW.md)。

模板字段已统一。真实供应商导出列名不同时应显式映射，不直接把非标准 CSV 当通用输入。程序忽略昵称/邮箱等多余列，原始快照仍保存它们；不要把真实快照提交 GitHub。

fixture-transport.mjs 是固定重放器，与 OpenAI 分析/生成使用同一个可注入请求形状，但完全不联网。真实 transport 尚未实现。
