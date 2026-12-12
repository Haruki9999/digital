import { lastFetchedAt, isMock } from '../api/client';
import { useDataVersion } from '../context/DataContext';
import { useBuildings } from '../hooks/useData';
import { fmtDateTime } from '../lib/format';

/** Building filter + "last updated" + refresh. Filter state is shared across pages. */
export function DataToolbar({ showFilter = true }: { showFilter?: boolean }) {
  const { buildingId, setBuildingId, refresh } = useDataVersion();
  const { data: buildings } = useBuildings();
  const at = lastFetchedAt();

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      {showFilter && (
        <label className="flex items-center gap-2">
          <span className="text-muted">Барилга:</span>
          <select
            value={buildingId}
            onChange={(e) => setBuildingId(e.target.value)}
            className="rounded-lg border border-line bg-surface px-2 py-1.5"
          >
            <option value="">Бүх барилга</option>
            {buildings?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <span className="text-muted">
        Сүүлд шинэчилсэн: <span className="tabular text-ink">{at ? fmtDateTime(at) : '—'}</span>
        {isMock && <span className="ml-2 rounded bg-warn-soft px-1.5 py-0.5 text-xs text-warn-ink">туршилтын өгөгдөл</span>}
      </span>
      <button
        onClick={refresh}
        className="rounded-lg border border-line bg-surface px-2.5 py-1.5 hover:bg-surface-2"
        title="Өгөгдлийг серверээс дахин татах"
      >
        ↻ Шинэчлэх
      </button>
    </div>
  );
}
