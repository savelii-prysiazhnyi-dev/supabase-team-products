import { z } from "zod";

const text = (max: number) =>
  z.string().trim().min(1, "Required.").refine(
    (value) => !value.includes("\0") && [...value].length <= max,
    "Enter up to " + max + " characters.",
  );
const title = text(100);
const description = text(2000);
const imagePath = z.string().regex(
  /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/,
).optional();
export const uploadSchema = z.strictObject({
  extension: z.enum(["jpg", "png", "webp"]),
});
const positiveInt = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(
  z.int().max(2147483646),
);
export const productId = z.uuid();
export const listSchema = z.strictObject({
  q: z.string().trim().max(200).refine((q) => !q.includes("\0")).optional(),
  status: z.string().transform((s) => s.split(",")).pipe(
    z.array(z.enum(["draft", "active", "deleted"])).min(1).max(3),
  ).default(["draft", "active"]),
  sort: z.enum(["oldest", "newest"]).default("newest"),
  creator: z.uuid().optional(),
  from: z.iso.datetime().optional(),
  before: z.iso.datetime().optional(),
  page: positiveInt.pipe(z.number().max(1000000)).default(1),
  pageSize: z.enum(["10", "20", "50"]).transform(Number).default(20),
}).refine(
  ({ from, before }) =>
    !from || !before || Date.parse(from) < Date.parse(before),
  { path: ["before"], message: "Invalid date range." },
);
export type ListInput = z.infer<typeof listSchema>;
export const transitionSchema = z.strictObject({
  expectedVersion: z.int().positive().max(2147483646),
});
export const createSchema = z.strictObject({
  id: productId,
  title,
  description,
  imagePath,
});
export const editSchema = z.strictObject({
  expectedVersion: positiveInt,
  title: title.optional(),
  description: description.optional(),
  imagePath,
  removeImage: z.literal("true").optional(),
}).refine(
  (v) => v.title || v.description || v.imagePath || v.removeImage,
  "Provide a change.",
).refine((v) => !(v.imagePath && v.removeImage), {
  path: ["image"],
  message: "Choose replacement or removal.",
});
export type CreateInput = z.infer<typeof createSchema>;
export type EditInput = z.infer<typeof editSchema>;
