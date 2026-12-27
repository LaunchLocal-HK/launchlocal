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
- **Contribute independently** — sign in to GitHub, [create a fork](https://github.com/LaunchLocal-HK/launchlocal/fork), work on a branch in your copy and open a pull request against LaunchLocal-HK/launchlocal main. This gives you control of your copy only. Fork previews may need approval.
- **Push branches to the shared repository** — send Houlai your GitHub username in the team chat. Accept the individual invitation within seven days. Ask Houlai to confirm Write access to the repository. Organization membership alone may not include it.

For a PR preview, open the Vercel comment on the PR. If Vercel requests authentication, ask Houlai for preview access. The production URL shows the released version only.

<a id="dev"></a>

## Developer setup and handoff

Use Git, Node.js 24 and npm. Run the following once for a fresh checkout with shared repository access. Fork users should replace LaunchLocal-HK with their own GitHub username in the clone URL.

```sh
git clone https://github.com/LaunchLocal-HK/launchlocal.git
cd launchlocal
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Stop the dev server with Ctrl+C before running a production build in the same checkout. If you already have a checkout, inspect git status and preserve any local work.

### One task per pull request

Start from an up-to-date main in a clean checkout. Replace the example branch name with your own task. Fork users should sync their fork first.

```sh
git switch main
git pull --ff-only
git switch -c feature/campaign-empty-state
```

After editing, run these checks and repeat the relevant demo steps.

```sh
npm run build
npm run typecheck
git status --short
git diff --check
```

Stage only your intended files. Inspect the staged diff, commit under your own account and push the feature branch. Open a PR targeting LaunchLocal-HK/launchlocal main. Include the purpose, files, checks, preview link, screenshots for UI work and remaining risks.

**Merge requirements** — keep the branch current, pass Build and typecheck, resolve discussions and get one eligible teammate’s approval. Request a new review after pushing changes. Never force-push main. After merging, verify the production URL.

<a id="agent"></a>

## Copy into your AI coding agent

Replace the bracketed fields. Give the agent a specific task, exact files and an observable success condition. The role examples below are starting points, not assigned work.

### Developer prompt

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
Use a feature branch. Make the smallest change that meets the checks.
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

[GitHub invitations](https://docs.github.com/en/organizations/managing-membership-in-your-organization/inviting-users-to-join-your-organization) · [Fork workflow](https://docs.github.com/en/get-started/exploring-projects-on-github/contributing-to-a-project) · [Vercel Git deployments](https://vercel.com/docs/git)
