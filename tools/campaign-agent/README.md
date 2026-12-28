# Campaign Agent 配套资料与离线测试

本目录配合仓库 [campaign源码](../../src/features/agents/campaign/) 和 [playbooks源码](../../src/features/agents/playbooks/) 使用，不复制核心源码。依赖 PR #9 的23个TS文件；后续源码变化时需同步复核测试及导出Schema。

## 内容

| 目录 | 内容 |
| --- | --- |
| [docs/CONTRACTS.md](docs/CONTRACTS.md) | Agent输入输出与团队共享契约差异，尚未完成转换层 |
| [docs/PROVIDER_SLOTS.md](docs/PROVIDER_SLOTS.md) | API占位接口、校验、降级、审批和Memory边界 |
| [docs/playbooks/](docs/playbooks/) | 三平台规则文档，所有规则配置仍为draft |
| [schemas/](schemas/) | 8份导出JSON Schema，定义源在campaign/schemas.ts及insights.ts |
| [examples/xiaohongshu/](examples/xiaohongshu/) | 同一木梳fixture的输入、完整输出、摘要和固定响应 |
| [examples/social/](examples/social/) | 合成CSV和无数据JSON，非真实平台导出 |
| tests/ | 40项模块测试，不调用真实模型或社媒API |
| scripts/ | 编译Agent源码、导出Schema、导入分析文件及本地结果记录 |

## 运行

Node 24。先在团队仓库根目录执行 npm ci，然后：

```sh
cd tools/campaign-agent
npm run typecheck
npm test
npm run demo
npm run demo:social
npm run schemas
npm run import:insights -- examples/social/trial-export.fixture.csv xiaohongshu .local/imported-insights.json
```

也可从仓库根目录执行 npm --prefix tools/campaign-agent test。工具复用仓库安装的TypeScript，不需要在此目录再次安装依赖。TYPESCRIPT_CLI可指向本机已有编译器，便于离线验证。

独立tsconfig仅编译已提交的campaign与playbooks，输出到本目录dist/；不编译或清理网站产物。这里的package.json、tsconfig.json属于配套工具，不替换团队根目录配置。

上述模块检查不代替团队根目录的 npm run build 和 npm run typecheck，也没有自动接入CI。若希望PR自动执行这40项测试，需在后续CI改动中显式添加命令。

## 示例及配置边界

demo运行会更新 examples/xiaohongshu/campaignOutput.json 与 summary.md。demo:social将两条路径的输出、上下文及pending记录写入 .local/demo-social/。示例生成使用固定响应，不证明模型质量；木梳例子缺库存、配送等事实，合规结果blocked属于预期。

导入脚本要求标准列映射，不会识别任意供应商CSV；不覆盖已有目标文件。运行demo:social后.local目录已创建。再次导入需更换目标文件名。

.env.example仅提供空密钥配置。真实.env、.local、dist、node_modules由本目录.gitignore忽略。填入变量不会自动接通OpenAI或社媒HTTP，这些transport尚未实现；不包含真实密钥、不注册网站路由、不发布内容。

本地Memory仅为单进程Demo工具，审批需要可信调用方负责身份验证。现有Mock页面行为不变；实际网站集成、共享契约转换、真实API及线上存储均待完成。
