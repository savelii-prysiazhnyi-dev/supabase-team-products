import axios from 'axios';
import type { Session } from '@supabase/supabase-js';
import { z } from 'zod';

const api = axios.create({
  baseURL: import.meta.env.VITE_SUPABASE_URL + '/functions/v1/api',
  headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
  timeout: 15000,
});

const errorBody = z.object({
  code: z.string(),
  message: z.string(),
  retryAfter: z.int().positive().optional(),
  fields: z.record(z.string(), z.array(z.string())).optional(),
});
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status?: number,
    readonly fields?: Record<string, string[]>,
    readonly retryAfter?: number,
  ) {
    super(message);
  }
}

export async function request<T>(
  session: Pick<Session, 'access_token'>,
  path: string,
  schema: z.ZodType<T>,
  options: {
    signal?: AbortSignal;
    body?: object;
    method?: 'GET' | 'POST' | 'PATCH';
    params?: Record<string, number | string | undefined>;
  } = {},
): Promise<T> {
  try {
    const response = await api.request<unknown>({
      method: options.method ?? (options.body ? 'POST' : 'GET'),
      params: options.params,
      url: path,
      data: options.body,
      signal: options.signal,
      headers: { Authorization: 'Bearer ' + session.access_token },
    });
    const parsed = schema.safeParse(response.data);
    if (!parsed.success)
      throw new ApiError('Unexpected server response.', 'INVALID_RESPONSE');
    return parsed.data;
  } catch (error) {
    if (axios.isCancel(error) || !axios.isAxiosError(error)) throw error;
    const parsed = errorBody.safeParse(error.response?.data);
    throw new ApiError(
      parsed.data?.message ?? 'Request failed. Please try again.',
      parsed.data?.code ?? 'REQUEST_FAILED',
      error.response?.status,
      parsed.data?.fields,
      parsed.data?.retryAfter,
    );
  }
}
