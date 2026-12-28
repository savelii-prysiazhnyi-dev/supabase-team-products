import { z } from "zod";

const text = (max: number) =>
  z.string().trim().min(1, "Required.").refine(
    (value) => !value.includes("\0") && [...value].length <= max,
    "Enter up to " + max + " characters.",
  );
const title = text(100);
const description = text(2000);
const image = z.file().min(1).max(2 * 1024 * 1024).mime([
  "image/jpeg",
  "image/png",
  "image/webp",
]).optional();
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
  image,
});
export const editSchema = z.strictObject({
  expectedVersion: positiveInt,
  title: title.optional(),
  description: description.optional(),
  image,
  removeImage: z.literal("true").optional(),
}).refine(
  (v) => v.title || v.description || v.image || v.removeImage,
  "Provide a change.",
).refine((v) => !(v.image && v.removeImage), {
  path: ["image"],
  message: "Choose replacement or removal.",
});
export type CreateInput = z.infer<typeof createSchema>;
export type EditInput = z.infer<typeof editSchema>;
