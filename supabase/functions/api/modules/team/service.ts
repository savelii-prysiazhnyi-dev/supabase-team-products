import { PostgrestError } from "@supabase/supabase-js";
import { type callerClient, privilegedClient } from "../../../_shared/auth.ts";
import { ApiError } from "../../../_shared/errors.ts";
import type { z } from "zod";
import type { createSchema, joinSchema } from "./schemas.ts";

type CallerClient = ReturnType<typeof callerClient>;

export async function getTeamMembership(
  client: CallerClient,
  userId: string,
) {
  const { data: profile } = await client.from("profiles").select(
    "display_name, team_id",
  ).eq("id", userId).maybeSingle().throwOnError();
  if (!profile?.team_id) {
    return { displayName: profile?.display_name ?? null, team: null };
  }
  const { data: team } = await client.from("teams").select(
    "id,name,created_by,invite_code",
  ).eq("id", profile.team_id).single().throwOnError();
  const members = [];
  // PostgREST limits each page to 1000 rows.
  for (let offset = 0;; offset += 1000) {
    const { data } = await client.from("profiles").select(
      "id,display_name",
    ).eq("team_id", team.id).order("id").range(offset, offset + 999)
      .throwOnError();
    members.push(...data);
    if (data.length < 1000) break;
  }
  return { displayName: profile.display_name, team: { ...team, members } };
}

export function generateInviteCode() {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "";
  while (code.length < 6) {
    const byte = crypto.getRandomValues(new Uint8Array(1))[0];
    if (byte < 252) code += alphabet[byte % 36];
  }
  return code;
}

async function loadAssignedMembership(
  client: CallerClient,
  userId: string,
  error: PostgrestError | null,
) {
  // PT409 means a concurrent assignment won. Reload under the caller's RLS.
  if (error && error.code !== "PT409") throw new PostgrestError(error);
  const result = await getTeamMembership(client, userId);
  if (!result.team) throw new Error("Missing assigned membership");
  return result;
}

export async function createTeam(
  client: CallerClient,
  userId: string,
  input: z.infer<typeof createSchema>,
) {
  const existing = await getTeamMembership(client, userId);
  if (existing.team) return existing;

  const admin = privilegedClient();
  for (let attempt = 0; attempt < 8; attempt++) {
    const { error } = await admin.rpc("create_team", {
      p_user_id: userId,
      p_display_name: input.displayName,
      p_team_name: input.teamName,
      p_invite_code: generateInviteCode(),
    });
    if (
      error?.code === "23505" && error.message.includes("teams_invite_code_key")
    ) continue;
    return loadAssignedMembership(client, userId, error);
  }
  throw new Error("Invite code allocation exhausted");
}

export async function joinTeam(
  client: CallerClient,
  userId: string,
  input: z.infer<typeof joinSchema>,
) {
  const existing = await getTeamMembership(client, userId);
  if (existing.team) return existing;

  const { data, error } = await privilegedClient().rpc("join_team", {
    p_user_id: userId,
    p_display_name: input.displayName,
    p_invite_code: input.inviteCode,
  });
  if (data === -1) {
    throw new ApiError(
      400,
      "INVALID_INVITE_CODE",
      "This invite code is invalid.",
    );
  }
  if (data && data > 0) {
    throw new ApiError(
      429,
      "RATE_LIMITED",
      `Too many invite attempts. Try again in ${data} seconds.`,
      undefined,
      data,
    );
  }
  return loadAssignedMembership(client, userId, error);
}
