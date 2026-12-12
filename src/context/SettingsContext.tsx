import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_CONFIG, type AppConfig } from '../config';

const STORAGE_KEY = 'ced.settings.v1';

function load(): AppConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<Record<keyof AppConfig, unknown>>;
    const out = { ...DEFAULT_CONFIG };
    for (const k of Object.keys(DEFAULT_CONFIG) as (keyof AppConfig)[]) {
      const v = parsed[k];
      if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    }
    return out;
  } catch {
    return DEFAULT_CONFIG;
  }
}

function save(cfg: AppConfig) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // storage unavailable (private mode / quota) – keep in memory only
  }
}

interface SettingsValue {
  config: AppConfig;
  update: (patch: Partial<AppConfig>) => void;
  reset: () => void;
  /** True if the field still has its placeholder default value. */
  isDefault: (key: keyof AppConfig) => boolean;
}

const SettingsContext = createContext<SettingsValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<AppConfig>(load);

  const update = useCallback((patch: Partial<AppConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      save(next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    setConfig(DEFAULT_CONFIG);
  }, []);

  const value = useMemo<SettingsValue>(
    () => ({ config, update, reset, isDefault: (k) => config[k] === DEFAULT_CONFIG[k] }),
    [config, update, reset],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
