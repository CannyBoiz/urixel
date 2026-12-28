import { lessonIdParamSchema } from "@app/contracts";
import { type Database, deleteDraftLesson } from "@app/data";
import { Hono } from "hono";

import { refuse } from "../../errors/problem-details.ts";
import type { RequestIdEnvironment } from "../../middleware/request-id.ts";
import { validateRequest } from "../../middleware/validation.ts";

export function createAdminLessonRoutes(db: Database) {
  return new Hono<RequestIdEnvironment>().delete(
    "/:id",
    validateRequest("param", lessonIdParamSchema),
    async (c) => {
      const result = await deleteDraftLesson(db, c.req.valid("param").id);
      if (!result.ok) return refuse(c, result.code);
      return c.body(null, 204);
    },
  );
}
