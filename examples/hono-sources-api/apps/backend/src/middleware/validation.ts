import { sValidator } from "@hono/standard-validator";
import type { Context } from "hono";
import type { ZodType } from "zod";

import { problem } from "../errors/problem-details.ts";
import type { RequestIdEnvironment } from "./request-id.ts";

// Returns sValidator's inferred type, so handlers get the schema's output with no casts.
export function validateRequest<Target extends "json" | "param" | "query", Schema extends ZodType>(
  target: Target,
  schema: Schema,
) {
  return sValidator(target, schema, (result, c: Context<RequestIdEnvironment>) => {
    if (result.success) return;
    const errors = result.error.map(({ path = [], message }) => ({
      path: path.map((part) => String(typeof part === "object" ? part.key : part)).join("."),
      message,
    }));
    return problem(c, 400, "request_invalid", "The request has invalid fields.", { errors });
  });
}

export function validateJson<Schema extends ZodType>(schema: Schema) {
  return validateRequest("json", schema);
}
