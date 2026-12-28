# 社媒分析离线示例

`trial-export.fixture.csv` 是人工合成的管线测试数据，来源明确标记为 `synthetic-demo-not-a-real-platform-export`，不代表真实小红书趋势。`no-data.json` 是available=false的标准空结果。两者均不需要外部API。

CSV表头：

```csv
platform,source,captured_at,category,text,confidence
```

一行是一条观察；category只能为trends、hooks、tone、customer_questions或competitor_positioning。同一平台批次的source、captured_at、confidence必须一致。支持引号内逗号、换行和双引号转义。captured_at使用带时区的时间，confidence为unknown/low/medium/high。

JSON可使用标准insights对象，或 `{ "platform": "xiaohongshu", "insights": { ... } }` 包装；包装中的平台必须与导入命令一致。任意供应商原始导出需先映射到上述格式。

在仓库的 tools/campaign-agent 目录执行：

```sh
npm run demo:social
npm run import:insights -- examples/social/trial-export.fixture.csv xiaohongshu .local/imported-insights.json
```

先运行Demo可创建 `.local/`。导入不覆盖已有文件；重复执行需使用新目标文件名。读取失败、文件超过1MiB、结构错误或平台不匹配时生成明确的不可用结果，不补造观察或采集时间。

Demo产物保存在 `.local/demo-social/`，包含两份完整package、对应上下文和本地pending审批记录。两份文案来自同一固定fixture，区别用于展示社媒数据进入上下文及无数据降级，不能当作真实模型输出。
