import { useCallback, useEffect, useState } from 'react';
import { clearSensorCache, getSensorReadings, hasSensorApi, sensorFetchedAt } from '../api/client';
import type { SensorReading } from '../api/types';
import { useDataVersion } from '../context/DataContext';
import { useAsync } from './useAsync';

/** Auto-refresh interval. The API returns every sample at once, so keep it modest. */
export const SENSOR_REFRESH_MS = 5 * 60_000;

/**
 * Light-sensor data shared by the whole Digital twin page:
 * one request, refreshed every few minutes while the tab is visible.
 */
export function useSensorFeed() {
  const { version } = useDataVersion();
  const [tick, setTick] = useState(0);
  const q = useAsync<SensorReading[]>(
    () => (hasSensorApi ? getSensorReadings() : Promise.resolve([])),
    `sensor:${version}:${tick}`,
  );

  const refresh = useCallback(() => {
    clearSensorCache();
    setTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!hasSensorApi) return;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, SENSOR_REFRESH_MS);
    return () => clearInterval(id);
  }, [refresh]);

  return { ...q, refresh, fetchedAt: sensorFetchedAt(), enabled: hasSensorApi };
}

export type SensorFeed = ReturnType<typeof useSensorFeed>;
