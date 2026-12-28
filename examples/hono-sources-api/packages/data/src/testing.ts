import type { LessonStatus } from "@app/contracts";
import { sql } from "drizzle-orm";

import type { Database } from "./db/connect.ts";
import { lessons, sources } from "./db/schema.ts";

export async function resetDatabase(db: Database): Promise<void> {
  await db.execute(sql`truncate ${sources}, ${lessons} restart identity`);
}

// No route creates a Lesson, so tests insert one here.
export async function insertLesson(db: Database, status: LessonStatus): Promise<number> {
  const [lesson] = await db.insert(lessons).values({ title: "Danish numbers", status }).returning();
  if (!lesson) throw new Error("Insert returned no Lesson");
  return lesson.id;
}
