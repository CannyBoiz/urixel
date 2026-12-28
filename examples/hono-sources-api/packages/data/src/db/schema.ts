import { lessonStatusSchema } from "@app/contracts";
import { pgEnum, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const sources = pgTable("sources", {
  id: serial().primaryKey(),
  url: text().notNull().unique(),
  publishedAt: timestamp({ withTimezone: true }),
});
export type SourceRow = typeof sources.$inferSelect;

export const lessonStatus = pgEnum("lesson_status", lessonStatusSchema.enum);

export const lessons = pgTable("lessons", {
  id: serial().primaryKey(),
  title: text().notNull(),
  status: lessonStatus().notNull(),
});
