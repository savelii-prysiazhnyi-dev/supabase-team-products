import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { ApiError } from "../../../_shared/errors.ts";
import { type AuthEnv, requireVerifiedUser } from "../../../_shared/auth.ts";
import { validateJson } from "../../../_shared/validation.ts";
import { createSchema, joinSchema } from "./schemas.ts";
import { createTeam, getTeamMembership, joinTeam } from "./service.ts";

export const teamRoutes = new Hono<AuthEnv>();

teamRoutes.use("*", requireVerifiedUser);
teamRoutes.use(
  "*",
  bodyLimit({
    maxSize: 64 * 1024,
    onError: () => {
      throw new ApiError(400, "INVALID_INPUT", "Request too large.");
    },
  }),
);

teamRoutes.get("/", async (c) => {
  const { client, userId } = c.var;
  return c.json(await getTeamMembership(client, userId));
});

teamRoutes.post("/create", async (c) => {
  const { client, userId } = c.var;
  const input = await validateJson(c.req, createSchema);
  return c.json(await createTeam(client, userId, input));
});

teamRoutes.post("/join", async (c) => {
  const { client, userId } = c.var;
  const input = await validateJson(c.req, joinSchema);
  return c.json(await joinTeam(client, userId, input));
});
