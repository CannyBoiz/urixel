# Elysia path

Read this when the repo depends on Elysia 2, or the user chose Elysia for a new backend. It holds what `style.md` leaves to the path: R1, R4, R5 and R7 to R10 in full, the Elysia half of the other rules, the tooling, the pitfalls and the canonical example. A shared rule not named here applies as `style.md` states it.

The path is **operation functions and thin handlers**, with Elysia's own error classes.

## Docs and other skills

For every Elysia API detail, use the official [`elysiajs` skill](https://github.com/elysiajs/skills/tree/main/elysia). Install it unmodified alongside this one if it's missing:

```sh
pnpm dlx skills add elysiajs/skills --skill elysiajs --agent claude-code
```

A rule here wins over that skill, and the installed version's types win over both. For the current docs, start at `https://next.elysiajs.com/llms.txt`.

## Rules

```text
src/
  index.ts              Reads the environment, connects, listens
  app.ts                createApp({ db, ... }): middleware, error mapping, routes
  db.ts                 connect(), and the Database and Transaction types
  schema.ts             Drizzle tables
  routes/lessons/
    index.ts            createLessonRoutes(db): HTTP only
    operations.ts       Operation functions: rules and queries
    errors.ts           HTTPError classes with stable codes
    contracts.ts        Zod request and response schemas
test/lessons.test.ts    HTTP tests on real PostgreSQL
```

### Code style and structure

- **R1 · Operation functions.** An operation function is an exported async function that does one database job for a route, in at most one transaction. Its first parameter is `db: Database`.
  - Steps that operations share are transaction helpers: private functions that take `tx: Transaction`. The two types are separate, so passing the wrong handle to either one fails typecheck.
  - When a route also needs another service, such as storage, the route calls it and passes the result to the operation. No transaction then waits on a network call.
  - Use a factory only to wire routes, or when several functions share a client, config or state.
- **R2 · Inferred return types.** Leave the return type off operations, route factories and `createApp`. Elysia and Eden read each route's exact failures from them.
- **R3 · Names.** Route factories are `createXRoutes`. Error classes are named for the problem, such as `LessonNotDraft`. Relative imports end in `.ts`.
- **R4 · Handlers stay thin.** A handler validates, calls operations and responds. Queries and business rules live in operations. Thin means HTTP only, not an extra layer: call the operation that does the work, with no function in between that only forwards the call. Write handlers inline, so Elysia infers their types.
- **R5 · A feature owns its queries.** They live in its `operations.ts`, with no data package by default.

### Wiring

- **R7 · Pass `db` down.** `index.ts` reads the environment and connects. `createApp` passes `db` to each `createXRoutes(db)`. Routes and operations import the `Database` type, never a connected `db`.

### Failures

- **R8 · Return expected failures, throw unexpected ones.** A returned failure is part of the operation's type.
- **R9 · Failures are `HTTPError` classes.** Extend `HTTPError.id("<subject>_<problem>", status)` with a fixed `detail`. These replace the Hono path's `Outcome`, `ok` and `fail`.
- **R10 · Each class holds its own status and `detail`**, so there is no refusal table.
- **R11 · Problem Details.**
  - Every `problem()` call passes a `code`, because the helper doesn't add one.
  - The request ID is an `x-request-id` header on every response, not a body field. This is an exception to R11, because a returned `HTTPError` doesn't know the request.
  - Validation failures answer 400 `validation_failed` instead of Elysia's 422.
  - One `onError` logs every unexpected error with its request ID and answers a fixed 500. By default Elysia logs nothing, and outside `NODE_ENV=production` it puts SQL and rejected response values in the body.
- **R12 · Invariants.** Drizzle wraps the driver's error, so `23505` is on `error.cause`. The operation returns the failure.

### Types and validation

- **R13, R14 · Zod contracts in Elysia's schema slots**, not `t`. Keep them in the feature's `contracts.ts`, and move them to the shared contracts package when a frontend imports them.
- **R15 · Declare `response: { 200: schema }`** on every route that returns a body, with a strict schema. An undeclared field then answers 500 instead of leaking. Operations select the public columns and map values such as a `Date` to the contract shape.

### Testing

- **R16 · One tier: `app.handle()` on real PostgreSQL.** Each route tests every failure code it can answer. Run lint, type-checking and these tests before handoff. Migrate the test database first. Test files share it, so set Vitest's `fileParallelism: false`.
- **R17 · Use the real database.** Force a database fault by spying on the method the operation calls, such as `vi.spyOn(db, "transaction")`. Other I/O, such as storage or email, is passed into `createApp` and replaced by a strict fake.

### Security

- **R19 · Security at the edge.**
  - Set `serve.maxRequestBodySize`. Bun enforces it while listening and answers a bare 413, so check it against a running server. `app.handle()` ignores it.
  - Set security headers in `onRequest`, which reaches every other response. Elysia has no built-in middleware for them.
  - Authenticate in `onBeforeHandle` on the group. Validation runs first, so an invalid request answers 400 even without a token. Send a valid one when testing 401.
  - On `SIGTERM`, call `app.stop()`. It waits for open requests, then `onStop` closes the pool.

## Tooling

Read with [tooling.md](tooling.md) when setting up a project.

| Concern | Default | Notes |
|---|---|---|
| Version | `elysia` and each `@elysia/*` package pinned exactly | Elysia 2 is a release candidate, `2.0.0-rc.13` when this was written. See the prerelease rule in `cannyboiz-dependency-management` |
| Runtime | Bun: `bun --watch src/index.ts` in development, `bun src/index.ts` in production | pnpm and Vitest stay. On Node, `listen()` throws without `@elysia/node`, whose v2 is also a release candidate and is untested here |
| TypeScript | The latest major. The tsconfig is the snippet in tooling.md with `"types": ["bun"]`, and `"noEmit": true` in place of `rootDir` and `outDir` | Bun runs the source. Add `test/**/*.ts` to `include` |
| Lint and format | Biome, configured as below | |

### biome.json

```json
{
  "$schema": "./node_modules/@biomejs/biome/configuration_schema.json",
  "vcs": { "enabled": true, "clientKind": "git", "useIgnoreFile": true },
  "files": { "includes": ["**", "!drizzle"] },
  "formatter": { "enabled": true, "indentStyle": "space", "lineWidth": 100 },
  "linter": {
    "enabled": true,
    "rules": {
      "preset": "recommended",
      "nursery": {
        "noFloatingPromises": "error",
        "noJsRestrictedProperties": {
          "level": "error",
          "options": {
            "entries": [
              { "object": "vi", "property": "mock", "message": "R17: use the real database." }
            ]
          }
        }
      }
    }
  },
  "overrides": [
    {
      "includes": ["src/**/*.ts"],
      "linter": {
        "rules": {
          "style": { "noNonNullAssertion": "error", "noProcessEnv": "error" },
          "nursery": { "noUnsafeTypeAssertion": "error" }
        }
      }
    },
    {
      "includes": ["src/index.ts"],
      "linter": { "rules": { "style": { "noProcessEnv": "off" } } }
    },
    {
      "includes": ["**/routes/**/index.ts"],
      "linter": {
        "rules": {
          "style": {
            "noRestrictedImports": {
              "level": "error",
              "options": { "paths": { "drizzle-orm": "R4: use operations.ts." } }
            }
          },
          "nursery": {
            "noJsRestrictedProperties": {
              "level": "error",
              "options": {
                "entries": [
                  { "object": "db", "property": "select", "message": "R4: use operations.ts." },
                  { "object": "db", "property": "insert", "message": "R4: use operations.ts." },
                  { "object": "db", "property": "update", "message": "R4: use operations.ts." },
                  { "object": "db", "property": "delete", "message": "R4: use operations.ts." },
                  {
                    "object": "db",
                    "property": "transaction",
                    "message": "R4: use operations.ts."
                  },
                  { "object": "db", "property": "execute", "message": "R4: use operations.ts." },
                  { "object": "db", "property": "query", "message": "R4: use operations.ts." }
                ]
              }
            }
          }
        }
      }
    }
  ],
  "javascript": { "formatter": { "quoteStyle": "double" } },
  "assist": { "enabled": true, "actions": { "source": { "organizeImports": "on" } } }
}
```

The thin-handler rule matches the name `db`, so a renamed or destructured handle gets past it. Keep the parameter named `db`, and check for the rest in review.

## Pitfalls

| Problem | Solution |
|---|---|
| A handler ignores a returned failure. It still compiles and answers 204 | Return the operation's result directly. When success has no body, write `if (failure) return failure`. Test each failure code (R16) |
| A failure returned inside `db.transaction` after a write, which commits that write | Check before the first write. To undo one, throw inside the transaction and turn it into the failure outside (R8, R12) |
| `.beforeHandle()` on an instance | The method is `.onBeforeHandle()`. `beforeHandle` is the route option |
| Hooks registered after `.use(routes)` | Register hooks first, because they only reach later routes. `onRequest` is the exception |
| The official skill's Drizzle example, which queries an imported `db` inside the handler | Move the query to `operations.ts` and pass `db` in (R4, R7) |
| Elysia 1 examples with the handler before the options | In v2, options come before the handler |

## Canonical example: deleting and renaming Lessons

Every rule applied, with the tooling defaults. This is the shape to copy for a new feature.

```ts
// src/routes/lessons/errors.ts
import { HTTPError } from "elysia";

export class LessonNotFound extends HTTPError.id("lesson_not_found", 404) {
  readonly detail = "Lesson was not found.";
}

export class LessonNotDraft extends HTTPError.id("lesson_not_draft", 409) {
  readonly detail = "Only Draft Lessons can be deleted.";
}
```

```ts
// src/routes/lessons/contracts.ts
import { z } from "zod";

export const lessonParamsSchema = z.object({
  // The largest PostgreSQL integer.
  id: z.coerce.number().int().positive().max(2_147_483_647),
});
export const renameLessonRequestSchema = z.strictObject({ title: z.string().min(1) });
export const lessonResponseSchema = z.strictObject({
  id: z.number().int().positive(),
  title: z.string(),
});
```

```ts
// src/routes/lessons/operations.ts
import { eq } from "drizzle-orm";

import type { Database } from "../../db.ts";
import { lessons } from "../../schema.ts";
import { LessonNotDraft, LessonNotFound } from "./errors.ts";

export async function deleteDraftLesson(db: Database, id: number) {
  return db.transaction(async (tx) => {
    const [lesson] = await tx.select().from(lessons).where(eq(lessons.id, id)).for("update");
    if (!lesson) return new LessonNotFound();
    if (lesson.status !== "DRAFT") return new LessonNotDraft();

    await tx.delete(lessons).where(eq(lessons.id, id));
  });
}

export async function renameLesson(db: Database, id: number, title: string) {
  const [lesson] = await db
    .update(lessons)
    .set({ title })
    .where(eq(lessons.id, id))
    .returning({ id: lessons.id, title: lessons.title });
  return lesson ?? new LessonNotFound();
}
```

```ts
// src/routes/lessons/index.ts
import { Elysia } from "elysia";

import type { Database } from "../../db.ts";
import {
  lessonParamsSchema,
  lessonResponseSchema,
  renameLessonRequestSchema,
} from "./contracts.ts";
import { deleteDraftLesson, renameLesson } from "./operations.ts";

export function createLessonRoutes(db: Database) {
  return new Elysia({ prefix: "/lessons" })
    .delete("/:id", { params: lessonParamsSchema }, async ({ params, status }) => {
      const failure = await deleteDraftLesson(db, params.id);
      if (failure) return failure;
      return status(204, undefined);
    })
    .patch(
      "/:id",
      {
        params: lessonParamsSchema,
        body: renameLessonRequestSchema,
        response: { 200: lessonResponseSchema },
      },
      ({ params, body }) => renameLesson(db, params.id, body.title),
    );
}
```

```ts
// src/schema.ts
import { pgTable, serial, text } from "drizzle-orm/pg-core";

export const lessons = pgTable("lessons", {
  id: serial().primaryKey(),
  title: text().notNull(),
  status: text({ enum: ["DRAFT", "PUBLISHED", "ARCHIVED"] }).notNull(),
});
```

```ts
// src/db.ts
import { drizzle } from "drizzle-orm/node-postgres";

export type Database = ReturnType<typeof connect>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export function connect(url: string) {
  const db = drizzle(url);
  // Without both listeners, losing a connection ends the process: one covers idle connections,
  // the other a connection between two queries of a transaction, whose next query then fails.
  db.$client.on("error", (error) => console.error("Idle database connection lost", error));
  db.$client.on("connect", (client) => client.on("error", () => {}));
  return db;
}
```

```ts
// src/app.ts
import { Elysia, problem, ValidationError } from "elysia";

import type { Database } from "./db.ts";
import { createLessonRoutes } from "./routes/lessons/index.ts";

interface Dependencies {
  db: Database;
  adminApiToken: string;
}

export function createApp({ db, adminApiToken }: Dependencies) {
  return new Elysia({ serve: { maxRequestBodySize: 1_000_000 } })
    .onRequest(({ set }) => {
      set.headers["x-request-id"] = crypto.randomUUID();
      set.headers["x-content-type-options"] = "nosniff";
      set.headers["content-security-policy"] = "default-src 'none'; frame-ancestors 'none'";
      set.headers["strict-transport-security"] = "max-age=31536000";
    })
    .onError(ValidationError, ({ error }) => {
      // A response that breaks its own contract is our bug, so it stays a 500.
      if (error.status !== 422) return;
      return problem(400, {
        code: "validation_failed",
        detail: "The request is invalid.",
        errors: error.all.map(({ path, message }) => ({ path, message })),
      });
    })
    .onError(({ error, set }) => {
      // Expected failures carry a status below 500 and answer for themselves.
      if (error instanceof Object && "status" in error && Number(error.status) < 500) return;
      console.error(set.headers["x-request-id"], error);
      return problem(500, { code: "internal_error", detail: "An unexpected error occurred." });
    })
    .group("/api/admin", (admin) =>
      admin
        .onBeforeHandle(({ headers }) => {
          if (headers.authorization !== `Bearer ${adminApiToken}`) {
            return problem(401, { code: "unauthorized", detail: "A valid token is required." });
          }
        })
        .use(createLessonRoutes(db)),
    );
}
```

```ts
// src/index.ts
import { createApp } from "./app.ts";
import { connect } from "./db.ts";

const { DATABASE_URL, ADMIN_API_TOKEN } = process.env;
if (!DATABASE_URL || !ADMIN_API_TOKEN) throw new Error("Missing configuration");

const db = connect(DATABASE_URL);
export const app = createApp({ db, adminApiToken: ADMIN_API_TOKEN })
  .onStop(() => db.$client.end())
  .listen(3000);

process.on("SIGTERM", () => app.stop());
```

```ts
// test/lessons.test.ts
import { afterAll, beforeEach, expect, test, vi } from "vitest";

import { createApp } from "../src/app.ts";
import { connect } from "../src/db.ts";
import { lessons } from "../src/schema.ts";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL must point at a test database");
const db = connect(url);
const app = createApp({ db, adminApiToken: "t" });

function send(method: string, id: number | string, body?: unknown, token = "t") {
  return app.handle(`/api/admin/lessons/${id}`, {
    method,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function seed(status: "DRAFT" | "PUBLISHED") {
  const [lesson] = await db.insert(lessons).values({ title: "A", status }).returning();
  if (!lesson) throw new Error("Seed returned no Lesson");
  return lesson.id;
}

beforeEach(async () => {
  await db.delete(lessons);
});
afterAll(() => db.$client.end());

test("deleting a Draft Lesson removes it", async () => {
  expect((await send("DELETE", await seed("DRAFT"))).status).toBe(204);
  expect(await db.$count(lessons)).toBe(0);
});

test("deleting a Published Lesson answers 409 and keeps it", async () => {
  const response = await send("DELETE", await seed("PUBLISHED"));
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({ code: "lesson_not_draft" });
  expect(await db.$count(lessons)).toBe(1);
});

test("renaming a Lesson answers the renamed Lesson", async () => {
  const id = await seed("DRAFT");
  const response = await send("PATCH", id, { title: "B" });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ id, title: "B" });
});

test("an unknown field answers 400 validation_failed", async () => {
  const response = await send("PATCH", await seed("DRAFT"), { title: "B", x: 1 });
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ code: "validation_failed" });
});

test.each([
  ["DELETE", 999999, "t", 404, "lesson_not_found"],
  ["PATCH", 999999, "t", 404, "lesson_not_found"],
  ["DELETE", 2_147_483_648, "t", 400, "validation_failed"],
  ["PATCH", 2_147_483_648, "t", 400, "validation_failed"],
  ["DELETE", 1, "wrong", 401, "unauthorized"],
  ["PATCH", 1, "wrong", 401, "unauthorized"],
])("%s on Lesson %i with token %s answers %i %s", async (method, id, token, status, code) => {
  const response = await send(method, id, { title: "B" }, token);
  expect(response.status).toBe(status);
  expect(response.headers.get("content-type")).toBe("application/problem+json");
  expect(await response.json()).toMatchObject({ code, status });
});

test("a database failure answers 500 and logs its request ID", async () => {
  const failure = new Error("connection refused");
  vi.spyOn(db, "transaction").mockRejectedValueOnce(failure);
  const log = vi.spyOn(console, "error").mockReturnValue();
  const response = await send("DELETE", 1);
  expect(response.status).toBe(500);
  expect(await response.json()).toMatchObject({ code: "internal_error" });
  expect(log).toHaveBeenCalledWith(response.headers.get("x-request-id"), failure);
  vi.restoreAllMocks();
});
```
