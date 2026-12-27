# Hono uses operation functions for database code

The Hono path used to wrap all database code in a `createDataModule` factory. Routes received one object, and tests replaced it with a strict fake. New Hono backends export operation functions instead, such as `createSource(db, input)`, and test them through HTTP on real PostgreSQL. Factory functions stay for things held between calls, such as a storage client.

The data module held nothing but the database. In my own backend, the functions inside it already took the database as their first argument, and the module around them listed every operation a second time.

I built the same small backend both ways and ran one HTTP suite of 20 tests against both. This explains the design. It doesn't show that agents write better code with it.

| | Data module | Operation functions |
|---|---:|---:|
| Source lines | 588 | 509 |
| Test lines | 464 | 279 |
| Deliberate bugs caught by fakes | 2 of 8 | no fakes |
| Deliberate bugs caught on PostgreSQL | 8 of 8 | 8 of 8 |

## Decisions

- **Route tests run on PostgreSQL only.** A fake replaces the data module, so it can't see a bug inside it. Storage and other services still get strict fakes.
- **The data package stays.** It exports the operations but not the tables, so a route can't build a query. Elysia keeps operations beside its routes, with only a lint rule between them.
- **An operation is at most one transaction**, with separate `Database` and `Transaction` types, for the reasons in [ADR 0007](0007-elysia-path.md).
- **An operation writes its failures in its return type.** The data module's interface used to list them. An inferred type accepts a failure code that belongs to another operation. Elysia infers them, because its client reads the exact types.
- **PostgreSQL ends a transaction before the request gives up**, through `transaction_timeout`. With `statement_timeout`, a transaction of several slow statements still committed after the limit.
- **R1, R16 and R17 are PURIST on Hono.** They follow common TypeScript instead of a Spring habit. The contracts, Problem Details, thin handlers, database invariants and explicit wiring stay KEEP.

## Considered Options

- **Keep the data module**: rejected for new backends. It costs an interface and a fake for an object that holds only `db`. A repo that already has one can keep it by saying so in its `AGENTS.md`.
- **Offer both and let the agent choose**: rejected. Two ways to do one job is the inconsistency the style exists to prevent.
- **Mock operations with `vi.mock`** to keep tests that need no database: rejected. The test passes even when the real query is broken.
- **Operations in feature folders**, as on Elysia: rejected. The compiler is a stronger guard than lint.

## Consequences

- Every route test needs PostgreSQL.
- `db.execute("raw SQL")` still compiles in a handler, so the path adds a lint rule.
- A row left in the refusal table after its last operation goes still compiles. The data module's type used to reject it.
