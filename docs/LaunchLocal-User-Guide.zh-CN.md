# LaunchLocal 团队指南

[英文版](LaunchLocal-User-Guide.md) · [在线体验](https://launchlocal-eta.vercel.app/) · [代码仓库](https://github.com/LaunchLocal-HK/launchlocal)

| 我想做什么 | 从这里开始 |
|---|---|
| 体验产品，给出反馈 | [一分钟体验](#demo) |
| 确认自己能改哪些文件 | [六人分工](#roles) · [目录树](#tree) |
| 加入仓库，提交代码 | [获取权限](#access) · [开发流程](#dev) |
| 把任务交给编程助手 | [复制任务指令](#agent) |

<a id="demo"></a>

## 一分钟体验

**无需登录、安装软件或填写密钥。** 这次你要帮一家香港小店为同一款帆布袋试写两版文案。

1. [打开网站](https://launchlocal-eta.vercel.app/)，点 **Create a demo campaign**。
2. 在 **Product story** 填入“手工帆布袋”，在 **Audience** 选择 **Taiwan**。点 **Generate sample caption**，检查文案是否以“來自香港的小店分享”开头。
3. 点 **Start again**，输入相同商品，改选 **RedNote**。开头应变为“香港小店上新”。
4. 点 **Approve demo · View sample results**，查看 A、B 两组数据。

> **为什么选择小红书后，看板还是台湾？** 看板始终使用固定的台湾示例数据。文案由模板生成，确认后不会发布，也不会产生真实销售记录。

请用虚构数据，保持在同一个标签页。独立的 **Campaign assistant** 需要模型密钥，本次体验可以跳过。

**反馈示例**：我用手机在正式站选了 RedNote，预期看到“香港小店上新”，实际仍显示台湾文案。附上网址、浏览器和脱敏截图即可。

<a id="roles"></a>

## 六人分工

先找自己的主责文件。要改右栏里的页面或接口，请先和相关负责人确认范围。表中包含后续计划，当前仅实现了演示流程。

| 成员与任务 | 主责文件 | 需协调的页面或接口 |
|---|---|---|
| **Scott** · 商家表单、进度、审核和私信界面 | [brief.ts](../src/features/campaign/brief.ts) | [create/page.tsx](../src/app/create/page.tsx) · [running/page.tsx](../src/app/running/page.tsx) · [review/page.tsx](../src/app/review/page.tsx) |
| **Nora** · 生成逻辑、输出校验与记忆 | [mock.ts](../src/features/agents/mock.ts) | [campaign/route.ts](../src/app/api/campaign/route.ts) |
| **Mark** · 归因、看板、趋势与合规 | [sample.ts](../src/features/tracking/sample.ts) | [dashboard/page.tsx](../src/app/dashboard/page.tsx) · [tracking/route.ts](../src/app/api/tracking/route.ts) |
| **Houlai** · 浏览器协议、接口集成与部署 | [assistant.tsx](../src/features/protocol/assistant.tsx) | [campaign/route.ts](../src/app/api/campaign/route.ts) · [tracking/route.ts](../src/app/api/tracking/route.ts) |
| **Carina** · 设计与视觉验收 | Figma 设计稿和界面状态 | 与页面负责人核对预览，默认无需改代码 |
| **Kristine** · 用户研究与演示 | 商家故事、访谈和演示脚本 | 和团队核对功能与数据，默认无需改代码 |

**共享文件怎么改？**

- Houlai 统筹 [公开协议文件](../public/)、[自动检查和提交模板](../.github/) 及部署配置。保留官方 `public/runtime/` 原样。
- 首页、全局布局、样式、图标、[按钮](../src/components/ui/button.tsx)和[工具函数](../src/lib/utils.ts)由团队共用。涉及视觉的改动先找 Carina，涉及接口或依赖的改动先找 Houlai。
- 例如，Scott 要增加“售价”字段，应先和 Nora、Houlai 确认字段类型、币种和空值处理，再一起改表单、模拟数据和接口。只改提示语则无需动接口。

<a id="tree"></a>

## 项目目录

```text
launchlocal/
├── README.md · AGENTS.md · docs/
├── .github/
│   ├── workflows/ci.yml
│   └── pull_request_template.md
├── public/
│   ├── agent-manifest.json · launchlocal.network.json · links.json
│   └── runtime/
└── src/
    ├── features/
    │   ├── campaign/brief.ts          Scott
    │   ├── agents/mock.ts             Nora
    │   ├── tracking/sample.ts         Mark
    │   └── protocol/assistant.tsx     Houlai
    ├── app/
    │   ├── page.tsx · layout.tsx · globals.css · icon.svg
    │   ├── create/page.tsx · running/page.tsx · review/page.tsx
    │   ├── dashboard/page.tsx
    │   └── api/
    │       ├── campaign/route.ts
    │       └── tracking/route.ts
    ├── components/ui/button.tsx
    └── lib/utils.ts
```

<a id="access"></a>

## 如何找到和加入仓库

- 只看网站或阅读公开代码，无需加入组织。登录 GitHub 后可在头像菜单中选择 **Your organizations**（你的组织），进入 **LaunchLocal-HK → Repositories → launchlocal**。也可收藏文首链接。
- **参与开发**。接受组织邀请后，向 Houlai 确认仓库的 **Write** 权限。直接在团队仓库创建分支，每个任务一个分支。不要 Fork 或直接推送 `main`。
- **已有个人副本**。用 `git remote -v` 检查 `origin`。若指向个人副本，保留原目录和已有 PR，在另一个目录克隆团队仓库做新任务。

<a id="dev"></a>

## 本地开发与提交

安装 Git、Node.js 24 和 npm。在新目录中克隆团队仓库。

```sh
git clone https://github.com/LaunchLocal-HK/launchlocal.git
cd launchlocal
npm ci
npm run dev
```

浏览器打开 http://localhost:3000 。已有本地仓库的同学不必重复克隆。先检查工作区，保留未提交改动。使用个人 GitHub 账号提交。

### 每个任务创建一个分支

用 `feature/<任务简述>` 命名，英文小写，单词之间用连字符。以下是示例，分支尚未预建。

| 成员 | 分支示例 |
|---|---|
| Houlai | `feature/protocol-integration` |
| Scott | `feature/campaign-creation` |
| Nora | `feature/agent-generation` |
| Mark | `feature/tracking-dashboard` |
| Kristine | `feature/demo-market-update` |
| Carina | `feature/ui-redesign` |

1. **检查仓库**。运行 `git remote -v` 和 `git status`。确认 origin 指向团队仓库，工作区干净。若在更新已有 PR，切换到该 PR 的原分支，跳过下一步。
2. **新建分支**。把下面的示例名换成本次任务名。逐行执行，任何一步失败就停下。最后确认当前分支名。

```sh
git switch main
git pull --ff-only origin main
git switch -c feature/campaign-creation
git branch --show-current
```

完成后按 Ctrl+C 停止开发服务，再执行检查。

```sh
npm run build
npm run typecheck
git diff --check
git status --short
```

### 从提交到上线

1. **提交并推送**。只暂存本次改动，用 `git diff --cached` 复核。提交后在任务分支运行 `git push -u origin HEAD`。
2. **创建 PR**。在 GitHub 选择团队仓库的 `main` 作为目标。写明目的、改动文件、验证步骤和风险。界面改动附截图。
3. **检查预览**。在 PR 的 Vercel 评论中找到预览链接，发给审核人。若需要登录或部署授权，请联系 Houlai。已有的 Fork PR 仍可能需要授权。
4. **请一位队友审核**。任选一位拥有 Write 或更高权限的其他队友，无需指定 Houlai。审核人检查改动后，点击 **Files changed → Review changes → Approve → Submit review**。作者不能自批。推送新的代码改动后，请重新申请审核。
5. **合并并验证**。确保分支与主分支同步、Build and typecheck 通过、讨论已解决且有一份有效批准。合并到 `main` 后，等待 Vercel 自动部署并在正式站复测。

<a id="agent"></a>

## 交给编程助手的指令

先将方括号替换为本次任务的具体内容。可直接把本文件交给助手。

### 复制给 Agent · 完成开发并提交 PR

```text
我是［姓名］，任务是［任务内容］，验收标准是［可验证的结果］。
先读 README.md、AGENTS.md 和 docs/ 中的团队指南，核对分工和工作区。
确认 origin 指向 LaunchLocal-HK/launchlocal。不要 Fork。权限不足、存在未提交改动或需跨模块修改时，先停下说明。
新任务从最新 main 创建 feature/英文任务名 分支，更新已有 PR 时沿用原分支。
仅修改任务相关文件，运行 npm run build、npm run typecheck 并验证验收标准。
通过后仅提交相关文件，排除密钥和个人记录。推送任务分支，向 main 创建或更新 PR。
返回分支名、检查结果、PR 和 Vercel 预览链接。预览未就绪时说明状态。
等待另一名有写权限的队友批准。不要推送 main、强推、合并或手动部署。
```

### 仅本地开发，生成 PR 草稿

```text
我是 LaunchLocal 的［姓名］，负责［模块］。
先读取 AGENTS.md、README.md 和团队指南，再检查当前分支、工作区、相关代码与测试。
本次目标为［一个可以观察到的结果］。
允许修改的文件为［具体路径］。
遵循的接口或设计稿为［已确认的字段、样例或设计链接］。
验收条件为［正常情况］和［异常情况］。

动手前列出假设、计划修改的文件和原因。若要求冲突或需要越界，先询问。
确认 origin 指向 LaunchLocal-HK/launchlocal。在团队仓库的任务分支工作，不要 Fork 或直接推送 main。若缺少 Write 权限，先报告。保留其他人的改动，只做本次任务所需的最小修改。
复用共享组件。未经协调不要改变数据接口、设计规范、依赖或官方运行时。
不使用真实商家数据，不提交密钥、环境文件或个人记录。
执行 npm run build 和 npm run typecheck，并按验收条件测试。
汇报修改文件、实测证据、失败项、未验证项及合并请求草稿，区分模拟数据与真实调用。
未经我明确要求，不推送、不创建合并请求、不合并、不部署。
```

**任务示例**

- Scott：验证空白商品描述无法提交，并确认有效输入能到达审核页。
- Nora：对照已批准的输出结构，列出当前模拟响应缺少的字段，暂不修改接口。
- Mark：对照追踪接口检查两组看板数据，确认示例标识清楚。
- Houlai：检查公开清单、网络文件、跨域响应头和浏览器运行时，单独报告真实跨站调用结果。

### 设计与产品验收

```text
请以［Carina 或 Kristine］的职责检查 LaunchLocal。
测试网址为［链接］，参考材料为［设计稿或商家场景］。
仅使用虚构数据，不改代码、不发布、不发消息、不输入密钥。
依次体验创建、审核和查看示例结果。
设计验收请检查间距、字体、移动端布局、加载和错误状态。
产品验收请标出容易误解的步骤，以及可能让用户误以为模拟数据是真实结果的表述。
按优先级报告页面、复现步骤、预期、实际结果和建议负责人。
无法访问的页面或未提供的参考资料要标为未验证。
最后用已完成、下一步、阻塞事项三行汇报。
```

## 每日同步

- 已完成：说明实际结果，附合并请求、预览链接或截图。
- 下一步：写明下一项交付及预计时间。
- 阻塞事项：说明需要哪位队友确认什么，没有则写“无”。
