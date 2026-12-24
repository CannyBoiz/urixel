---
name: cannyboiz-typescript-style
description: "Choose Hono or NestJS when starting a backend. Use for explicit CannyBoiz TypeScript style requests or a project opt-in. Routine edits in an existing backend follow the repo."
---

# CannyBoiz TypeScript style

*Version 0.0.1 · December 2026*

## Choose the framework

Respect a framework the user already chose. In an existing backend, check the target package's `package.json` for `hono` or `@nestjs/core`. Keep that framework.

For a new backend with no decision yet, ask **Hono or NestJS?** Recommend one in a single sentence and wait for the answer before creating files or reading any references.

- **Hono** for edge or serverless deployments, cold-start constraints or a small API with one boundary.
- **NestJS** for a long-running Node server with several features, built-in integrations such as queues or scheduling, or a team familiar with Spring or Nest. Default to NestJS when the context gives no clear signal.

## Use only the guidance the task needs

- **Routine changes** follow nearby code and project checks without loading references. Test each changed route's failure cases, including missing records where applicable. Check that the numeric Problem Details status matches the HTTP response. Use the project's database checks for persistence changes.
- **pnpm dependency work** uses `cannyboiz-dependency-management`.
- **Project setup or lint configuration** uses [tooling](references/tooling.md) and the chosen framework's tooling section.
- **Style rewrites in an established project** (including “rewrite this in my style”) start with nearby implementations and tests. Apply the routine change checks above. When existing code leaves a decision open, read only the relevant section of [style](references/style.md), [Hono](references/hono.md) or [NestJS](references/nestjs.md).
- **Full style work** uses the [full guide](references/style.md) and chosen framework reference for new architecture, comprehensive reviews, explicit requests for the full guide, project requirements or missing local conventions. For a question about a single rule, read only the relevant section.
