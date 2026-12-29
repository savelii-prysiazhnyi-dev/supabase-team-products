import axios from 'axios';
import type { Session } from '@supabase/supabase-js';
import { z } from 'zod';
import { supabase } from './supabase';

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
  session: Pick<Session, 'access_token'> & Partial<Pick<Session, 'user'>>,
  path: string,
  schema: z.ZodType<T>,
  options: {
    signal?: AbortSignal;
    body?: object;
    method?: 'GET' | 'POST' | 'PATCH';
    params?: Record<string, number | string | undefined>;
  } = {},
  retryAuth = true,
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
    if (
      error.response?.status === 401 &&
      supabase &&
      session.user &&
      !options.signal?.aborted
    ) {
      const userId = session.user.id;
      const { data } = await supabase.auth.getSession();
      if (data.session?.user.id === userId) {
        if (retryAuth) {
          if (data.session.access_token !== session.access_token)
            return request(data.session, path, schema, options, false);
          const { data: refreshed, error: refreshError } =
            await supabase.auth.refreshSession();
          if (refreshed.session?.user.id === userId && !options.signal?.aborted)
            return request(refreshed.session, path, schema, options, false);
          if (
            refreshError?.status &&
            refreshError.status >= 400 &&
            refreshError.status < 500 &&
            refreshError.status !== 429
          ) {
            const { data: current } = await supabase.auth.getSession();
            if (
              current.session?.user.id === userId &&
              current.session.access_token === session.access_token
            )
              await supabase.auth.signOut({ scope: 'local' });
          }
        } else if (data.session.access_token === session.access_token) {
          await supabase.auth.signOut({ scope: 'local' });
        }
      }
    }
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
