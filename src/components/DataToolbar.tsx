import { lastFetchedAt } from '../api/client';
import { useDataVersion } from '../context/DataContext';
import { useBuildings } from '../hooks/useData';
import { fmtDateTime } from '../lib/format';
import { Icon } from './Icon';
import { Segmented } from './Segmented';

/** Building filter + "last updated" + refresh. Filter state is shared across pages. */
export function DataToolbar({ showFilter = true }: { showFilter?: boolean }) {
  const { buildingId, setBuildingId, refresh } = useDataVersion();
  const { data: buildings } = useBuildings();
  const at = lastFetchedAt();

  return (
    <div className="flex flex-wrap items-center gap-3">
      {showFilter && buildings && (
        <Segmented
          label="Барилга"
          value={buildingId}
          onChange={setBuildingId}
          options={[{ value: '', label: 'Бүгд' }, ...buildings.map((b) => ({ value: b.id, label: shortName(b.name) }))]}
        />
      )}
      <span className="flex items-center gap-1 text-xs text-muted">
        <span>
          Сүүлд шинэчилсэн <span className="tabular text-ink">{at ? fmtDateTime(at) : '—'}</span>
        </span>
        <button
          onClick={refresh}
          className="rounded-md p-1.5 hover:bg-surface-2 hover:text-ink"
          aria-label="Өгөгдлийг дахин татах"
          title="Өгөгдлийг дахин татах"
        >
          <Icon name="refresh" size={15} />
        </button>
      </span>
    </div>
  );
}

/** "Хичээлийн 7-р байр" → "7-р байр" for compact controls. */
export const shortName = (name: string) => name.replace(/^Хичээлийн\s+/, '');
