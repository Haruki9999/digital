/** One aggregated (or raw hourly) consumption record. */
export interface UsageRecord {
  /** Start of the time bucket, ISO 8601 with offset, e.g. "2026-03-01T00:00:00+08:00". */
  timestamp: string;
  buildingId: string;
  floor?: number;
  roomId?: string;
  /** Energy consumed in the bucket, kWh. */
  kwh: number;
}

export interface Building {
  id: string;
  name: string;
  computerCount: number;
}

export type Granularity = 'hour' | 'day' | 'month';

export interface UsageQuery {
  /** Omit for all buildings. */
  buildingId?: string;
  /** Inclusive start, ISO 8601. */
  from: string;
  /** Exclusive end, ISO 8601. */
  to: string;
  granularity: Granularity;
}
