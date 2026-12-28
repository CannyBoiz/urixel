import { setTimeout as sleep } from "node:timers/promises";
import { isDatabaseUnavailable } from "@app/data";
import { insertLesson } from "@app/data/testing";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { connectToTestDatabase, headers, useTestApp } from "./testing/app.ts";

const { app, db } = useTestApp({ timeoutMs: 400 });
const otherDb = connectToTestDatabase(5_000);

let log: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  log = vi.spyOn(console, "error").mockReturnValue();
});
afterEach(() => vi.restoreAllMocks());

async function problemOf(response: Response) {
  expect(response.headers.get("content-type")).toBe("application/problem+json");
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  const body = await response.json();
  expect(body.status).toBe(response.status);
  expect(body.requestId).toBe(response.headers.get("x-request-id"));
  return { status: body.status, code: body.code };
}

const post = (body: string) => ({ method: "POST", headers, body });

test.each([
  ["a wrong token", { headers: { Authorization: "Bearer wrong" } }, 401, "unauthorized"],
  ["a malformed token", { headers: { Authorization: "Basic x" } }, 400, "bad_request"],
  ["malformed JSON", post("{"), 400, "bad_request"],
  ["a body over the limit", post(" ".repeat(100 * 1024 + 1)), 413, "payload_too_large"],
])("%s answers its own status and isn't logged", async (_name, init, status, code) => {
  const response = await app.request("/api/admin/sources", init);
  expect(await problemOf(response)).toEqual({ status, code });
  expect(log).not.toHaveBeenCalled();
});

test("an unknown route answers 404 not_found", async () => {
  expect(await problemOf(await app.request("/nope"))).toEqual({ status: 404, code: "not_found" });
});

test("a bug answers 500 internal_error, hides its message and logs it", async () => {
  const bug = new Error("select secret from vault");
  vi.spyOn(db, "transaction").mockRejectedValue(bug);
  const response = await app.request("/api/admin/lessons/1", { method: "DELETE", headers });
  expect(await response.clone().text()).not.toContain("secret");
  expect(await problemOf(response)).toEqual({ status: 500, code: "internal_error" });
  expect(log).toHaveBeenCalledWith(`requestId=${response.headers.get("x-request-id")}`, bug);
});

test("a request that takes too long answers 503 request_timed_out", async () => {
  vi.spyOn(db, "transaction").mockReturnValue(new Promise(() => {}));
  const response = await app.request("/api/admin/lessons/1", { method: "DELETE", headers });
  expect(await problemOf(response)).toEqual({ status: 503, code: "request_timed_out" });
});

test("a delete that waited too long answers 503 and doesn't happen later", async () => {
  const id = await insertLesson(db, "DRAFT");
  const remove = () => app.request(`/api/admin/lessons/${id}`, { method: "DELETE", headers });
  await otherDb.transaction(async (tx) => {
    await tx.execute("select * from lessons for update");
    expect(await problemOf(await remove())).toEqual({ status: 503, code: "database_unavailable" });
  });
  await sleep(400);
  expect((await remove()).status).toBe(204);
});

const endOtherConnections = `
  select pg_terminate_backend(pid) from pg_stat_activity
  where datname = current_database() and pid <> pg_backend_pid()`;

test("losing an idle connection doesn't stop the server", async () => {
  await db.execute("select 1");
  await otherDb.execute(endOtherConnections);
  await sleep(50);
  expect((await app.request("/api/admin/sources", { headers })).status).toBe(200);
  expect(log).toHaveBeenCalledWith("Idle database connection lost", expect.any(Error));
});

test("losing a connection inside a transaction only fails that transaction", async () => {
  const lost = db.transaction(async (tx) => {
    await tx.execute("select 1");
    await otherDb.execute(endOtherConnections);
    await sleep(50);
    await tx.execute("select 1");
  });
  expect(isDatabaseUnavailable(await lost.catch((error: unknown) => error))).toBe(true);
  expect((await app.request("/api/admin/sources", { headers })).status).toBe(200);
});
