import { connect } from "@app/data";
import { resetDatabase } from "@app/data/testing";
import { afterAll, beforeEach } from "vitest";

import { createApp } from "../app.ts";

const token = "a-test-token-of-at-least-32-characters";
export const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

export function connectToTestDatabase(timeoutMs: number) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL must point at a migrated test database");
  const { database: db, pool } = connect(url, timeoutMs);
  afterAll(() => pool.end());
  return db;
}

// The app on the real test database, emptied before each test.
export function useTestApp({ timeoutMs = 5_000 } = {}) {
  const db = connectToTestDatabase(timeoutMs);
  beforeEach(() => resetDatabase(db));
  return { app: createApp({ db, adminApiToken: token, timeoutMs }), db };
}
