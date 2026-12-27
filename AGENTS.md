# LaunchLocal

Read the guide before editing. Check module ownership and verification steps.

**Team guide** · [English](docs/LaunchLocal-User-Guide.md) · [简体中文](docs/LaunchLocal-User-Guide.zh-CN.md)

Keep routes thin and business logic under src/features. Coordinate changes with the module owner.

- campaign — Scott
- agents — Nora
- tracking — Mark
- protocol — Houlai

Flag changes to shared contracts, components, design tokens and files outside your slice before editing. Reuse src/components/ui and follow approved Figma tokens. Keep credentials out of the browser bundle. Treat public/runtime as vendored code.

Work in a small feature branch. Run npm run build and npm run typecheck. Include changed files, verification steps, preview URL when available and outstanding risks in the PR.
