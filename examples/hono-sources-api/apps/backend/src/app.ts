import type { Database } from "@app/data";
import { Hono } from "hono";
import { bearerAuth } from "hono/bearer-auth";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import { timeout } from "hono/timeout";

import { handleError, problem } from "./errors/problem-details.ts";
import type { RequestIdEnvironment } from "./middleware/request-id.ts";
import { createAdminLessonRoutes } from "./routes/admin/lessons.ts";
import { createAdminSourceRoutes } from "./routes/admin/sources.ts";

type Dependencies = { db: Database; adminApiToken: string; timeoutMs: number };

export function createApp({ db, adminApiToken, timeoutMs }: Dependencies) {
  return new Hono<RequestIdEnvironment>()
    .onError(handleError)
    .notFound((c) => problem(c, 404, "not_found", "No route matches this request."))
    .use(requestId(), secureHeaders())
    .use(timeout(timeoutMs, new HTTPException(503)))
    .use("/api/admin/*", bearerAuth({ token: adminApiToken }))
    .use(bodyLimit({ maxSize: 100 * 1024 }))
    .route("/api/admin/sources", createAdminSourceRoutes(db))
    .route("/api/admin/lessons", createAdminLessonRoutes(db));
}
