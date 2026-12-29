import { PostgrestError } from "@supabase/supabase-js";
import type { AuthEnv } from "../../../_shared/auth.ts";
import type { Database } from "../../../_shared/database.types.ts";
import { ApiError } from "../../../_shared/errors.ts";
import type { CreateInput, EditInput, ListInput } from "./schemas.ts";
import { removeUnused, signImages, uploadImage } from "./images.ts";

type Caller = AuthEnv["Variables"];
type Scope = Caller & { teamId: string };
type Row =
  & Omit<Database["public"]["Tables"]["products"]["Row"], "search_vector">
  & {
    profiles: { display_name: string };
  };
const columns =
  "id,title,description,created_at,updated_at,deleted_at,team_id,created_by,status,version,image_path,profiles(display_name)";
const missing = () => new ApiError(404, "NOT_FOUND", "Product not found.");
const conflict = () =>
  new ApiError(
    409,
    "CONFLICT",
    "This product has changed. Reload the latest version.",
  );

export async function productScope({ client, userId }: Caller): Promise<Scope> {
  const { data } = await client.from("profiles").select("team_id").eq(
    "id",
    userId,
  ).maybeSingle().throwOnError();
  if (!data?.team_id) {
    throw new ApiError(403, "TEAM_REQUIRED", "Join a team to access products.");
  }
  return { client, userId, teamId: data.team_id };
}

async function present({ client }: Scope, rows: Row[]) {
  const urls = await signImages(
    client,
    rows.flatMap((row) => row.image_path ? [row.image_path] : []),
  );
  return rows.map(({ profiles, image_path, ...row }) => ({
    ...row,
    creatorName: profiles.display_name,
    hasImage: !!image_path,
    imageUrl: image_path ? urls.get(image_path) ?? null : null,
  }));
}

export async function listProducts(
  scope: Scope,
  { page, pageSize, status, creator, q, from, before, sort }: ListInput,
) {
  const start = (page - 1) * pageSize;
  const ascending = sort === "oldest";
  const catalog = (head = false) => {
    const query = scope.client.from("products").select(columns, {
      count: "exact",
      head,
    }).eq("team_id", scope.teamId).in("status", status);
    if (creator) query.eq("created_by", creator);
    if (q) {
      query.textSearch("search_vector", q, {
        config: "simple",
        type: "websearch",
      });
    }
    if (from) query.gte("created_at", from);
    if (before) query.lt("created_at", before);
    return query;
  };
  const { data, count, error } = await catalog().order("created_at", {
    ascending,
  }).order("id", { ascending })
    .range(start, start + pageSize - 1);
  if (error?.code === "PGRST103" && start > 0) {
    // A bookmarked page can become empty. Only recount for an invalid range.
    const result = await catalog(true).throwOnError();
    return { items: [], total: result.count ?? 0 };
  }
  if (error) throw new PostgrestError(error);
  return { items: await present(scope, data), total: count ?? 0 };
}

async function findProduct({ client, teamId }: Scope, id: string) {
  const { data } = await client.from("products").select(columns).eq(
    "team_id",
    teamId,
  ).eq("id", id).maybeSingle().throwOnError();
  return data;
}

export async function getProduct(scope: Scope, id: string) {
  const row = await findProduct(scope, id);
  if (!row) throw missing();
  return (await present(scope, [row]))[0];
}

async function existingDraft(scope: Scope, row: Row) {
  if (row.created_by !== scope.userId) throw conflict();
  const [product] = await present(scope, [row]);
  return { ...product, replayed: true };
}

// Constraint or policy failure guarantees rollback. Transport errors do not.
function rejected(code = "") {
  return code.startsWith("23") || code === "42501" || code === "PT400" ||
    code === "PT409";
}

export async function createProduct(
  scope: Scope,
  { id, title, description, image }: CreateInput,
) {
  const existing = await findProduct(scope, id);
  if (existing) return existingDraft(scope, existing);
  const path = image
    ? await uploadImage(scope.userId, scope.teamId, id, image)
    : null;
  const { data, error } = await scope.client.from("products").insert({
    id,
    title,
    description,
    team_id: scope.teamId,
    created_by: scope.userId,
    image_path: path,
  }).select(columns).single();
  if (!error) return (await present(scope, [data]))[0];

  // A lost response may hide a committed insert. Never delete on uncertainty.
  const saved = await findProduct(scope, id);
  if (path && saved?.image_path !== path && (saved || rejected(error.code))) {
    await removeUnused(path);
  }
  if (saved) return existingDraft(scope, saved);
  throw new PostgrestError(error);
}

export async function editProduct(scope: Scope, id: string, input: EditInput) {
  const before = await findProduct(scope, id);
  if (!before) throw missing();
  if (before.status !== "draft" || before.version !== input.expectedVersion) {
    throw conflict();
  }
  const uploaded = input.image
    ? await uploadImage(scope.userId, scope.teamId, id, input.image)
    : undefined;
  const image_path = input.removeImage ? null : uploaded;
  const { data, error } = await scope.client.from("products").update({
    title: input.title,
    description: input.description,
    image_path,
    version: input.expectedVersion + 1,
  }).eq("team_id", scope.teamId).eq("id", id).eq("status", "draft").eq(
    "version",
    input.expectedVersion,
  )
    .select(columns).maybeSingle();
  let saved = data;
  if (!saved) {
    const current = await findProduct(scope, id);
    if (uploaded && current?.image_path === uploaded) saved = current;
    else {
      if (
        uploaded &&
        (!error || rejected(error.code) ||
          current && current.version !== before.version)
      ) await removeUnused(uploaded);
      if (error) throw new PostgrestError(error);
      if (!current) throw missing();
      throw conflict();
    }
  }
  if (before.image_path && before.image_path !== saved.image_path) {
    await removeUnused(before.image_path);
  }
  return (await present(scope, [saved]))[0];
}

export async function transitionProduct(
  scope: Scope,
  id: string,
  expectedVersion: number,
  status: "active" | "deleted",
) {
  const { data } = await scope.client.from("products").update({
    status,
    version: expectedVersion + 1,
  })
    .eq("team_id", scope.teamId).eq("id", id).eq("version", expectedVersion)
    .in("status", status === "active" ? ["draft"] : ["draft", "active"]).select(
      columns,
    ).maybeSingle().throwOnError();
  if (!data) {
    if (!await findProduct(scope, id)) throw missing();
    throw conflict();
  }
  return (await present(scope, [data]))[0];
}
