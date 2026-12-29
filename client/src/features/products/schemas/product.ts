import { z } from 'zod';
import type { Database } from '../../../../../supabase/functions/_shared/database.types';

type Row = Database['public']['Tables']['products']['Row'];
const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1, 'Required.')
    .refine(
      value => !value.includes('\0') && [...value].length <= max,
      'Enter up to ' + max + ' characters.',
    );
export const draftSchema = z.object({
  title: text(100),
  description: text(2000),
});
export type Draft = z.infer<typeof draftSchema>;
export const productSchema = z.object({
  id: z.uuid(),
  team_id: z.uuid(),
  created_by: z.uuid(),
  creatorName: z.string(),
  title: z.string(),
  description: z.string(),
  status: z.enum(['draft', 'active', 'deleted']),
  version: z.int().positive(),
  created_at: z.string(),
  updated_at: z.string(),
  deleted_at: z.string().nullable(),
  hasImage: z.boolean(),
  imageId: z.string().nullable().optional(),
  imageUrl: z.string().startsWith('/storage/v1/').nullable(),
  replayed: z.boolean().optional(),
}) satisfies z.ZodType<Omit<Row, 'image_path' | 'search_vector'>>;
export type Product = z.infer<typeof productSchema>;
export const pageSchema = z.object({
  items: z.array(productSchema),
  total: z.int().nonnegative(),
});
export type CreateAttempt = { image?: File | null; imageId: string | null };
export type SaveDraft = Draft & {
  id: string;
  expectedVersion?: number;
  image?: File | null;
  createAttempt?: { current?: CreateAttempt };
};
