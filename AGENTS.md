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
