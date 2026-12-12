// API client. If VITE_API_URL is set, data comes from the real server;
// otherwise from the built-in mock generator. Responses are cached in memory
// so switching pages does not refetch (green software: fewer requests).

import type { Building, UsageQuery, UsageRecord } from './types';

const API_URL: string = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
export const isMock = API_URL === '';

const cache = new Map<string, Promise<unknown>>();
let lastFetch: Date | null = null;

/** When data was last actually loaded from the server/mock (not from cache). */
export const lastFetchedAt = () => lastFetch;

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit) return hit as Promise<T>;
  const p = load()
    .then((v) => {
      lastFetch = new Date();
      return v;
    })
    .catch((err) => {
      cache.delete(key); // don't cache failures – allow retry
      throw err;
    });
  cache.set(key, p);
  return p;
}

/** Clear the in-memory cache (used by the "refresh" button). */
export function clearCache() {
  cache.clear();
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  return (await res.json()) as T;
}

const mockDelay = () => new Promise((r) => setTimeout(r, 150));

export function getBuildings(): Promise<Building[]> {
  return cached('buildings', async () => {
    if (!isMock) return getJson<Building[]>('/api/buildings');
    const { mockBuildings } = await import('./mock');
    await mockDelay();
    return mockBuildings();
  });
}

export function getUsage(q: UsageQuery): Promise<UsageRecord[]> {
  const params = new URLSearchParams({ from: q.from, to: q.to, granularity: q.granularity });
  if (q.buildingId) params.set('buildingId', q.buildingId);
  const key = `usage?${params.toString()}`;
  return cached(key, async () => {
    if (!isMock) return getJson<UsageRecord[]>(`/api/usage?${params.toString()}`);
    const { mockUsage } = await import('./mock');
    await mockDelay();
    return mockUsage(q);
  });
}
