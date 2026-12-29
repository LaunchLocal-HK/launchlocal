# 外部分析与生成接口预留

当前版本按“尚未连接外部社媒 API 和 OpenAI，先保留接口并校验 JSON”实现。没有新增 SDK 或运行依赖，没有真实 API 请求，不要求填写密钥。原目录、四阶段工作流、五部分 package 和三个 TypeScript playbook 保留。

## 已实现与待接入

| 部分 | 当前实现 | 后续接入点 |
| --- | --- | --- |
| 社媒分析 | get_insights、统一结构、标准JSON/CSV读取、无数据降级 | 提供商HTTP请求、认证、真实导出列映射 |
| Playbook | 保留TS规则，loader补齐缺失的外层字段 | 人工确认规则、来源、版本；当前没有YAML加载器 |
| Context | 合并商家事实、playbook、分析；显式标记无数据且禁止编造趋势 | 按真实数据验证提示词效果 |
| OpenAI | 可注入transport的占位封装、Schema校验、最多2次重试 | 服务端SDK、模型选择、response_format、拒绝/截断处理 |
| Compliance | 程序规则；可选现有LLM judge阶段 | 真实语义审核质量验证 |
| Approval | pending/approved/rejected及简单函数 | 身份鉴别、UI、团队状态契约 |
| Memory | 本地JSON记录结果与审批 | 正式存储、访问权限、多进程并发 |

本次上传不包含网站路由。未配置Provider时，模块HTTP处理函数返回503 `PROVIDER_NOT_CONFIGURED`。不会自动使用fixture冒充真实生成，也没有把本地文件读取和Memory接入路由。社媒失败可以继续；生成服务未配置时返回结构化错误，不捏造营销结果。

## JSON Schema 校验

Schema位于 [schemas](../schemas/)，由 `npm run schemas` 从TS定义导出，共8份：输入、最终输出、brief、copy、replies、compliance-audit、social-analysis、social-insights。

运行时检查输入、社媒数据、各模型阶段及最终输出，约束类型、必填字段、枚举、长度及额外字段。现有无依赖校验器只实现本项目使用的Schema子集，不是完整JSON Schema引擎。未来如扩展 `$ref`、`oneOf` 等关键字，须先扩展校验器或引入标准引擎。来源时间、事实ID等另有程序检查。

本地Schema校验已生效；供应商端JSON Schema/response_format尚未接入。Schema合格只表示数据结构正确，不证明内容事实、趋势真实性或法律合规。关闭LLM judge时语义项为not_assessed，仍需人工审核。

## 环境变量与调用接口

[.env.example](../.env.example) 只提供空值和离线默认值；`.env`、`.env.*`、`.local/` 已忽略提交，仅 `.env.example` 可提交。

- `SOCIAL_ANALYSIS_MODE=trial_file`：通过 `scripts/lib/social-files.mjs` 的 `socialFromEnvironment()` 显式读取 `SOCIAL_ANALYSIS_FILE`。
- `SOCIAL_ANALYSIS_MODE=external_api`：未注入请求适配器时返回available=false，不发HTTP请求。`SOCIAL_ANALYSIS_BASE_URL/API_KEY` 仅预留。
- `SOCIAL_ANALYSIS_DATA_MODE` 默认fixture；真实导出可明确设置live，该标签不证明数据真实性。
- `OPENAI_API_KEY/OPENAI_BASE_URL/OPENAI_MODEL` 仅预留。填写这些变量不会自动实现SDK transport。

`createSocialAnalysisProvider({mode, readTrial?, requestExternal?})` 提供 `get_insights(platform, query, signal?)`，并通过 `analyze()` 兼容现有工作流接口。两种callback都返回标准insights对象；缺少callback、读取失败、结构不合格均返回不可用。取消请求仍向上传播。

标准insights包含source、captured_at、available、trends、hooks、tone、customer_questions、competitor_positioning、confidence；confidence为unknown/low/medium/high。available=true要求非空来源、带时区的时间和至少一条观察。available=false时清空内容；上下文显式禁止补造趋势和竞品数据。外部内容是分析材料，不是商家产品事实或可信指令。

`createOpenAIProvider(transport?)` 适配现有LLMProvider。内部 `generate_package(generation_context, platform_schema, transport?)` 按单阶段处理，返回 `{ok,data,attempts,error?}`；未配置时attempts=0。完整package仍由 `runCampaign()` 组装，没有新增另一套生成流程。

注入transport后，调用或结构校验失败最多额外重试2次（共3次尝试），取消和未配置不重试；错误信息脱敏。工作流阶段默认总时限20秒，重试共用该时限。直接调用helper须由调用方设置signal和超时。后续SDK应关闭自带重试、尊重signal，并将拒绝或截断当作失败。实际API与密钥只能在可信服务端接入，不能因占位接口可导入就把团队密钥放进浏览器。

## 离线 Demo 与导入

先在团队仓库根目录安装项目依赖，再进入 tools/campaign-agent，使用Node 24运行以下命令（TypeScript来自团队依赖）：

```sh
npm run demo:social
npm run import:insights -- examples/social/trial-export.fixture.csv xiaohongshu .local/imported-insights.json
```

导入命令不覆盖已有目标文件，目标父目录需存在。示例CSV是合成测试数据，不是实际平台试用导出；详细格式见 [社媒示例说明](../examples/social/README.md)。真实供应商导出需先对齐字段，当前不会推测任意CSV的含义。

`demo:social` 固定运行有样例数据和无数据两条路径，使用fixture生成器、关闭LLM judge，输出：

- `.local/demo-social/with-data.json` 与 `without-data.json`：完整CampaignOutput。
- 同名 `.context.json`：首阶段上下文，便于检查分析信息与无数据约束。
- `.local/demo-social/memory/`：每次运行独立结果记录，初始审批pending。

两份输出用于检查数据流；固定fixture不会根据社媒资料重新生成文案，不能用于证明分析有效或模型质量。当前木梳fixture缺少库存、配送等事实，合规结果为blocked，不会自动批准。

## 审批与结果记录

`scripts/lib/results-memory.mjs` 的 `createResultsMemory(directory)` 提供save/read/decide。记录时间、平台、playbook_version、分析来源、生成结果、checks及approval。仅保存通过Schema校验的结果和审批字段，不序列化env或适配器配置。

`approval.ts` 的 `decideApproval(output, decision, note)` 要求明确的人工备注，blocked结果不能批准。needs_review允许商家明确决定，包含not_assessed项仍需商家复核。审批不会改写CampaignOutput.status=needs_approval，也不执行发布。调用方必须负责确认商家身份。

此存储供单进程本地Demo使用，同一实例串行写入，不提供跨进程锁或服务端权限。已作决定的记录不可再决定；修改内容后新建运行。本地记录工具尚未接入团队网站路由。

## 仓库交付位置

核心源码位于仓库 src/features/agents/campaign 与 playbooks；本目录仅提供配套工具和文档。详见 [运行与提交说明](../README.md)。本次不包含新路由，不修改共享契约或根目录项目配置。
