import { useEffect, useState } from 'react';
import { Box, RefreshCw } from 'lucide-react';

function healthUrl(projectUrl?: string) {
  if (!projectUrl || !URL.canParse(projectUrl)) return null;
  const url = new URL(projectUrl);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password
  )
    return null;
  return new URL('/functions/v1/api/health', url).href;
}

type Status = 'Checking' | 'Connected' | 'Unavailable';

const colors = {
  Checking: 'bg-amber-500 motion-safe:animate-pulse',
  Connected: 'bg-green-500',
  Unavailable: 'bg-red-500',
};

export function ApiStatus({ projectUrl }: { projectUrl?: string }) {
  const endpoint = healthUrl(projectUrl);
  const [status, setStatus] = useState<Status>('Checking');

  useEffect(() => {
    if (!endpoint || status !== 'Checking') return;
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(5000),
    ]);

    async function check(url: string) {
      try {
        const response = await fetch(url, { signal, cache: 'no-store' });
        if (response.status !== 200) throw new Error('API unavailable');
        const data: unknown = await response.json();
        if (
          !data ||
          typeof data !== 'object' ||
          !('status' in data) ||
          data.status !== 'ok'
        ) {
          throw new Error('Unexpected health response');
        }
        if (!controller.signal.aborted) setStatus('Connected');
      } catch {
        if (!controller.signal.aborted) setStatus('Unavailable');
      }
    }

    void check(endpoint);
    return () => controller.abort();
  }, [endpoint, status]);

  return (
    <main className="grid min-h-dvh place-items-center bg-neutral-50 px-5 text-neutral-950">
      <section className="w-full max-w-md">
        <h1 className="mb-6 flex items-center gap-2 text-xl font-semibold tracking-tight">
          <Box aria-hidden="true" /> TeamProducts
        </h1>
        <div className="rounded-xl border border-neutral-200 bg-white p-6 text-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-medium">Local API</h2>
            <span role="status" className="flex items-center gap-2">
              <span
                className={`size-2 rounded-full ${endpoint ? colors[status] : 'bg-amber-500'}`}
              />
              {endpoint ? status : 'Setup required'}
            </span>
          </div>
          <p className="mt-3 break-all font-mono text-xs text-neutral-600">
            {endpoint ?? 'Set VITE_SUPABASE_URL to a valid HTTP or HTTPS URL.'}
          </p>
          {endpoint && status === 'Unavailable' && (
            <div className="mt-5 flex items-center justify-between gap-4 border-t border-neutral-200 pt-5">
              <p className="text-neutral-600">
                Check the local Supabase stack and API function.
              </p>
              <button
                className="flex cursor-pointer items-center gap-2 rounded-md bg-neutral-950 px-4 py-2 font-medium text-white hover:bg-neutral-800"
                onClick={() => setStatus('Checking')}
              >
                <RefreshCw size={14} aria-hidden="true" /> Retry
              </button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
