import type { Draft } from '../schemas/product';

export type CreateAttempt = { image?: File | null; imageId: string | null };
export type SaveDraft = Draft & {
  id: string;
  expectedVersion?: number;
  image?: File | null;
  createAttempt?: { current?: CreateAttempt };
};

export type Transition = {
  id: string;
  action: 'publish' | 'delete';
  expectedVersion: number;
};
