import { setTimeout as sleep } from "node:timers/promises";
import { insertLesson } from "@app/data/testing";
import { expect, test } from "vitest";

import { headers, useTestApp } from "../../testing/app.ts";

const { app, db } = useTestApp();

async function deleteLesson(id: number | string) {
  const response = await app.request(`/api/admin/lessons/${id}`, { method: "DELETE", headers });
  return { status: response.status, code: response.ok ? undefined : (await response.json()).code };
}

const notFound = { status: 404, code: "lesson_not_found" };
const notDraft = { status: 409, code: "lesson_not_draft" };

test("a deleted Draft Lesson is gone", async () => {
  const id = await insertLesson(db, "DRAFT");
  expect(await deleteLesson(id)).toEqual({ status: 204, code: undefined });
  expect(await deleteLesson(id)).toEqual(notFound);
});

test("a Published Lesson answers 409 lesson_not_draft and stays", async () => {
  const id = await insertLesson(db, "PUBLISHED");
  expect(await deleteLesson(id)).toEqual(notDraft);
  expect(await deleteLesson(id)).toEqual(notDraft);
});

test("a Lesson published while the request waits is kept", async () => {
  const id = await insertLesson(db, "DRAFT");
  const deletion = await db.transaction(async (tx) => {
    await tx.execute("update lessons set status = 'PUBLISHED'");
    const waiting = deleteLesson(id);
    await sleep(100);
    // In an object, because returning the promise itself would wait for it here.
    return { waiting };
  });
  expect(await deletion.waiting).toEqual(notDraft);
});

test("an ID above the largest PostgreSQL integer answers 400", async () => {
  expect(await deleteLesson(2_147_483_648)).toEqual({ status: 400, code: "request_invalid" });
});
