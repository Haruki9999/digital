import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { clearCache } from '../api/client';

interface DataContextValue {
  /** Changes when the user presses "refresh"; data hooks refetch on change. */
  version: number;
  refresh: () => void;
  /** Building filter shared across pages ('' = all buildings). */
  buildingId: string;
  setBuildingId: (id: string) => void;
}

const DataContext = createContext<DataContextValue>({
  version: 0,
  refresh: () => {},
  buildingId: '',
  setBuildingId: () => {},
});

export function DataProvider({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const [buildingId, setBuildingId] = useState('');
  const refresh = useCallback(() => {
    clearCache();
    setVersion((v) => v + 1);
  }, []);
  return <DataContext.Provider value={{ version, refresh, buildingId, setBuildingId }}>{children}</DataContext.Provider>;
}

export const useDataVersion = () => useContext(DataContext);
