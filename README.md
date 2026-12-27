# LaunchLocal

Start with the [LaunchLocal user guide](docs/LaunchLocal-User-Guide.md) for a demo walkthrough, repository access, development steps and AI agent prompts.

Campaign studio for Hong Kong micro-sellers. Use Node 24 and npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000 and select **Create a demo campaign**. No key is required for the demo. The draft stays in the current browser tab. Approval opens fixed sample metrics without publishing anything.

- POST /api/campaign accepts productStory (1–300 characters) and targetMarket (TW or XHS). The response is a deterministic sample caption.
- GET /api/tracking returns two demo rows. Both interfaces are provisional.
- The separate assistant loads the browser runtime. No business actions or external peers are configured. Use only test data. Never publish credentials in static assets.

Run npm run build and npm run typecheck before a PR. Use npm start to serve a production build.

## Sources

[Cognizant runtime](https://github.com/cognizant-ai-labs/agentic-web/tree/a5efcf59148eebb7f37a97874532f9f6d03637df/skills/agentify-website/runtime) is vendored under public/runtime with its licenses. The Button uses the [shadcn/ui registry](https://ui.shadcn.com/r/styles/new-york-v4/button.json) with a local cn import. See SHADCN-LICENSE.md.
