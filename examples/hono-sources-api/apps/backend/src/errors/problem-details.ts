import { STATUS_CODES } from "node:http";
import { isDatabaseUnavailable } from "@app/data";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";

import type { RequestIdEnvironment } from "../middleware/request-id.ts";

type FieldError = { path: string; message: string };

export function problem(
  c: Context<RequestIdEnvironment>,
  status: ContentfulStatusCode,
  code: string,
  detail: string,
  extensions: { errors?: FieldError[] } = {},
) {
  const requestId = c.get("requestId");
  const title = STATUS_CODES[status];
  const body = { type: "about:blank", title, status, code, detail, ...extensions, requestId };
  return c.body(JSON.stringify(body), status, { "Content-Type": "application/problem+json" });
}

type Refusal = readonly [status: ContentfulStatusCode, detail: string];

const refusals = {
  lesson_not_found: [404, "Lesson was not found."],
  lesson_not_draft: [409, "Only Draft Lessons can be deleted."],
  source_url_conflict: [409, "A Source with this URL already exists."],
} satisfies Record<string, Refusal>;
// `refuse` accepts only these codes, so a new failure code fails typecheck until it has a row.
type OutcomeCode = keyof typeof refusals;

// Answers a code from `overrides`, or else from the shared table.
export function refuseWith(overrides: Partial<Record<OutcomeCode, Refusal>>) {
  return (c: Context<RequestIdEnvironment>, code: OutcomeCode) => {
    const [status, detail] = overrides[code] ?? refusals[code];
    return problem(c, status, code, detail);
  };
}

export const refuse = refuseWith({});

export function handleError(error: Error, c: Context<RequestIdEnvironment>) {
  // Thrown by Hono's middleware. The status decides the code, such as `unauthorized`.
  if (error instanceof HTTPException && error.status < 500) {
    const title = STATUS_CODES[error.status] ?? "Request Failed";
    const challenge = error.getResponse().headers.get("WWW-Authenticate");
    if (challenge) c.header("WWW-Authenticate", challenge);
    return problem(c, error.status, title.toLowerCase().replaceAll(" ", "_"), `${title}.`);
  }
  console.error(`requestId=${c.get("requestId")}`, error);
  // Thrown by timeout(timeoutMs, new HTTPException(503)).
  if (error instanceof HTTPException && error.status === 503) {
    return problem(c, 503, "request_timed_out", "The request took too long.");
  }
  if (isDatabaseUnavailable(error)) {
    return problem(c, 503, "database_unavailable", "The database is unavailable.");
  }
  return problem(c, 500, "internal_error", "An unexpected error occurred.");
}
