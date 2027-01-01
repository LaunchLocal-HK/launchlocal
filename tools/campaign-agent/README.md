# Campaign Agent output update

This update covers the five-part campaign package, complete copy assets, compliance checks, A/B direction, tracking compatibility and draft playbook source coverage. It does not add social-data acquisition, analysis pipelines or OpenAI integration.

Core sources: [campaign](../../src/features/agents/campaign/) and [playbooks](../../src/features/agents/playbooks/). The existing LLMProvider remains an injected dependency; fixture tests do not call a real model. Previously delivered provider placeholders and local tools remain unchanged.

Use `outputProfile: 'complete'` for hook, caption, video script, community post, landing-page copy and relevant trade-term explanations. Omitted profile retains legacy behavior. Social evidence is optional; absence of evidence is not converted into claimed trends or frequent customer questions.

## Run

Use Node 24 and the team's installed TypeScript. At repository root, install its existing dependencies, then:

```sh
npm --prefix tools/campaign-agent run typecheck
npm --prefix tools/campaign-agent test
npm --prefix tools/campaign-agent run demo:independent
npm --prefix tools/campaign-agent run demo:ab
npm --prefix tools/campaign-agent run schemas
```

The independent demo uses the handwritten wooden-comb fixture to exercise three platforms × A/B with no social provider. Outputs under `.local/` must not be committed. Missing stock, shipping or after-sales facts remain missing and can block approval. This is structural verification, not real model output or proof of platform copy quality.

Preserve repository build scripts and tsconfig, including PR #12's Next.js compatibility changes if merged. Root website build/typecheck and integration checks must be run on the actual PR branch; module checks alone do not establish website compatibility.

## Review

- [Submission scope](docs/OUTPUT_ONLY_SCOPE.md)
- [Input/output contract](docs/CONTRACTS.md)
- [Complete package and A/B](docs/PACKAGE_COMPLETION_AB.md)
- [Tracking compatibility](docs/TRACKING_COMPATIBILITY.md)
- [Playbook source coverage](docs/playbooks/SOURCE_COVERAGE.md)

Runtime must explicitly select complete mode, use its response schema, project shared fields and preserve extra diagnostics. Empty safeRewrite requires manual action. Pass tracking.assets to preserve assigned identifiers; utmUrl is a separate derivative. Playbooks remain draft. Real model transport, social-data processing, website UI/contract integration, production storage and approval authorization are outside this submission.
