# LaunchLocal

Read the guide before editing. Check module ownership and verification steps.

**Team guide** · [English](docs/LaunchLocal-User-Guide.md) · [简体中文](docs/LaunchLocal-User-Guide.zh-CN.md)

Keep routes thin and business logic under src/features. Coordinate changes with the module owner.

- campaign — Scott
- agents — Nora
- tracking — Mark
- protocol — Houlai

Flag changes to dependencies, shared contracts, components, design tokens and files outside your slice before editing. Reuse src/components/ui and follow approved Figma tokens. Use fictional seller data. Keep credentials out of the browser bundle. Treat public/runtime as vendored code.

## Team workflow

- Never fork, force-push or push to main. Stop on missing Write access or uncommitted work.
- Run `npm run build`, `npm run typecheck` and task-specific checks. Stage only task files. Exclude secrets and personal records.
- Push, open a PR, merge or deploy only on explicit request. Target main and use the [PR template](.github/pull_request_template.md). Report preview access issues.
- Before merging, sync the branch, pass CI, resolve discussions and obtain one approval from another teammate with Write access or higher. Renew approval after code changes. Verify production after deployment.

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

1. **Check the checkout.** Run `git remote -v` and `git status`. Confirm origin is LaunchLocal-HK/launchlocal. For an existing PR, switch to its original branch and skip step 2.
2. **Start a new task.** Replace the example name below. Run each command separately, stop on any error and verify the final branch name.

```sh
git switch main
git pull --ff-only origin main
git switch -c feature/campaign-creation
git branch --show-current
```

### Copy to your agent · Implement and submit a PR

```text
I am [name]. Implement [task] in [files]. Verify [expected outcome].
Follow README.md, AGENTS.md and the team guide. Ask before crossing module boundaries.
After checks pass, push the task branch and open or update its PR against main.
Return the branch, test results, PR URL and preview URL or status.
Leave review to a teammate. Do not merge or manually deploy.
```
