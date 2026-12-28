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

export async function validateMultipart<S extends z.ZodType>(
  request: HonoRequest,
  schema: S,
) {
  const invalid = new ApiError(
    400,
    "INVALID_INPUT",
    "Expected multipart form data with unique fields.",
  );
  if (!/^multipart\/form-data;/i.test(request.header("content-type") ?? "")) {
    throw invalid;
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw invalid;
  }
  const values = new Map<string, FormDataEntryValue>();
  for (const [key, value] of form) {
    if (values.has(key)) throw invalid;
    values.set(key, value);
  }
  return validate(schema, Object.fromEntries(values));
}
