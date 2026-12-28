# LaunchLocal team guide

[中文版](LaunchLocal-User-Guide.zh-CN.md) · [Live demo](https://launchlocal-eta.vercel.app/) · [Repository](https://github.com/LaunchLocal-HK/launchlocal)

| What do you need? | Start here |
|---|---|
| Try the product and give feedback | [One-minute demo](#demo) |
| Find the files you own | [Team responsibilities](#roles) · [Project tree](#tree) |
| Join the repository and submit code | [Access](#access) · [Development](#dev) |
| Delegate a task | [Copy an agent prompt](#agent) |

<a id="demo"></a>

## One-minute demo

**No login, installation or API key required.** Help a Hong Kong shop try two captions for the same tote bag.

1. [Open the site](https://launchlocal-eta.vercel.app/) and select **Create a demo campaign**.
2. Enter **手工帆布袋** (handmade canvas tote) under **Product story**. Choose **Taiwan** under **Audience**, then **Generate sample caption**. Look for “來自香港的小店分享”.
3. Select **Start again**, enter the same product and choose **RedNote**. The caption should start with “香港小店上新”.
4. Select **Approve demo · View sample results** to compare versions A and B.

> **Why does the dashboard still say TW?** It always shows fixed Taiwan examples. A template generates each caption. Approval opens the dashboard without publishing anything or recording sales.

Use fictional data and stay in the same tab to retain your draft. Skip the separate **Campaign assistant**, which requires a provider key.

**Example feedback** — On the live site in mobile Safari, I chose RedNote and expected “香港小店上新”, but the Taiwan caption appeared. Include the URL and a redacted screenshot.

<a id="roles"></a>

## Team responsibilities

Start in your primary file. Agree on changes to the routes in the last column with the affected owners first. Responsibilities include planned work beyond the current demo.

| Owner and task | Primary file | Coordinate changes here |
|---|---|---|
| **Scott** · Seller form, progress, review and DM interface | [brief.ts](../src/features/campaign/brief.ts) | [create/page.tsx](../src/app/create/page.tsx) · [running/page.tsx](../src/app/running/page.tsx) · [review/page.tsx](../src/app/review/page.tsx) |
| **Nora** · Generation, output validation and memory | [mock.ts](../src/features/agents/mock.ts) | [campaign/route.ts](../src/app/api/campaign/route.ts) |
| **Mark** · Attribution, dashboard, trends and compliance | [sample.ts](../src/features/tracking/sample.ts) | [dashboard/page.tsx](../src/app/dashboard/page.tsx) · [tracking/route.ts](../src/app/api/tracking/route.ts) |
| **Houlai** · Browser protocol, integration and deployment | [assistant.tsx](../src/features/protocol/assistant.tsx) | [campaign/route.ts](../src/app/api/campaign/route.ts) · [tracking/route.ts](../src/app/api/tracking/route.ts) |
| **Carina** · Design and visual QA | Figma screens, tokens and states | Review previews with page owners. No code edits expected. |
| **Kristine** · Research and demos | Seller stories, interviews and demo scripts | Verify claims and metrics with the team. No code edits expected. |

**Shared files**

- Houlai coordinates [public protocol files](../public/), [CI and PR templates](../.github/) and deployment settings. Keep the upstream files in `public/runtime/` intact.
- The home page, layout, global styles, icon, [button](../src/components/ui/button.tsx) and [utilities](../src/lib/utils.ts) are shared. Check visual changes with Carina and API or dependency changes with Houlai.
- For example, before Scott adds a price field, agree on type, currency and missing values with Nora and Houlai. Then update the form, mock and endpoint together. A hint text change can stay in the form.

<a id="tree"></a>

## Project tree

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

## Choose your access level

- **Try or review the product** — use the public site. No invitation needed.
- **Develop with the team.** Accept the organization invitation and confirm **Write** access with Houlai. Create one branch per task in the shared repository. Do not fork or push directly to `main`.
- **Already using a fork?** Check `origin` with `git remote -v`. If it points to your personal copy, keep your existing checkout and PR. Clone the team repository in a separate directory for new tasks.

<a id="dev"></a>

## Developer setup and handoff

Use Git, Node.js 24 and npm. Run the following once for a fresh checkout with shared repository access.

```sh
git clone https://github.com/LaunchLocal-HK/launchlocal.git
cd launchlocal
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Stop the dev server with Ctrl+C before running a production build in the same checkout. If you already have a checkout, inspect git status and preserve any local work.

### Create one branch per task

Use `feature/<short-task>` with lowercase words separated by hyphens. These examples are not pre-created branches.

| Teammate | Example branch |
|---|---|
| Houlai | `feature/protocol-integration` |
| Scott | `feature/campaign-creation` |
| Nora | `feature/agent-generation` |
| Mark | `feature/tracking-dashboard` |
| Kristine | `feature/demo-market-update` |
| Carina | `feature/ui-redesign` |

1. **Check the checkout.** Run `git remote -v` and `git status`. Confirm origin points to the team repository and the working tree is clean. For an existing PR, switch to its original branch and skip step 2.
2. **Start a new task.** Replace the example name below. Run each command separately, stop on any error and verify the final branch name.

```sh
git switch main
git pull --ff-only origin main
git switch -c feature/campaign-creation
git branch --show-current
```

After editing, run these checks and repeat the relevant demo steps.

```sh
npm run build
npm run typecheck
git status --short
git diff --check
```

### From commit to production

1. **Push your branch.** Stage only intended files and inspect `git diff --cached`. Commit, then run `git push -u origin HEAD` on your task branch.
2. **Open a PR** targeting `main` in the team repository. Include the purpose, files, verification steps, risks and screenshots for UI changes.
3. **Check the preview.** Share the URL from the Vercel PR comment with your reviewer. Ask Houlai for help if login or deployment approval is required. Existing fork PRs may still need authorization.
4. **Ask one other teammate with Write access or higher** to review. Houlai is optional. After checking the changes, the reviewer selects **Files changed → Review changes → Approve → Submit review**. Authors cannot self-approve. Request another review after pushing code changes.
5. **Merge and verify.** Keep the branch current, pass Build and typecheck, resolve discussions and obtain one valid approval. After merging into `main`, wait for Vercel to deploy and verify the production site.

<a id="agent"></a>

## Copy into your AI coding agent

Replace the bracketed fields. Give the agent a specific task, exact files and an observable success condition. The role examples below are starting points, not assigned work.

### Copy to your agent · Implement and submit a PR

```text
I am [name]. My task is [task]. Success means [observable outcome].
Read README.md, AGENTS.md and the team guide in docs/. Check ownership and git status.
Verify origin is LaunchLocal-HK/launchlocal. Do not fork. Stop and report missing access,
uncommitted work or changes that would cross module boundaries.
For new work, branch from updated main using feature/<short-task>. Reuse the branch for an existing PR.
Limit edits to this task. Run npm run build and npm run typecheck and verify the outcome.
If checks pass, commit only task files, excluding secrets and personal notes.
Push the task branch and open or update a PR targeting main.
Return the branch name, check results, PR URL and Vercel preview URL or preview status.
Leave approval to another teammate with Write access. Never push to main, force-push, merge or manually deploy.
```

### Local work with a PR draft only

```text
Work on LaunchLocal as [name], responsible for [module].
Read AGENTS.md and README.md first. Inspect git status, branch, relevant
code and existing tests. Preserve other people's work.
Task: [one user-visible outcome]
Allowed files: [exact paths]
Contract or design reference: [approved type, example or Figma link]
Acceptance checks: [normal case and failure case]

State assumptions and list planned edits before coding. Ask if the
requirements conflict or if you need to touch files outside scope.
Verify origin points to LaunchLocal-HK/launchlocal. Use a task branch
in that repository. Do not fork or push to main. Report missing Write
access. Make the smallest change that meets the checks.
Reuse existing components. Keep routes thin. Treat public/runtime as
vendored. Do not change shared contracts, tokens or dependencies without
agreement. Keep secrets and real seller data out of code and test inputs.
Run npm run build and npm run typecheck, then test the acceptance cases.
Report changed files, evidence, failures, untested items and a draft PR
description. Distinguish mock responses from live calls.
Do not push, open a PR, merge or deploy unless I explicitly request it.
```

### Role-specific examples

- **Scott** — Test a blank product story and a valid Taiwan submission. Verify navigation and the recovery path without changing the API.
- **Nora** — Check the current mock against the approved output schema. List missing fields before changing any contract.
- **Mark** — Compare the dashboard with GET /api/tracking. Confirm both versions match and sample metrics are labelled.
- **Houlai** — Check the public manifest, linked network file, CORS and browser runtime. Report external calls separately from scripted checks.

### Read-only design and product review

```text
Review LaunchLocal as [Carina or Kristine]. Use [URL] and [Figma frame
or seller scenario]. Use fictional data. Do not edit code, publish content,
send messages or supply an API key.
Walk through creation, review and sample results. For design QA, compare
spacing, typography, responsive layout and loading/error states with the
provided design. For product QA, identify confusing steps and claims that
might make mock results sound real.
Return a prioritized list with page, reproduction steps, expected result,
observed result and suggested owner. Mark inaccessible pages and missing
references as unverified. Finish with Done / Next / Blockers.
```

### Before handing off

Post three lines in the team chat. **Done** should include a PR or evidence. **Next** should name the next check. **Blockers** should say who can help and what decision is needed.

[GitHub invitations](https://docs.github.com/en/organizations/managing-membership-in-your-organization/inviting-users-to-join-your-organization) · [GitHub flow](https://docs.github.com/en/get-started/using-github/github-flow) · [Vercel Git deployments](https://vercel.com/docs/git)
