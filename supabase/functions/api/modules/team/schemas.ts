import { z } from "zod";

const name = z.string().trim().refine(
  (value) => [...value].length >= 1 && [...value].length <= 50,
  "Enter 1–50 characters.",
);
export const createSchema = z.strictObject({
  displayName: name,
  teamName: name,
});
export const joinSchema = z.strictObject({
  displayName: name,
  inviteCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6}$/),
});
