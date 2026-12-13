import { useCallback, useState } from 'react';
import type { PcAction } from '../api/client';

export type CommandStatus = 'sent' | 'failed' | 'not-sent';

export interface CommandLogEntry {
  id: string;
  at: number;
  action: PcAction;
  building: string;
  room?: string;
  pcs: number;
  delayMinutes: number;
  status: CommandStatus;
  detail?: string;
}

const KEY = 'ced.pcCommandLog.v1';
const MAX = 50;

function load(): CommandLogEntry[] {
  try {
    const raw = sessionStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as CommandLogEntry[]) : [];
  } catch {
    return [];
  }
}

/** Commands sent from this browser tab (kept for the session, newest first). */
export function useCommandLog() {
  const [entries, setEntries] = useState<CommandLogEntry[]>(load);

  const add = useCallback((e: Omit<CommandLogEntry, 'id' | 'at'>) => {
    setEntries((prev) => {
      const next = [{ ...e, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: Date.now() }, ...prev].slice(
        0,
        MAX,
      );
      try {
        sessionStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable – keep in memory */
      }
      return next;
    });
  }, []);

  return { entries, add };
}
