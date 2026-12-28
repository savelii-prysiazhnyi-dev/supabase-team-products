import { Hono } from "hono";
import { localCors } from "../_shared/cors.ts";
import { teamRoutes } from "./modules/team/routes.ts";

export const app = new Hono().basePath("/api");

app.use("*", localCors);
app.get("/health", (c) => c.json({ status: "ok" }));
app.route("/team", teamRoutes);

app.notFound((c) =>
  c.json({ code: "NOT_FOUND", message: "Route not found" }, 404)
);
app.onError((_error, c) =>
  c.json({ code: "INTERNAL_ERROR", message: "Internal server error" }, 500)
);
