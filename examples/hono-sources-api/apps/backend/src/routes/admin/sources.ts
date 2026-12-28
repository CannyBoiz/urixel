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
