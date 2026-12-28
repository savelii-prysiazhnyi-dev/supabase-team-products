import { Hono } from "hono";
import { callerClient } from "../../../_shared/auth.ts";
import { createSchema, joinSchema } from "./schemas.ts";
import { assign, membership } from "./service.ts";

export const teamRoutes = new Hono<
  { Variables: { client: ReturnType<typeof callerClient>; userId: string } }
>();

teamRoutes.use("*", async (c, next) => {
  const token = c.req.header("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) {
    return c.json(
      { code: "UNAUTHORIZED", message: "Sign in to continue." },
      401,
    );
  }
  const client = callerClient(token);
  const { data, error } = await client.auth.getUser(token);
  if (error && error.status && error.status >= 500) throw error;
  if (
    error || !data.user || !data.user.email_confirmed_at ||
    data.user.is_anonymous
  ) {
    return c.json({
      code: "UNAUTHORIZED",
      message: "A verified session is required.",
    }, 401);
  }
  c.set("client", client);
  c.set("userId", data.user.id);
  await next();
});

teamRoutes.get(
  "/",
  async (c) => c.json(await membership(c.get("client"), c.get("userId"))),
);

for (
  const [path, schema] of [["/create", createSchema], [
    "/join",
    joinSchema,
  ]] as const
) {
  teamRoutes.post(path, async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return c.json({
        code: "INVALID_INPUT",
        message: "Check the entered values.",
        fields: parsed.error.flatten().fieldErrors,
      }, 400);
    }
    try {
      return c.json(
        await assign(c.get("client"), c.get("userId"), parsed.data),
      );
    } catch (error) {
      if (
        typeof error === "object" && error !== null && "code" in error &&
        error.code === "PT400"
      ) {
        return c.json({
          code: "INVALID_INVITE_CODE",
          message: "This invite code is invalid.",
        }, 400);
      }
      throw error;
    }
  });
}
