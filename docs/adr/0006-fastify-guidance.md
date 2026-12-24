# Use Matteo Collina’s skill for standalone Fastify

When a repo already uses standalone Fastify or the user chooses it, use [Matteo Collina’s `fastify-best-practices`](https://github.com/mcollina/skills/tree/main/skills/fastify) for framework details such as plugin encapsulation, hooks and testing with `inject()`. Collina is a [Fastify lead maintainer](https://github.com/fastify/fastify#team), and the skill lets agents read just the references a task needs.

For an undecided backend, keep asking “Hono or NestJS?” as [ADR 0002](0002-nestjs-path.md) specifies. In the [earlier evaluation](https://github.com/CannyBoiz/urixel/issues/11), all six runs without skills recommended Fastify on the same prompt. That tells us what the models recommend. None of those runs built a Fastify app or tested Collina’s skill.

## Considered Options

- **Maintain a third framework guide.** This would duplicate upstream guidance and give us another set of examples to keep current across Fastify releases.
- **Adopt Collina’s conventions wholesale.** His [schema guide](https://github.com/mcollina/skills/blob/main/skills/fastify/rules/schemas.md) prefers TypeBox, and his [error examples](https://github.com/mcollina/skills/blob/main/skills/fastify/rules/error-handling.md) use a different response format from ours.

## Consequences

Existing repo conventions take precedence. Where the repo leaves a choice open and CannyBoiz TypeScript style applies, keep shared Zod contracts that reject unknown request fields, RFC 9457 Problem Details with a stable `code` and `requestId`, database-enforced invariants and HTTP tests for failure cases.

The external skill is optional. When it is unavailable or an example conflicts with the installed Fastify version, use the [Fastify documentation](https://fastify.dev/docs/) for that version. This decision leaves the NestJS HTTP adapter choice in ADR 0002 unchanged.
