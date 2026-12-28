import { eq } from "drizzle-orm";

import type { Database } from "./db/connect.ts";
import { lessons } from "./db/schema.ts";
import { fail, type Outcome, ok } from "./outcome.ts";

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
