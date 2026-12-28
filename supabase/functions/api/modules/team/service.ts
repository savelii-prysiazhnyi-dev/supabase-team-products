import { callerClient, onboardingClient } from "../../../_shared/auth.ts";
import type { z } from "zod";
import type { createSchema, joinSchema } from "./schemas.ts";

export async function membership(
  client: ReturnType<typeof callerClient>,
  userId: string,
) {
  const { data: profile, error } = await client.from("profiles").select(
    "display_name, team_id",
  ).eq("id", userId).maybeSingle();
  if (error) throw error;
  if (!profile?.team_id) {
    return { displayName: profile?.display_name ?? null, team: null };
  }
  const { data: team, error: teamError } = await client.from("teams").select(
    "id,name,created_by,invite_code",
  ).eq("id", profile.team_id).single();
  if (teamError) throw teamError;
  const members = [];
  // PostgREST limits each page to 1000 rows.
  for (let offset = 0;; offset += 1000) {
    const { data, error } = await client.from("profiles").select(
      "id,display_name",
    ).eq("team_id", team.id).order("id").range(offset, offset + 999);
    if (error) throw error;
    members.push(...data);
    if (data.length < 1000) break;
  }
  return { displayName: profile.display_name, team: { ...team, members } };
}

export function inviteCode() {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "";
  while (code.length < 6) {
    const byte = crypto.getRandomValues(new Uint8Array(1))[0];
    if (byte < 252) code += alphabet[byte % 36];
  }
  return code;
}

export async function assign(
  client: ReturnType<typeof callerClient>,
  userId: string,
  input: z.infer<typeof createSchema> | z.infer<typeof joinSchema>,
) {
  const existing = await membership(client, userId);
  if (existing.team) return existing;
  const admin = onboardingClient();
  for (let attempt = 0; attempt < 8; attempt++) {
    const args = { p_user_id: userId, p_display_name: input.displayName };
    const { error } = "teamName" in input
      ? await admin.rpc("create_team", {
        ...args,
        p_team_name: input.teamName,
        p_invite_code: inviteCode(),
      })
      : await admin.rpc("join_team", {
        ...args,
        p_invite_code: input.inviteCode,
      });
    if (!error || error.code === "PT409") {
      const result = await membership(client, userId);
      if (!result.team) throw new Error("Missing assigned membership");
      return result;
    }
    if (
      error.code === "23505" && error.message.includes("teams_invite_code_key")
    ) continue;
    throw error;
  }
  throw new Error("Invite code allocation exhausted");
}
