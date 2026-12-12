import { getBuildings, getUsage } from '../api/client';
import type { Building, UsageRecord } from '../api/types';
import { useDataVersion } from '../context/DataContext';
import { fullWindow, recentWindow } from '../lib/period';
import { useAsync } from './useAsync';

export function useBuildings() {
  const { version } = useDataVersion();
  return useAsync<Building[]>(getBuildings, `buildings:${version}`);
}

/** Daily records for all buildings, last 18 months. Shared by several pages (one request). */
export function useDailyUsage() {
  const { version } = useDataVersion();
  const w = fullWindow();
  return useAsync<UsageRecord[]>(
    () => getUsage({ ...w, granularity: 'day' }),
    `day:${w.from}:${w.to}:${version}`,
  );
}

/** Hourly records for all buildings, last `weeks` weeks. */
export function useHourlyUsage(weeks = 8) {
  const { version } = useDataVersion();
  const w = recentWindow(weeks);
  return useAsync<UsageRecord[]>(
    () => getUsage({ ...w, granularity: 'hour' }),
    `hour:${w.from}:${w.to}:${version}`,
  );
}

/** Filter by building id ('' = all). */
export const byBuilding = (records: UsageRecord[] | undefined, id: string) =>
  !records ? [] : id ? records.filter((r) => r.buildingId === id) : records;
