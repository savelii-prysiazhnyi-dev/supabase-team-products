import type { HonoRequest } from "hono";
import { z } from "zod";
import { ApiError } from "./errors.ts";

export function validate<S extends z.ZodType>(
  schema: S,
  input: unknown,
): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ApiError(
      400,
      "INVALID_INPUT",
      "Check the entered values.",
      z.flattenError(result.error).fieldErrors,
    );
  }
  return result.data;
}

export async function validateJson<S extends z.ZodType>(
  request: HonoRequest,
  schema: S,
) {
  let body: unknown;
  try {
    body = await request.json<unknown>();
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new ApiError(400, "INVALID_INPUT", "Expected a valid JSON body.");
  }
  return validate(schema, body);
}
