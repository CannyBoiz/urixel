import { expect, test } from "vitest";

import { headers, useTestApp } from "../../testing/app.ts";

const { app } = useTestApp();

test("a created Source is listed, with its date in UTC", async () => {
  const input = { url: "https://example.com/source", publishedAt: "2026-12-28T10:00:00+01:00" };
  const source = { id: 1, url: input.url, publishedAt: "2026-12-28T09:00:00.000Z" };

  const body = JSON.stringify(input);
  const created = await app.request("/api/admin/sources", { method: "POST", headers, body });
  expect(created.status).toBe(201);
  expect(created.headers.get("location")).toBe("/api/admin/sources/1");
  expect(await created.json()).toEqual(source);

  const listed = await app.request("/api/admin/sources", { headers });
  expect(await listed.json()).toEqual({ items: [source] });
});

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

test("invalid and unknown fields answer 400 request_invalid with their paths", async () => {
  const body = JSON.stringify({ url: "nope", publishedAt: null, extra: 1 });
  const response = await app.request("/api/admin/sources", { method: "POST", headers, body });

  expect(response.status).toBe(400);
  const { code, errors } = await response.json();
  expect(code).toBe("request_invalid");
  expect(errors.map((error: { path: string }) => error.path)).toEqual(["url", ""]);
});
