---
name: cannyboiz-typescript-style
description: "Use when starting a new TypeScript backend, including choosing Hono or NestJS, for explicit CannyBoiz TypeScript style requests, or when the project's instructions say its TypeScript follows this skill. Other routine edits in an existing backend follow the repo."
---

# CannyBoiz TypeScript style

*Version 0.0.2 · December 2026*

## Choose the framework

Respect a framework the user already chose. In an existing backend, check the target package's `package.json` for `hono`, `@nestjs/core` or `elysia`. Keep that framework.

Use the Elysia path only when the repo already depends on Elysia 2 or the user asks for Elysia, and don't suggest it. When the user asks for it in a new backend, say that Elysia 2 is still a release candidate. On Elysia 1, follow the repo and skip the Elysia reference.

On standalone Fastify, use Matteo Collina's `fastify-best-practices` skill or the Fastify docs for framework details, and skip the Hono and NestJS references. Where the repo leaves a choice open, keep shared Zod contracts that reject unknown request fields, Problem Details with a stable `code` and `requestId`, database-enforced invariants and HTTP tests for failure cases.

For a new backend with no decision yet, ask **Hono or NestJS?** Recommend one in a single sentence and wait for the answer before creating files or reading any references.

- **Hono** for edge or serverless deployments, cold-start constraints or a small API with one boundary.
- **NestJS** for a long-running Node server with several features, built-in integrations such as queues or scheduling, or a team familiar with Spring or Nest. Default to NestJS when the context gives no clear signal.

## Use only the guidance the task needs

If the repo's `AGENTS.md` or `CLAUDE.md` says its TypeScript follows this skill, treat every TypeScript change as full style work. Otherwise choose by task:

- **A new backend**, once the framework is chosen, uses [tooling](references/tooling.md), the [full guide](references/style.md) and the chosen framework reference.
- **Routine changes** follow nearby code and project checks without loading references. Test each changed route's failure cases, including missing records where applicable. Check that the numeric Problem Details status matches the HTTP response. Use the project's database checks for persistence changes.
- **pnpm dependency work** uses `cannyboiz-dependency-management`.
- **Tooling or lint configuration in an existing project** uses [tooling](references/tooling.md) and the chosen framework's tooling section.
- **Style rewrites in an established project** (including “rewrite this in my style”) start with nearby implementations and tests. Apply the routine change checks above. When existing code leaves a decision open, read only the relevant section of [style](references/style.md), [Hono](references/hono.md), [NestJS](references/nestjs.md) or [Elysia](references/elysia.md).
- **Full style work** means new architecture, any review against this style, an explicit request for the full guide, or a repo with no conventions to follow. Read the [full guide](references/style.md) and the chosen framework reference.
- **A question about a single rule** needs only the relevant section. To explain why the style works this way or compare it with typical TypeScript, read [axes](references/axes.md).
