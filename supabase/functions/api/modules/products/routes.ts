import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { authorizeUpload } from "./images.ts";
import { ApiError } from "../../../_shared/errors.ts";
import { type AuthEnv, requireVerifiedUser } from "../../../_shared/auth.ts";
import {
  validate,
  validateJson,
  validateMultipart,
} from "../../../_shared/validation.ts";
import {
  createSchema,
  editSchema,
  listSchema,
  productId,
  transitionSchema,
  uploadSchema,
} from "./schemas.ts";
import {
  createProduct,
  editProduct,
  getProduct,
  listProducts,
  productScope,
  transitionProduct,
} from "./service.ts";

export const productRoutes = new Hono<AuthEnv>();
productRoutes.use("*", requireVerifiedUser);
productRoutes.use(
  "*",
  bodyLimit({
    // Product writes carry metadata only.
    maxSize: 64 * 1024,
    onError: () => {
      throw new ApiError(400, "INVALID_INPUT", "Request too large.");
    },
  }),
);

productRoutes.get("/", async (c) => {
  const scope = await productScope(c.var);
  const query = validate(listSchema, c.req.query());
  return c.json(await listProducts(scope, query));
});

productRoutes.get("/:id", async (c) => {
  const scope = await productScope(c.var);
  const id = validate(productId, c.req.param("id"));
  return c.json(await getProduct(scope, id));
});

productRoutes.post("/", async (c) => {
  const scope = await productScope(c.var);
  const input = await validateMultipart(c.req, createSchema);
  return c.json(await createProduct(scope, input));
});

productRoutes.patch("/:id", async (c) => {
  const scope = await productScope(c.var);
  const id = validate(productId, c.req.param("id"));
  const input = await validateMultipart(c.req, editSchema);
  return c.json(await editProduct(scope, id, input));
});

productRoutes.post("/:id/uploads", async (c) => {
  const scope = await productScope(c.var);
  const id = validate(productId, c.req.param("id"));
  const { extension } = await validateJson(c.req, uploadSchema);
  return c.json({
    path: await authorizeUpload(scope.userId, scope.teamId, id, extension),
  });
});

productRoutes.post("/:id/publish", async (c) => {
  const scope = await productScope(c.var);
  const id = validate(productId, c.req.param("id"));
  const { expectedVersion } = await validateJson(c.req, transitionSchema);
  return c.json(await transitionProduct(scope, id, expectedVersion, "active"));
});

productRoutes.post("/:id/delete", async (c) => {
  const scope = await productScope(c.var);
  const id = validate(productId, c.req.param("id"));
  const { expectedVersion } = await validateJson(c.req, transitionSchema);
  return c.json(await transitionProduct(scope, id, expectedVersion, "deleted"));
});
