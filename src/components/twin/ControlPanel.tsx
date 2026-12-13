import { Link } from 'react-router-dom';
import { Card } from '../Card';
import { Icon, type IconName } from '../Icon';
import { useSettings } from '../../context/SettingsContext';
import { offHoursPerNight, savedKwh, savedMnt } from '../../lib/calc';
import { fmtHour, fmtKwh, fmtMnt, fmtNum } from '../../lib/format';
import { roomLabel, type TwinRoom } from '../../lib/twin';

// Placeholder only – the PC shutdown feature will be implemented later.
// Intentionally contains no shutdown logic.

const PLANNED: { icon: IconName; title: string; text: string }[] = [
  { icon: 'lock', title: 'Админ нэвтрэлт', text: 'Зөвхөн эрх бүхий ажилтан нэвтэрч удирдана.' },
  {
    icon: 'clock',
    title: 'Хуваарьт унтраалт',
    text: 'Байр, давхар, өрөө тус бүрээр компьютерыг тогтсон цагт унтраах хуваарь тохируулна.',
  },
  {
    icon: 'bell',
    title: 'Хэрэглэгчид урьдчилан анхааруулах',
    text: 'Унтраахаас 5–10 минутын өмнө дэлгэц дээр мэдэгдэл гаргаж, ажлаа хадгалах боломж олгоно.',
  },
  {
    icon: 'log',
    title: 'Бүртгэл ба хэмнэлтийн тайлан',
    text: 'Унтраалт бүрийг бүртгэж, хэмнэсэн кВт·ц, ₮, CO₂-ийг энэ самбар дээр харуулна.',
  },
];

/** Default shutdown time used for the first-rollout estimate. */
const SHUTDOWN_HOUR = 20;
const FIRST_ROLLOUT = 5;

/** "Удирдлага" tab: planned features and the rooms to start with. */
export function ControlPanel({ rooms }: { rooms: TwinRoom[] }) {
  const { config } = useSettings();
  const offH = offHoursPerNight(SHUTDOWN_HOUR, config.workStartHour);
  const candidates = [...rooms]
    .filter((r) => r.pcs > 0)
    .sort((a, b) => b.pcKw - a.pcKw)
    .slice(0, FIRST_ROLLOUT)
    .map((r) => {
      const kwh = savedKwh(r.pcs, config.idlePcWatts, offH, config.nightsPerMonth);
      return { r, kwh, mnt: savedMnt(kwh, config.tariffMntPerKwh) };
    });
  const totalKwh = candidates.reduce((s, c) => s + c.kwh, 0);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card
        title="Төлөвлөгдсөн боломжууд"
        actions={<span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-ink">Удахгүй</span>}
      >
        <ol>
          {PLANNED.map((p, i) => (
            <li key={p.title} className="relative flex gap-4 pb-7 last:pb-0">
              {i < PLANNED.length - 1 && (
                <span className="absolute top-10 bottom-1 left-[19px] w-px bg-line" aria-hidden="true" />
              )}
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface-2 text-muted">
                <Icon name={p.icon} />
              </span>
              <div className="pt-1.5">
                <p className="text-sm font-semibold">
                  <span className="figure mr-2 text-muted">{String(i + 1).padStart(2, '0')}</span>
                  {p.title}
                </p>
                <p className="mt-1 text-sm text-muted">{p.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <Card
        title="Эхний ээлжинд хамрах өрөөнүүд"
        subtitle={`Компьютерын чадал хамгийн их ${FIRST_ROLLOUT} өрөө · ${fmtHour(SHUTDOWN_HOUR)}-д унтраавал`}
      >
        {candidates.length === 0 ? (
          <p className="text-sm text-muted">Энэ байранд компьютертэй өрөө алга.</p>
        ) : (
          <>
            <ul className="divide-y divide-line">
              {candidates.map(({ r, kwh, mnt }, i) => (
                <li key={r.id} className="flex items-center gap-4 py-3">
                  <span className="figure w-5 text-sm text-muted">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                      {roomLabel(r)} <span className="text-xs font-normal text-muted">{r.building}-р байр</span>
                    </span>
                    <span className="text-xs text-muted">{fmtNum(r.pcs)} компьютер</span>
                  </span>
                  <span className="tabular text-right text-sm">
                    <span className="block font-medium text-good-ink">−{fmtKwh(kwh)}</span>
                    <span className="text-xs text-muted">{fmtMnt(mnt)} / сар</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-4 border-t border-line pt-4 text-sm">
              Нийт сард <strong className="figure text-good-ink">{fmtKwh(totalKwh)}</strong> хэмнэх боломжтой.{' '}
              <Link to="/savings" className="text-muted underline underline-offset-2 hover:text-ink">
                Хэмнэлтийн тооцоолуур
              </Link>
            </p>
            <p className="mt-2 text-xs text-muted">
              Тооцоо: компьютер × {fmtNum(config.idlePcWatts)} Вт (сул зогсолт) × {fmtNum(offH, 1)} ц ×{' '}
              {config.nightsPerMonth} шөнө.
            </p>
          </>
        )}
      </Card>
    </div>
  );
}
