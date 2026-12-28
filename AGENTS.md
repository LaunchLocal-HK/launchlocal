# LaunchLocal

Read the guide before editing. Check module ownership and verification steps.

**Team guide** · [English](docs/LaunchLocal-User-Guide.md) · [简体中文](docs/LaunchLocal-User-Guide.zh-CN.md)

Keep routes thin and business logic under src/features. Coordinate changes with the module owner.

- campaign — Scott
- agents — Nora
- tracking — Mark
- protocol — Houlai

Flag changes to shared contracts, components, design tokens and files outside your slice before editing. Reuse src/components/ui and follow approved Figma tokens. Keep credentials out of the browser bundle. Treat public/runtime as vendored code.

## Team workflow

- Verify origin points to LaunchLocal-HK/launchlocal. Start new tasks from updated main on a dedicated branch in that repository. Reuse the existing branch for PR updates. Never fork, push directly to main or force-push. Report missing Write access.
- Run npm run build and npm run typecheck. Stage only task files. Push, open a PR or merge only when explicitly requested.
- Target main. Include changed files, verification steps, the Vercel preview URL when available and outstanding risks. Flag preview authorization requests.
- Require one approval from another teammate with Write access or higher. Request fresh review after code changes. Keep the branch current, pass Build and typecheck and resolve discussions before merging. Verify production after automatic deployment.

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
