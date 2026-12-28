import { connect } from "@app/data";
import { serve } from "@hono/node-server";
import { z } from "zod";

import { createApp } from "./app.ts";

const config = z
  .object({
    DATABASE_URL: z.url(),
    ADMIN_API_TOKEN: z.string().min(32),
    REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(5_000),
    PORT: z.coerce.number().int().positive().default(3_000),
  })
  .transform((env) => ({
    databaseUrl: env.DATABASE_URL,
    adminApiToken: env.ADMIN_API_TOKEN,
    requestTimeoutMs: env.REQUEST_TIMEOUT_MS,
    port: env.PORT,
  }))
  .parse(process.env);

const { database, pool } = connect(config.databaseUrl, config.requestTimeoutMs);
const app = createApp({
  db: database,
  adminApiToken: config.adminApiToken,
  timeoutMs: config.requestTimeoutMs,
});
const server = serve({ fetch: app.fetch, port: config.port });
process.on("SIGTERM", () => server.close(() => void pool.end()));
