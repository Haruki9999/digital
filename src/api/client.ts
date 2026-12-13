// API client. If VITE_API_URL is set, data comes from the real server;
// otherwise from the built-in mock generator. Responses are cached in memory
// so switching pages does not refetch (green software: fewer requests).

import type { Building, SensorReading, UsageQuery, UsageRecord } from './types';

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

async function getJson<T>(path: string, base = API_URL): Promise<T> {
  const res = await fetch(`${base}${path}`, { headers: { Accept: 'application/json' } });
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

// ---------------------------------------------------------------------------
// Light-sensor API (separate server): GET ${VITE_SENSOR_API_URL}/sensor/get
// Returns every sample at once (no filtering on the server side).

const SENSOR_URL: string = (import.meta.env.VITE_SENSOR_API_URL ?? '').replace(/\/+$/, '');
export const hasSensorApi = SENSOR_URL !== '';

let sensorFetch: Date | null = null;
export const sensorFetchedAt = () => sensorFetch;

function isReading(x: unknown): x is SensorReading {
  const r = x as Record<string, unknown>;
  return (
    !!r &&
    typeof r.sensor_name === 'string' &&
    typeof r.date === 'string' &&
    typeof r.time === 'string' &&
    typeof r.building_num === 'string' &&
    typeof r.room_num === 'string' &&
    typeof r.isLightOn === 'boolean'
  );
}

export function getSensorReadings(): Promise<SensorReading[]> {
  return cached('sensor', async () => {
    const data = await getJson<unknown>('/sensor/get', SENSOR_URL);
    if (!Array.isArray(data)) throw new Error('Мэдрэгчийн API массив буцаасангүй');
    sensorFetch = new Date();
    return data.filter(isReading);
  });
}

/** Drop only the sensor response so the next call refetches it. */
export function clearSensorCache() {
  cache.delete('sensor');
}

// ---------------------------------------------------------------------------
// PC control script (separate server): POST ${VITE_CONTROL_API_URL}/pc/command
// Not implemented on the server side yet – see API.md. Without the URL the UI
// shows the buttons but never sends anything.

const CONTROL_URL: string = (import.meta.env.VITE_CONTROL_API_URL ?? '').replace(/\/+$/, '');
export const hasControlApi = CONTROL_URL !== '';

export type PcAction = 'shutdown' | 'wake';

export interface PcCommand {
  action: PcAction;
  /** "7" | "8" */
  building: string;
  /** Omit for the whole building. */
  room?: string;
  /** Shutdown only: minutes users get to save their work (0 = now). */
  delayMinutes: number;
}

export interface PcCommandResult {
  accepted: boolean;
  /** Number of PCs the script will act on, if the server reports it. */
  affected?: number;
  message?: string;
}

export async function sendPcCommand(cmd: PcCommand): Promise<PcCommandResult> {
  if (!hasControlApi) throw new Error('Унтраах скриптийн API холбогдоогүй');
  const res = await fetch(`${CONTROL_URL}/pc/command`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(cmd),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  return (await res.json()) as PcCommandResult;
}
