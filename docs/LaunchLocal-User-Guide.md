# LaunchLocal · Team guide

[Try the live demo](https://launchlocal-eta.vercel.app/) · [GitHub repository](https://github.com/LaunchLocal-HK/launchlocal) · [Pull requests](https://github.com/LaunchLocal-HK/launchlocal/pulls)

**Choose your task.** For a walkthrough, start with section 1. For access, see section 2. Developers should follow section 3. To delegate a task, copy a prompt from section 4.

## 1. Try the demo in one minute

You can use the public site without a GitHub account, Vercel login or API key. Use fictional data only.

1. Open the [live site](https://launchlocal-eta.vercel.app/) and choose **Create a demo campaign**.
2. Under **Product story**, enter **手工帆布袋** (handmade canvas tote). Select **Taiwan** under **Audience**.
3. Select **Generate sample caption**. The loading page may pass quickly. On the review page, look for **來自香港的小店分享** and your product name.
4. Choose **Start again** and repeat with **RedNote**. Look for **香港小店上新**. You should see different wording.
5. Choose **Approve demo · View sample results**. The dashboard shows fixed A/B examples. Even after a RedNote draft, the sample table can show TW.

**What is real?** The form, API calls and navigation work. Captions come from templates. Approval opens the dashboard without publishing anything. Sales and enquiries are illustrative. The draft is kept in the current browser tab. If the review page is empty, start again in that tab.

The separate **Campaign assistant** uses a provider key and does not power this walkthrough. Leave it closed. Never paste customer messages, credentials or private seller data into a demo or issue.

**Report a problem** in the team chat with the URL, device/browser, steps, expected and actual result, and a redacted screenshot. Say whether you tested production or a PR preview.

## 2. Choose your access level

- **Try or review the product** — use the public site. No invitation needed.
- **Contribute independently** — sign in to GitHub, [create a fork](https://github.com/LaunchLocal-HK/launchlocal/fork), work on a branch in your copy and open a pull request against LaunchLocal-HK/launchlocal main. This gives you control of your copy only. Fork previews may need approval.
- **Push branches to the shared repository** — send Houlai your GitHub username in the team chat. Accept the individual invitation within seven days. Ask Houlai to confirm Write access to the repository. Organization membership alone may not include it.

For a PR preview, open the Vercel comment on the PR. If Vercel requests authentication, ask Houlai for preview access. The production URL shows the released version only.

## 3. Developer setup and handoff

Use Git, Node.js 24 and npm. Run the following once for a fresh checkout with shared repository access. Fork users should replace LaunchLocal-HK with their own GitHub username in the clone URL.

```sh
git clone https://github.com/LaunchLocal-HK/launchlocal.git
cd launchlocal
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Stop the dev server with Ctrl+C before running a production build in the same checkout. If you already have a checkout, inspect git status and preserve any local work.

### Who owns what?

| Owner | Primary responsibility |
|---|---|
| Scott | src/features/campaign · seller form, progress, review and DM interface |
| Nora | src/features/agents · agent workflow, output validation and memory |
| Mark | src/features/tracking · attribution, metrics and dashboard |
| Houlai | src/features/protocol · browser runtime, public protocol files, integration and deployment |
| Carina | Figma tokens, UI states and visual QA |
| Kristine | Seller story, user testing, demo narrative and submission text |

Read **AGENTS.md** first. Agree on any route files in src/app before editing. Coordinate changes to shared types, components and design tokens with their owners. The current mock API is a subset of the planned contract.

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

## 4. Copy into your AI coding agent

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
