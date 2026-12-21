'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export function useQuery<T>(fetcher: () => Promise<T>, deps: unknown[] = [], intervalMs?: number) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const result = await fetcher();
        setData(result);
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    deps,
  );

  useEffect(() => {
    void reload();
    if (!intervalMs) return;

    let id: ReturnType<typeof setInterval> | null = null;

    const startInterval = () => {
      if (id) clearInterval(id);
      id = setInterval(() => {
        if (document.visibilityState === 'visible') void reload(true);
      }, intervalMs);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void reload(true);
        startInterval();
      } else if (id) {
        clearInterval(id);
        id = null;
      }
    };

    startInterval();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (id) clearInterval(id);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [reload, intervalMs]);

  return { data, error, loading, reload };
}
