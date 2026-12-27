# Elysia 2 is a third path, built on plain operations

`cannyboiz-typescript-style` covers Elysia 2 next to Hono and NestJS, which extends the framework question in [ADR 0002](0002-nestjs-path.md) to "Elysia, Hono or NestJS?" Its rules are plain operations and thin handlers: an exported function takes `db`, holds a feature's rules and queries, and returns an `HTTPError` class when it fails in an expected way.

Comparing versions of the same module separated what I care about from what I was used to. Thin handlers are fixed: no queries or business rules inside a route handler. Factories and dependency injection are negotiable, and a plain function that takes `db` is enough.

The evidence is small scratch projects built around deleting a Draft Lesson on real PostgreSQL. It explains the design and doesn't show that agents write better code with it.

| Elysia `2.0.0-rc.13` | Hono path's style | Plain operations |
|---|---|---|
| Source lines, without the database schema | 91 | 65 |
| Test lines | 80 | 42 |
| Eden knows which `code` belongs to a 409 | No, it sees every code in the table | Yes |

With the "must be a Draft" check removed, every fake-based test still passed. Only the PostgreSQL tests failed.

## Decisions

- **Recommend Elysia only to someone who accepts a release candidate.** NestJS stays the fallback until Elysia 2 is stable.
- **The request ID is an `x-request-id` header**, an exception to R11, because a returned `HTTPError` doesn't know the request.
- **Validation failures answer 400 `validation_failed`**, not Elysia's 422, to match the Python skill.
- **Operations know HTTP statuses.** Returning `HTTPError` ties them to Elysia. That removes the mapping layer and gives Eden exact types.
- **Bun runs the app**, while pnpm and Vitest stay. Elysia on Node needs `@elysia/node`, whose v2 is also a release candidate and is untested here.
- **The official [`elysiajs` skill](https://github.com/elysiajs/skills/tree/main/elysia) covers the API.** It is installed unmodified, and this path holds only my rules. I reviewed it at commit `1466d85`.

## Considered Options

- **The Hono path's style on Elysia**: rejected. It duplicates `HTTPError`, blurs Eden's error types and needs about twice the test code.
- **Elysia's mainstream style, with queries in handlers**: rejected. It breaks the one rule that is fixed.
- **A separate Elysia skill**: rejected for the reason in ADR 0002. The shared rules would exist twice and drift.
- **A fork of the official skill**: rejected. Elysia 2 is still changing, and upstream will track it better.

## Consequences

The paths disagree on purpose, so a reader comparing them shouldn't "fix" one toward the other:

- **Modules.** Hono wraps persistence in one data module. Elysia has plain operations in each feature folder.
- **Failures.** Hono maps Outcomes through one refusal table. Elysia returns error classes that hold their own status and `detail`.
- **Tests.** Hono and NestJS run a default tier on strict fakes and a second tier on PostgreSQL. Elysia runs one tier on PostgreSQL, so its tests need a database.

Rerun the canonical example and revisit the recommendation and the runtime when Elysia 2 is stable.
