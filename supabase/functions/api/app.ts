import { Hono } from "hono";
import { localCors } from "../_shared/cors.ts";
import { ApiError, errorHandler } from "../_shared/errors.ts";
import { productRoutes } from "./modules/products/routes.ts";
import { teamRoutes } from "./modules/team/routes.ts";

export const app = new Hono().basePath("/api");

app.use("*", localCors);
app.get("/health", (c) => c.json({ status: "ok" }));
app.route("/team", teamRoutes);
app.route("/products", productRoutes);

app.notFound(() => {
  throw new ApiError(404, "NOT_FOUND", "Route not found");
});
app.onError(errorHandler);
