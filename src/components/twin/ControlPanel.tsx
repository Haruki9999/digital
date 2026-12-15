import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { hasControlApi, sendPcCommand, type PcAction } from '../../api/client';
import { Card } from '../Card';
import { ConfirmDialog } from '../ConfirmDialog';
import { Icon, type IconName } from '../Icon';
import { Segmented } from '../Segmented';
import { useSettings } from '../../context/SettingsContext';
import { useCommandLog, type CommandStatus } from '../../hooks/useCommandLog';
import { offHoursPerNight, savedKwh, savedMnt } from '../../lib/calc';
import { fmtDateTime, fmtHour, fmtKwh, fmtMnt, fmtNum } from '../../lib/format';
import { BUILDING_NAMES, floorLabel, groupByBuildingFloor, roomLabel, type TwinRoom } from '../../lib/twin';

// The buttons send commands to the PC control script (POST /pc/command, see API.md).
// Without VITE_CONTROL_API_URL (the prototype) a button only shows a "not ready yet" notice.

interface Target {
  action: PcAction;
  building: string;
  room?: TwinRoom;
  pcs: number;
}

const NEXT_STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'lock', title: 'Админ нэвтрэлт', text: 'Зөвхөн эрх бүхий ажилтан унтраах товч ашиглана.' },
  {
    icon: 'clock',
    title: 'Хуваарьт унтраалт',
    text: 'Байр, давхар, өрөө тус бүрээр компьютерыг тогтсон цагт автоматаар унтраах.',
  },
  {
    icon: 'log',
    title: 'Хэмнэлтийн тайлан',
    text: 'Скриптийн бүртгэлээс хэмнэсэн кВт·ц, ₮, CO₂-ийг энэ самбар дээр харуулах.',
  },
];

const SHUTDOWN_HOUR = 20;
const FIRST_ROLLOUT = 5;

/** "Удирдлага" tab: shutdown / wake buttons, command log, next steps. */
export function ControlPanel({ rooms }: { rooms: TwinRoom[] }) {
  const { config } = useSettings();
  const { entries, add } = useCommandLog();
  const [target, setTarget] = useState<Target | null>(null);
  const [delay, setDelay] = useState<'0' | '5' | '10'>('10');
  const [busy, setBusy] = useState(false);

  const withPcs = rooms.filter((r) => r.pcs > 0);
  const groups = groupByBuildingFloor(withPcs);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(id);
  }, [notice]);

  const ask = (t: Target) => {
    if (!hasControlApi) {
      setNotice(
        'Унтраах функц одоогоор бэлэн болоогүй байна. Удахгүй нэмэгдэнэ.',
      );
      return;
    }
    setDelay('10');
    setTarget(t);
  };

  const confirm = async () => {
    if (!target) return;
    const delayMinutes = target.action === 'shutdown' ? Number(delay) : 0;
    const base = {
      action: target.action,
      building: target.building,
      room: target.room?.room,
      pcs: target.pcs,
      delayMinutes,
    };
    if (!hasControlApi) {
      add({ ...base, status: 'not-sent', detail: 'Скрипт холбогдоогүй' });
      setTarget(null);
      return;
    }
    setBusy(true);
    try {
      const res = await sendPcCommand({
        action: target.action,
        building: target.building,
        room: target.room?.room,
        delayMinutes,
      });
      add({
        ...base,
        status: res.accepted ? 'sent' : 'failed',
        detail: res.message ?? (res.affected !== undefined ? `${res.affected} компьютер` : undefined),
      });
    } catch (e) {
      add({ ...base, status: 'failed', detail: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
      setTarget(null);
    }
  };

  const targetName = target
    ? target.room
      ? `${target.building}-р байр, ${roomLabel(target.room)}`
      : `${target.building}-р байрны бүх өрөө`
    : '';

  // First-rollout estimate
  const offH = offHoursPerNight(SHUTDOWN_HOUR, config.workStartHour);
  const candidates = [...withPcs]
    .sort((a, b) => b.pcKw - a.pcKw)
    .slice(0, FIRST_ROLLOUT)
    .map((r) => {
      const kwh = savedKwh(r.pcs, config.idlePcWatts, offH, config.nightsPerMonth);
      return { r, kwh, mnt: savedMnt(kwh, config.tariffMntPerKwh) };
    });
  const totalKwh = candidates.reduce((s, c) => s + c.kwh, 0);

  return (
    <div className="space-y-4">

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <Card icon="power" title="Компьютер унтраах" subtitle="Өрөө эсвэл байр бүхэлд нь. Унтраахын өмнө баталгаажуулна.">
          {groups.length === 0 ? (
            <p className="text-sm text-muted">Компьютертэй өрөө алга.</p>
          ) : (
            <div className="space-y-6">
              {groups.map((g) => {
                const b = g.building;
                const pcs = g.rooms.reduce((sum, r) => sum + r.pcs, 0);
                return (
                  <section key={b}>
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2.5">
                      <p className="text-sm">
                        <span className="font-semibold">{BUILDING_NAMES[`b${b}`] ?? `${b}-р байр`}</span>{' '}
                        <span className="text-muted">
                          · {g.rooms.length} өрөө · {fmtNum(pcs)} компьютер
                        </span>
                      </p>
                      <ActionButton label="Бүгдийг унтраах" onClick={() => ask({ action: 'shutdown', building: b, pcs })} />
                    </div>
                    <ul className="mt-1">
                      {g.floors.map((f) => (
                        <Fragment key={f.floor ?? 'other'}>
                          <li className="px-3 pt-3 pb-1 text-xs font-medium text-muted">
                            {floorLabel(f.floor)}
                            {f.rooms.length === 0 && <span className="font-normal"> · компьютертэй өрөө алга</span>}
                          </li>
                          {f.rooms.map((r) => (
                            <li
                              key={r.id}
                              className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-2.5 pr-3 pl-5 last:border-0"
                            >
                              <span className="text-sm">
                                <span className="font-medium">{roomLabel(r)}</span>{' '}
                                <span className="text-muted">· {r.pcs} компьютер</span>
                              </span>
                              <ActionButton
                                label="Унтраах"
                                small
                                onClick={() => ask({ action: 'shutdown', building: b, room: r, pcs: r.pcs })}
                              />
                            </li>
                          ))}
                        </Fragment>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </Card>

        <Card icon="log" iconTone="neutral" title="Тушаалын бүртгэл" subtitle="Энэ хөтчөөс илгээсэн тушаалууд" className="self-start">
          {entries.length === 0 ? (
            <p className="text-sm text-muted">Одоогоор тушаал илгээгээгүй.</p>
          ) : (
            <ul className="max-h-[480px] divide-y divide-line overflow-y-auto">
              {entries.map((e) => (
                <li key={e.id} className="py-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      {e.action === 'shutdown' ? 'Унтраах' : 'Асаах'} · {e.building}-р байр
                      {e.room ? `, ${/^\d+$/.test(e.room) ? `${e.room} тоот` : e.room}` : ' (бүгд)'}
                    </span>
                    <StatusChip status={e.status} />
                  </div>
                  <p className="tabular mt-0.5 text-xs text-muted">
                    {fmtDateTime(new Date(e.at))} · {e.pcs} компьютер
                    {e.action === 'shutdown' && ` · ${e.delayMinutes ? `${e.delayMinutes} мин дараа` : 'шууд'}`}
                    {e.detail && ` · ${e.detail}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card icon="target" iconTone="good" title="Эхний ээлжинд хамрах өрөөнүүд" subtitle={`Компьютерын чадал хамгийн их ${FIRST_ROLLOUT} өрөө · ${fmtHour(SHUTDOWN_HOUR)}-д унтраавал`}>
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
              Хэмнэлтийн тооцоо
            </Link>
          </p>
        </Card>

        <Card icon="sparkle" title="Дараагийн шат" actions={<span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-ink">Удахгүй</span>}>
          <ol>
            {NEXT_STEPS.map((p, i) => (
              <li key={p.title} className="relative flex gap-4 pb-6 last:pb-0">
                {i < NEXT_STEPS.length - 1 && (
                  <span className="absolute top-10 bottom-1 left-[19px] w-px bg-line" aria-hidden="true" />
                )}
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface-2 text-muted">
                  <Icon name={p.icon} />
                </span>
                <div className="pt-1.5">
                  <p className="text-sm font-semibold">{p.title}</p>
                  <p className="mt-1 text-sm text-muted">{p.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      {notice && (
        <div
          role="status"
          className="card fixed bottom-6 left-1/2 z-30 flex w-[min(92vw,420px)] -translate-x-1/2 items-start gap-3 p-4 text-sm shadow-lg"
        >
          <span className="mt-0.5 text-warn-ink">
            <Icon name="alert" size={18} />
          </span>
          <p className="flex-1">{notice}</p>
          <button
            onClick={() => setNotice(null)}
            className="-m-1 rounded-md px-1.5 text-muted hover:bg-surface-2 hover:text-ink"
            aria-label="Хаах"
          >
            ×
          </button>
        </div>
      )}

      <ConfirmDialog
        open={target !== null}
        title={target?.action === 'shutdown' ? 'Компьютер унтраах уу?' : 'Компьютер асаах уу?'}
        confirmLabel={target?.action === 'shutdown' ? 'Унтраах' : 'Асаах'}
        danger={target?.action === 'shutdown'}
        busy={busy}
        onConfirm={confirm}
        onClose={() => !busy && setTarget(null)}
      >
        <p>
          <strong className="text-ink">{targetName}</strong> — {target ? fmtNum(target.pcs) : 0} компьютер.
        </p>
        {target?.action === 'shutdown' ? (
          <div className="mt-4">
            <p className="mb-2 text-ink">Хэзээ унтраах вэ?</p>
            <Segmented
              label="Унтраах хугацаа"
              value={delay}
              onChange={setDelay}
              options={[
                { value: '0', label: 'Одоо' },
                { value: '5', label: '5 мин дараа' },
                { value: '10', label: '10 мин дараа' },
              ]}
            />
            <p className="mt-3">
              {delay === '0'
                ? 'Хадгалаагүй ажил устаж болзошгүй.'
                : 'Хэрэглэгчдийн дэлгэц дээр анхааруулга гарч, ажлаа хадгалах хугацаа өгнө.'}
            </p>
          </div>
        ) : (
          <p className="mt-3">Сүлжээгээр асаах (Wake-on-LAN) тохиргоотой компьютерууд асна.</p>
        )}
        {!hasControlApi && (
          <p className="mt-3 text-warn-ink">Скрипт холбогдоогүй тул тушаал илгээгдэхгүй, зөвхөн бүртгэлд тэмдэглэнэ.</p>
        )}
      </ConfirmDialog>
    </div>
  );
}

function ActionButton({ label, small = false, onClick }: { label: string; small?: boolean; onClick: () => void }) {
  const size = small ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm';
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-line font-medium text-bad-ink hover:border-bad hover:bg-bad-soft ${size}`}
    >
      <Icon name="power" size={small ? 13 : 15} />
      {label}
    </button>
  );
}

function StatusChip({ status }: { status: CommandStatus }) {
  const map: Record<CommandStatus, [string, string]> = {
    sent: ['Илгээсэн', 'bg-good-soft text-good-ink'],
    failed: ['Алдаа', 'bg-bad-soft text-bad-ink'],
    'not-sent': ['Илгээгээгүй', 'border border-dashed border-line text-muted'],
  };
  const [label, cls] = map[status];
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{label}</span>;
}
