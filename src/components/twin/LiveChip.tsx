import { Icon } from '../Icon';
import type { LiveState } from '../../lib/sensor';

/** Light state chip: on (amber + bulb), off (muted), stale (dashed). Always text, never color alone. */
export function LiveChip({ state, small = false }: { state: LiveState; small?: boolean }) {
  const size = small ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm';
  if (state === 'on')
    return (
      <span className={`inline-flex items-center gap-1 rounded-full bg-warn-soft font-medium whitespace-nowrap text-warn-ink ${size}`}>
        <Icon name="bulb" size={small ? 12 : 15} /> Асаалттай
      </span>
    );
  if (state === 'off')
    return (
      <span className={`inline-flex items-center rounded-full bg-surface-2 font-medium whitespace-nowrap text-muted ${size}`}>
        Унтраалттай
      </span>
    );
  return (
    <span
      className={`inline-flex items-center rounded-full border border-dashed border-line font-medium whitespace-nowrap text-muted ${size}`}
    >
      Мэдээлэл ирэхгүй
    </span>
  );
}
