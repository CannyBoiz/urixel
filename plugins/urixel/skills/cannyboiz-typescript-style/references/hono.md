# Hono path

Read this when the repo depends on `hono`, or the user chose Hono for a new backend. It holds what `style.md` leaves to the path: R1, R4, R5 and R7 to R10 in full, the Hono half of R3 and R13 to R19, the tooling, the pitfalls and the canonical example.

**Operation functions and thin handlers**, with factory functions for what is held between calls. Rules are labelled **KEEP** or **PURIST**, as in `style.md`.

## Docs and other skills

For Hono API details, use the official `hono` skill from the Hono team, and hono.dev. Install the skill alongside this one if it's missing (`claude plugin install hono --marketplace honojs/skills`). To read the docs, fetch the index at `https://hono.dev/llms.txt`, then request individual pages with the `Accept: text/markdown` header.

## Rules

### Code style

#### R1 · Operation functions for the database, factory functions for what is held (PURIST)

- **Operation function.** An exported async function that does one database job for a route, in at most one transaction, such as `createSource(db, input)`. Its first parameter is `db: Database`, and it keeps nothing between calls.
- **Transaction helper.** A private function that takes `tx: Transaction` and does one step, for steps that operations share. The two types are separate, so passing the wrong handle to either one fails typecheck.
- **Factory function.** `createX(options): X`, where `X` is an interface. Use one when something is held between calls: a client, config or state. Private state lives in the closure, and test fakes are factories too (`createFakeStorage()`).
- When a route also needs another service, such as storage, the route calls it and passes the result to the operation. No transaction then waits on a network call.
- Write a class only where a library requires one (`new Hono()`, `new S3Client()`). Constructor parameter properties are out with the rest of non-erasable syntax (R2).

**Why.** A factory whose only state is `db` builds an object nobody needs. One that holds a client gives the same encapsulation as a C# class behind an interface, without `this`, `new` or a container.

```ts
// Shape only: it holds a client, so it is a factory. Method names are illustrative.
export interface Storage {
  createUploadUrl(key: string, sizeBytes: number): Promise<string>;
  deleteObject(key: string): Promise<void>;
}

export function createS3Storage(options: { region: string; bucket: string }): Storage {
  const client = new S3Client({ region: options.region });
  return {
    async createUploadUrl(key, sizeBytes) { /* presign with client */ },
    async deleteObject(key) { /* delete with client */ },
  };
}
```

#### R3 · Naming and file conventions, the Hono half (KEEP)

- A factory is `createX(options)`, named for what it builds. A route factory is `create<Boundary><Resource>Routes`, for example `createAdminSourceRoutes`.
- An operation is a verb and its subject, and takes `db` first: `createSource(db, input)`, `deleteDraftLesson(db, id)`.
- Write named and exported functions as declarations; small local helpers may be arrow functions.
- Tests are `*.test.ts`.
- Relative imports include the `.ts` extension; `rewriteRelativeImportExtensions` makes `tsc` emit `.js`.
- An expected failure's code is its Outcome code (R9).

### Structure

#### R4 · Handlers stay thin (KEEP)

A handler validates input, calls operation functions and injected clients, maps their outcomes and responds. Queries and business rules live in operation functions, never in a handler. A handler may orchestrate several calls, for example reading a record, inspecting the stored object through Storage, then completing the record. Move such a sequence into a backend function when a second route needs the same one. Database changes that must all happen or not at all are one operation (R12). Write each handler inline in its route definition, so Hono infers its path params and validated input; a handler written as a separate controller function loses them without an error. Chain a module's routes on one `new Hono<Env>()` expression, so the app's type carries every route.

**Why.** Every rule lives in one place. A function that only forwards a call is ceremony without payoff.

#### R5 · One package owns persistence (KEEP)

One workspace package owns the ORM, schema, migrations and connection pool, and it is the only package depending on the database driver. It exports `connect`, the `Database` type, the operation functions, the `Outcome` type and the error predicates the HTTP layer needs (such as `isDatabaseUnavailable`), plus a testing entry. It doesn't export its tables, so a handler has nothing to build a query from. Operation functions return results and outcomes, never HTTP responses. Group them by feature, one file each.

**Why.** The package system enforces the boundary, instead of discipline. Raw SQL through `db.execute` still compiles in a handler, so the lint rule below covers that.

```json
"exports": {
  ".": {
    "types": "./src/index.ts",
    "default": "./dist/src/index.js"
  },
  "./testing": {
    "types": "./src/testing.ts",
    "default": "./dist/src/testing.js"
  }
}
```

### Wiring

#### R7 · Pass dependencies in; wire once in a composition root (KEEP)

Parse `process.env` once in `apps/backend/src/index.ts`, which also connects and creates the I/O clients. `createApp` receives `db` and the clients and passes each route factory what it needs. No module-level singletons, no DI container.

**Why.** Tests build the app with a test database and fake clients, and the order of startup and shutdown is explicit.

```ts
// apps/backend/src/index.ts
const { database, pool } = connect(config.databaseUrl, config.requestTimeoutMs);
const app = createApp({
  db: database,
  adminApiToken: config.adminApiToken,
  timeoutMs: config.requestTimeoutMs,
});
const server = serve({ fetch: app.fetch, port: config.port });
process.on("SIGTERM", () => server.close(() => void pool.end()));
```

**Bound every request in one place.** Hono's `timeout` middleware answers 503 `request_timed_out`. It stops waiting without cancelling, so the database's own limits must end first. Otherwise a write that answered 503 can still commit. A handler that makes several calls needs shorter limits still, because its last write can start late. Give other clients a timeout too, and check for their errors before `isDatabaseUnavailable`, which also matches a refused connection to another service.

```ts
// packages/data/src/db/connect.ts
export type Database = ReturnType<typeof connect>["database"];
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export function connect(databaseUrl: string, requestTimeoutMs: number) {
  // The wait for a connection and the transaction each get half of the request's time.
  const limitMs = Math.ceil(requestTimeoutMs / 2);
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: limitMs,
    // PostgreSQL 17 and later. It rolls back and answers 25P04, which isDatabaseUnavailable knows.
    options: `-c transaction_timeout=${limitMs}`,
  });
  // Without both listeners, losing a connection ends the process: one covers idle connections,
  // the other a connection between two queries of a transaction, whose next query then fails.
  pool.on("error", (error) => console.error("Idle database connection lost", error));
  pool.on("connect", (client) => client.on("error", () => {}));
  return { database: drizzle({ client: pool }), pool };
}
```

### Failures

#### R8 · Return expected failures, throw unexpected ones (KEEP)

Failures that are part of the domain (not found, conflict, not editable, unsupported language) are returned as outcomes (R9). Failures that mean something is broken (the database is down, a bug, malformed data from a dependency) are thrown and handled once, in the global error handler.

Inside a transaction, check for expected failures before the first write. A failure returned after a write commits that write. To undo it, throw inside the transaction and return the failure outside it.

**Why.** Expected failures appear in the operation's type, so the compiler makes callers handle them. Unexpected ones stay out of every signature.

#### R9 · Outcomes are a discriminated union (KEEP)

An operation that can fail in an expected way returns an `Outcome`, and callers branch on `result.ok`. The data package's `outcome.ts` exports the type and two helpers:

```ts
// packages/data/src/outcome.ts
export type Outcome<Value, Code extends string> =
  { ok: true; value: Value } | { ok: false; code: Code };

export function ok<Value>(value: Value) {
  return { ok: true as const, value };
}

export function fail<Code extends string>(code: Code) {
  return { ok: false as const, code };
}
```

- An operation that can fail writes its failures in its return type: `Promise<Outcome<SourceResponse, "source_url_conflict">>`. A reader sees them in the signature, and a code that belongs to another operation fails typecheck. Transaction helpers keep inferred return types (R2).
- Return `ok(value)` and `fail("source_url_conflict")`. In a helper, a bare object literal widens `ok` to `boolean`; these keep the literal types.
- An operation with no result returns `Outcome<undefined, Code>`, through `ok(undefined)`.
- A failure that carries data is one more union member next to the `Outcome`, built by spreading `fail`. Its route answers it before `refuse` (R10).

```ts
// Shape only: a failure that carries data.
export async function patchLesson(db: Database, id: number, input: PatchLessonRequest): Promise<
  | Outcome<LessonDetail, "lesson_not_found" | "lesson_not_editable">
  | { ok: false; code: "lesson_publication_incomplete"; missing: FieldError[] }
> {
  // Next to its other failures:
  return { ...fail("lesson_publication_incomplete"), missing };
}
```

**Why.** Every expected failure has one shape, the same idea as Zod's `safeParse` result. Mixing bare codes into success types (`Source | "source_url_conflict"`, told apart with `typeof`) depends on an unwritten rule that no success value is a string. Once one is, `string | "source_url_conflict"` collapses to `string`, and a failure looks like a value.

#### R10 · One refusal table maps outcome codes to Problem Details (KEEP)

One file, such as `errors/problem-details.ts`, holds the status and `detail` of every outcome code:

```ts
type Refusal = readonly [status: ContentfulStatusCode, detail: string];

const refusals = {
  lesson_not_found: [404, "Lesson was not found."],
  lesson_not_draft: [409, "Only Draft Lessons can be deleted."],
  source_url_conflict: [409, "A Source with this URL already exists."],
} satisfies Record<string, Refusal>;
// `refuse` accepts only these codes, so a new failure code fails typecheck until it has a row.
type OutcomeCode = keyof typeof refusals;

// Answers a code from `overrides`, or else from the shared table.
export function refuseWith(overrides: Partial<Record<OutcomeCode, Refusal>>) {
  return (c: Context<RequestIdEnvironment>, code: OutcomeCode) => {
    const [status, detail] = overrides[code] ?? refusals[code];
    return problem(c, status, code, detail);
  };
}

export const refuse = refuseWith({});
```

- A handler answers an outcome with `return refuse(c, result.code)`.
- A route that deliberately answers a code differently declares the override at the top of its file: `const refuseDeletion = refuseWith({ lesson_not_editable: [409, "Only Draft Lessons can be deleted."] })`.
- A code that needs a different Problem Details shape (an `errors` list) is answered by its route in an `if` before `refuse`, and stays out of the table.
- Remove a row when its last operation goes. A leftover row still compiles.

The same file holds the global error handler for what is thrown (R8). Hono's own middleware throws its 4xx answers there too: `bearerAuth` for a missing, wrong or malformed token, `bodyLimit`, `csrf`, and the validator for malformed JSON. A handler that answers 500 to everything turns them all into server errors. `problem()` takes the title from Node's `STATUS_CODES`.

```ts
// apps/backend/src/errors/problem-details.ts, registered with app.onError(handleError)
export function handleError(error: Error, c: Context<RequestIdEnvironment>) {
  // Thrown by Hono's middleware. The status decides the code, such as `unauthorized`.
  if (error instanceof HTTPException && error.status < 500) {
    const title = STATUS_CODES[error.status] ?? "Request Failed";
    const challenge = error.getResponse().headers.get("WWW-Authenticate");
    if (challenge) c.header("WWW-Authenticate", challenge);
    return problem(c, error.status, title.toLowerCase().replaceAll(" ", "_"), `${title}.`);
  }
  console.error(`requestId=${c.get("requestId")}`, error);
  // Thrown by timeout(timeoutMs, new HTTPException(503)).
  if (error instanceof HTTPException && error.status === 503) {
    return problem(c, 503, "request_timed_out", "The request took too long.");
  }
  if (isDatabaseUnavailable(error)) {
    return problem(c, 503, "database_unavailable", "The database is unavailable.");
  }
  return problem(c, 500, "internal_error", "An unexpected error occurred.");
}
```

**Why.** Each status and detail is written once, and a missing row is a type error at the route that needs it.

### Types and validation

#### R13 · Contracts, the Hono half (KEEP)

Hono's RPC client (`hc`) can derive a TypeScript client's types from the routes, but it can't serve clients written in other languages, so the shared schemas stay the contract. Treat `hc` as an optional convenience for TypeScript consumers only.

#### R14 · Validation carries the type, the Hono half (PURIST)

Validation middleware carries the schema's output type, so `c.req.valid("json")` already has it.

```ts
// apps/backend/src/middleware/validation.ts
// Returns sValidator's inferred type, so handlers get the schema's output with no casts.
export function validateRequest<Target extends "json" | "param" | "query", Schema extends ZodType>(
  target: Target,
  schema: Schema,
) {
  return sValidator(target, schema, (result, c: Context<RequestIdEnvironment>) => {
    if (result.success) return;
    const errors = result.error.map(({ path = [], message }) => ({
      path: path.map((part) => String(typeof part === "object" ? part.key : part)).join("."),
      message,
    }));
    return problem(c, 400, "request_invalid", "The request has invalid fields.", { errors });
  });
}

export function validateJson<Schema extends ZodType>(schema: Schema) {
  return validateRequest("json", schema);
}
```

#### R15 · Operation functions parse their results (KEEP)

An operation function maps its rows to the contract shape and parses them with the strict response schema, so every route returns a parsed value. Transaction helpers return rows, which other operations can use.

#### R18 · Type tests, the Hono half (KEEP)

`validateRequest` and `validateJson` pass `sValidator`'s generics through, so they get a type test. `refuseWith` only composes built-in utility types (R10) and needs none. A type test for `validateJson`:

```ts
// apps/backend/src/middleware/validation.test-d.ts
import { type CreateSourceRequest, createSourceRequestSchema } from "@app/contracts";
import { Hono } from "hono";
import { expectTypeOf, test } from "vitest";

import { validateJson } from "./validation.ts";

test("validateJson gives the handler the schema's output type", () => {
  new Hono().post("/", validateJson(createSourceRequestSchema), (c) => {
    expectTypeOf(c.req.valid("json")).toEqualTypeOf<CreateSourceRequest>();
    return c.body(null);
  });
});
```

### Testing

#### R16 · HTTP tests, the Hono half (PURIST)

One tier: route tests call `app.request(...)` on the app that `createApp` builds, on real PostgreSQL. Run lint, type-checking and these tests before handoff. Test files share the database, so set Vitest's `fileParallelism: false` and empty the tables before each test. Set up what no route can through the data package's testing entry.

An operation that reads a row and then changes it gets one test where another transaction changes that row in between. No other test notices a missing row lock.

#### R17 · Strict fakes, the Hono half (PURIST)

Use the real database. Force a database fault by spying on the method the operation calls, such as `vi.spyOn(db, "transaction")`. Other I/O, such as storage or email, is passed into `createApp` and replaced by a strict fake:

```ts
// Shape only, for the Storage in R1.
// Every operation rejects unless the test overrides it, so an unexpected call fails loudly.
export function createFakeStorage(overrides: Partial<Storage> = {}): Storage {
  return {
    createUploadUrl: () => Promise.reject(new Error("createUploadUrl not used")),
    deleteObject: () => Promise.reject(new Error("deleteObject not used")),
    ...overrides,
  };
}
```

### Security

#### R19 · Security at the edge, the Hono half (KEEP)

- Limit the body size with Hono's `bodyLimit` middleware, and set security headers with `secureHeaders`.
- Authenticate and authorize protected routes in middleware. `bearerAuth` throws its 401, so the error handler has to answer it (R10).
- In greenfield projects, the built-in middleware to prefer is `requestId`, `bodyLimit`, `secureHeaders` and `timeout`.

## Tooling

Read with [tooling.md](tooling.md) when setting up a project.

| Concern | Default | Notes |
|---|---|---|
| Web framework | Hono | Install the official Hono agent skill alongside this one for API details |
| Validation | Zod through `@hono/standard-validator` | Any Standard Schema library plugs in the same way |
| TypeScript | The latest major, per `cannyboiz-dependency-management` | |
| Running TS in development | Node's type stripping, e.g. `node --watch src/index.ts` | No `tsx`. Needs erasable syntax (R2), `.ts` relative imports (R3), and no tsconfig `paths`, since Node ignores tsconfig. Use relative imports; a workspace package is for a real boundary (R5, R6), not for a shorter path. package.json `imports` won't work either, because `rewriteRelativeImportExtensions` leaves their `.ts` in the `tsc` output |
| tsconfig | The snippet in tooling.md, for the app and every package | |
| Lint and format | Biome, configured as below | |

- **Check the installed major version.** For example, Hono v5 moves the runtime adapters out of `hono` (`hono/bun` becomes `@hono/bun`), so `hono/<runtime>` imports exist only on v4.

### biome.json

```json
{
  "$schema": "./node_modules/@biomejs/biome/configuration_schema.json",
  "vcs": { "enabled": true, "clientKind": "git", "useIgnoreFile": true },
  "files": { "includes": ["**", "!packages/data/drizzle"] },
  "formatter": { "enabled": true, "indentStyle": "space", "lineWidth": 100 },
  "linter": {
    "enabled": true,
    "rules": {
      "preset": "recommended",
      "nursery": {
        "noFloatingPromises": "error",
        "useConsistentFunctionStyle": {
          "level": "warn",
          "options": { "style": "declaration", "allowArrowFunctions": true }
        }
      }
    }
  },
  "overrides": [
    {
      "includes": ["apps/backend/src/**/*.ts", "packages/*/src/**/*.ts"],
      "linter": {
        "rules": {
          "style": { "noNonNullAssertion": "error", "noProcessEnv": "error" },
          "nursery": {
            "noUnsafeTypeAssertion": "error",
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
      }
    },
    {
      "includes": ["apps/backend/src/index.ts", "apps/backend/src/testing/**"],
      "linter": { "rules": { "style": { "noProcessEnv": "off" } } }
    },
    {
      "includes": ["**/routes/**/*.ts", "!**/*.test.ts"],
      "linter": {
        "rules": {
          "nursery": {
            "noJsRestrictedProperties": {
              "level": "error",
              "options": {
                "entries": [
                  { "object": "db", "property": "select", "message": "R4: use an operation." },
                  { "object": "db", "property": "insert", "message": "R4: use an operation." },
                  { "object": "db", "property": "update", "message": "R4: use an operation." },
                  { "object": "db", "property": "delete", "message": "R4: use an operation." },
                  { "object": "db", "property": "transaction", "message": "R4: use an operation." },
                  { "object": "db", "property": "execute", "message": "R4: use an operation." },
                  { "object": "db", "property": "query", "message": "R4: use an operation." }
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

- Keep the R7 exception on the entry point and the test helpers, which read the test database's `DATABASE_URL`. The thin-handler rule matches the name `db`, so keep that parameter name. `as const` and `satisfies` still work elsewhere (R14).
- `useConsistentFunctionStyle` flags only function expressions stored in variables (`const f = function () {}`); declarations and arrow functions both pass (R3).
- `files.includes` leaves out the generated migrations.

## Pitfalls

| Problem | Solution |
|---|---|
| A cast right after a validator (`c.req.valid("json") as X`) | Fix the validator's generics so the type flows (R14) |
| An `onError` that answers 500 to everything, so a missing token answers 500 | Answer an `HTTPException` below 500 with its own status first (R10). Test a request without a token |
| A route returns an outcome code with status 200 | Answer the outcome with `refuse(c, result.code)` (R10) |
| A handler written as a separate controller function, losing its inferred param and input types | Write it inline in the route definition (R4) |
| `createFactory()` from `hono/factory` to share the Env type, as the Hono skill advises | Pass the Env type as the generic of `new Hono<Env>()` in each route factory (R4) |
| Installing `@hono/cli@next` with `npm install -D` because the Hono skill says to | In an existing repo, add a tool only through a migration ticket, with the repo's package manager and the prerelease pin policy (`cannyboiz-dependency-management`); verify routes with `app.request` tests (R16) |
| `c.req.json<T>()` treated as validated input | Use validator middleware with a schema; a type argument checks nothing (R13) |
| A relative import ending in `.js`, or with no extension, copied from docs | Use `.ts` (R3). `.js` passes `tsc`, Vitest and the production build, and fails only under type stripping in dev |

## Canonical example: creating and listing Sources

Every rule applied, with the tooling defaults. This is the shape to copy for a new feature. The contract is the one in `style.md` R13. The code in this file comes from [a project whose tests run in CI](https://github.com/CannyBoiz/urixel/tree/main/examples/hono-sources-api). It also has what isn't shown here, such as `createApp`, `problem()` and `isDatabaseUnavailable`. Read those files there before you write your own.

### Operation functions (R1, R5, R8, R9, R12, R15)

```ts
// packages/data/src/sources.ts
import {
  type CreateSourceRequest,
  type SourceResponse,
  sourceListResponseSchema,
  sourceResponseSchema,
} from "@app/contracts";

import type { Database } from "./db/connect.ts";
import { isPostgresError } from "./db/errors.ts";
import { type SourceRow, sources } from "./db/schema.ts";
import { fail, type Outcome, ok } from "./outcome.ts";

export async function createSource(
  db: Database,
  input: CreateSourceRequest,
): Promise<Outcome<SourceResponse, "source_url_conflict">> {
  try {
    const [row] = await db
      .insert(sources)
      .values({
        url: input.url,
        publishedAt: input.publishedAt ? new Date(input.publishedAt) : null,
      })
      .returning();
    if (!row) throw new Error("Insert returned no Source");
    return ok(sourceResponseSchema.parse(toSource(row)));
  } catch (error) {
    // The unique constraint decides, so concurrent duplicates can't both succeed.
    if (isPostgresError(error, "23505")) return fail("source_url_conflict");
    throw error;
  }
}

export async function listSources(db: Database) {
  const rows = await db.select().from(sources).orderBy(sources.id);
  return sourceListResponseSchema.parse({ items: rows.map(toSource) });
}

// Rows carry Dates; the contract carries ISO strings.
function toSource(row: SourceRow) {
  return { id: row.id, url: row.url, publishedAt: row.publishedAt?.toISOString() ?? null };
}
```

An operation that checks before it writes does both in one transaction and locks the row:

```ts
// packages/data/src/lessons.ts
export async function deleteDraftLesson(
  db: Database,
  id: number,
): Promise<Outcome<undefined, "lesson_not_found" | "lesson_not_draft">> {
  return db.transaction(async (tx) => {
    const [lesson] = await tx.select().from(lessons).where(eq(lessons.id, id)).for("update");
    if (!lesson) return fail("lesson_not_found");
    if (lesson.status !== "DRAFT") return fail("lesson_not_draft");
    await tx.delete(lessons).where(eq(lessons.id, id));
    return ok(undefined);
  });
}
```

### Routes (R4, R10, R14)

```ts
// apps/backend/src/routes/admin/sources.ts
import { createSourceRequestSchema } from "@app/contracts";
import { createSource, type Database, listSources } from "@app/data";
import { Hono } from "hono";

import { refuse } from "../../errors/problem-details.ts";
import type { RequestIdEnvironment } from "../../middleware/request-id.ts";
import { validateJson } from "../../middleware/validation.ts";

export function createAdminSourceRoutes(db: Database) {
  return new Hono<RequestIdEnvironment>()
    .post("/", validateJson(createSourceRequestSchema), async (c) => {
      const result = await createSource(db, c.req.valid("json"));
      if (!result.ok) return refuse(c, result.code);
      c.header("Location", `/api/admin/sources/${result.value.id}`);
      return c.json(result.value, 201);
    })
    .get("/", async (c) => c.json(await listSources(db)));
}
```

### Test (R16)

```ts
// apps/backend/src/routes/admin/sources.test.ts, with `app` from `createApp` on a test database
test("a duplicate Source URL answers 409 source_url_conflict", async () => {
  const body = JSON.stringify({ url: "https://example.com/source", publishedAt: null });
  const send = () => app.request("/api/admin/sources", { method: "POST", headers, body });

  expect((await send()).status).toBe(201);
  const response = await send();

  expect(response.status).toBe(409);
  expect(response.headers.get("content-type")).toBe("application/problem+json");
  expect((await response.json()).code).toBe("source_url_conflict");
});

test("a request without a token answers 401 unauthorized", async () => {
  const response = await app.request("/api/admin/sources");

  expect(response.status).toBe(401);
  expect(response.headers.get("www-authenticate")).toContain("Bearer");
  expect((await response.json()).code).toBe("unauthorized");
});
```
