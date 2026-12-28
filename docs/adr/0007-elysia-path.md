# Elysia 2 is an opt-in third path, built on operation functions

`cannyboiz-typescript-style` covers Elysia 2 next to Hono and NestJS, but only for a repo that already depends on it or a user who asks for it. The question in [ADR 0002](0002-nestjs-path.md) stays "Hono or NestJS?" The path's rules are operation functions and thin handlers: an exported function takes `db`, holds a feature's rules and queries, and returns an `HTTPError` class when it fails in an expected way.

Comparing versions of the same module separated what I care about from what I was used to. Thin handlers are fixed: no queries or business rules inside a route handler. Factories and dependency injection are negotiable, and a plain function that takes `db` is enough. That idea doesn't depend on Elysia. Whether the Hono path should use it too is a separate decision.

The evidence is small scratch projects built around deleting a Draft Lesson on real PostgreSQL. It explains the design and doesn't show that agents write better code with it.

| Elysia `2.0.0-rc.13` | Hono path's style | Operation functions |
|---|---|---|
| Source lines, without the database schema | 91 | 65 |
| Test lines | 80 | 42 |
| Eden knows which `code` belongs to a 409 | No, it sees every code in the table | Yes |

With the "must be a Draft" check removed, every fake-based test still passed. Only the PostgreSQL tests failed.

## Decisions

- **Elysia is never suggested.** It isn't as stable as Hono or Fastify: 2.0 is a release candidate, and I don't want it as my primary framework. An existing Elysia 2 repo or an explicit request selects the path, the way [ADR 0006](0006-fastify-guidance.md) handles Fastify.
- **The style is called operation functions**, to pair with the Hono path's factory functions and match `operations.ts`. A factory function builds an object that remembers `db`. An operation function receives `db` and does the work.
- **An operation function is at most one transaction.** `Database` and `Transaction` are separate types, so one operation can't run inside another's transaction. Shared steps are private helpers that take `tx`. The cost is that a small helper needed both inside and outside a transaction is written twice.
- **Routes call other services** and pass the result to the operation, so no transaction waits on a network call.
- **The request ID is an `x-request-id` header**, an exception to R11, because a returned `HTTPError` doesn't know the request.
- **Validation failures answer 400 `validation_failed`**, not Elysia's 422, to match the Python skill.
- **Operation functions know HTTP statuses.** Returning `HTTPError` ties them to Elysia. That removes the mapping layer and gives Eden exact types.
- **Bun runs the app**, while pnpm and Vitest stay. Elysia on Node needs `@elysia/node`, whose v2 is also a release candidate and is untested here.
- **The official [`elysiajs` skill](https://github.com/elysiajs/skills/tree/main/elysia) covers the API.** It is installed unmodified, and this path holds only my rules. I reviewed it at commit `1466d85`.

## Considered Options

- **The Hono path's style on Elysia**: rejected. It duplicates `HTTPError`, blurs Eden's error types and needs about twice the test code.
- **Elysia's mainstream style, with queries in handlers**: rejected. It breaks the one rule that is fixed.
- **One `Database` type that also accepts a transaction**, so operations can call each other: rejected. Calling an operation with `db` where `tx` was meant compiled and passed lint, and its row stayed after the transaction rolled back. With separate types that call still compiles, but no operation needs to make it.
- **Asking "Elysia, Hono or NestJS?"**: rejected. It would put a release candidate in front of someone who never asked about it.
- **Calling the style "transaction script"**, Martin Fowler's name for the closest pattern: rejected. `axes.md` already uses it to describe fat handlers.
- **A separate Elysia skill**: rejected for the reason in ADR 0002. The shared rules would exist twice and drift.
- **A fork of the official skill**: rejected. Elysia 2 is still changing, and upstream will track it better.

## Consequences

The paths disagree on purpose, so a reader comparing them shouldn't "fix" one toward the other:

- **Modules.** Hono wraps persistence in one data module. Elysia has operation functions in each feature folder.
- **Failures.** Hono maps Outcomes through one refusal table. Elysia returns error classes that hold their own status and `detail`.
- **Tests.** Hono and NestJS run a default tier on strict fakes and a second tier on PostgreSQL. Elysia runs one tier on PostgreSQL, so its tests need a database.

When Elysia 2 is stable, rerun the canonical example and revisit both the runtime and whether to suggest it.
