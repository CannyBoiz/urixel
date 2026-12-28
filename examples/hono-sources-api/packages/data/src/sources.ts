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
