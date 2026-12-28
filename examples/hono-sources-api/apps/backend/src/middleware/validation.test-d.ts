import { type CreateSourceRequest, createSourceRequestSchema } from "@app/contracts";
import { Hono } from "hono";
import { expectTypeOf, test } from "vitest";

import { validateJson } from "./validation.ts";

test("validateJson gives the handler the schema's output type", () => {
  new Hono().post("/", validateJson(createSourceRequestSchema), (c) => {
    expectTypeOf(c.req.valid("json")).toEqualTypeOf<CreateSourceRequest>();
    return c.body(null);
  });
});
