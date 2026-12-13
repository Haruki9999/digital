import { useEffect, useId, useState, type ReactNode } from 'react';
import { Card } from '../components/Card';
import { shortName } from '../components/DataToolbar';
import { Segmented } from '../components/Segmented';
import { PageHeader } from '../components/PageHeader';
import { Skeleton } from '../components/Skeleton';
import { ErrorState } from '../components/ErrorState';
import { TreeGlyph } from '../components/Icon';
import { useDataVersion } from '../context/DataContext';
import { useSettings } from '../context/SettingsContext';
import { useBuildings } from '../hooks/useData';
import { offHoursPerNight, savedCo2, savedKwh, savedMnt, treeEquivalent } from '../lib/calc';
import { fmtCo2, fmtHour, fmtKwh, fmtMnt, fmtNum } from '../lib/format';

const TIPS = [
  'Хичээл дууссаны дараа компьютерыг бүрэн унтраах. «Унтах» горим ч бага зэрэг цахилгаан зарцуулдаг.',
  'Дэлгэцийг 5–10 минут идэвхгүй болоход унтардаг, компьютерыг 20–30 минутад унтах горимд ордог болгох.',
  'Проектор, принтер, чанга яригчийг сүүлчийн хичээлийн дараа унтраалгатай салаалагчаар салгах.',
  'Хоосон анги, коридорын гэрлийг унтраах; хөдөлгөөн мэдрэгчтэй гэрэлтүүлэг суурилуулах.',
  'Өдрийн гэрлийг ашиглах: хөшгийг нээж, ширээг цонхны ойролцоо байрлуулах.',
  'Цахилгаан халаагуурыг хаалттай өрөөнд, зөвхөн хэрэгтэй үед ашиглах.',
  'Хуучин тоног төхөөрөмжийг эрчим хүчний хэмнэлттэй загвараар солих.',
  'Оюутан, багш нарт энэ самбарыг үзүүлж, «Сүүлд гарсан хүн унтраана» зарчмыг түгээх.',
];

export default function Savings() {
  const { config } = useSettings();
  const { buildingId: sharedBuilding } = useDataVersion();
  const buildings = useBuildings();
  const [buildingId, setBuildingId] = useState(sharedBuilding);
  const [shutdown, setShutdown] = useState(18);
  const [pcCount, setPcCount] = useState<number | ''>('');
  const [nights, setNights] = useState(config.nightsPerMonth);
  const ids = { s: useId(), p: useId(), n: useId() };

  // Prefill the PC count from building data whenever the building changes.
  useEffect(() => {
    if (!buildings.data) return;
    const list = buildingId ? buildings.data.filter((b) => b.id === buildingId) : buildings.data;
    setPcCount(list.reduce((s, b) => s + b.computerCount, 0));
  }, [buildingId, buildings.data]);

  const pcs = pcCount === '' ? 0 : pcCount;
  const offH = offHoursPerNight(shutdown, config.workStartHour);
  const kwh = savedKwh(pcs, config.idlePcWatts, offH, nights);
  const mnt = savedMnt(kwh, config.tariffMntPerKwh);
  const co2 = savedCo2(kwh, config.emissionFactorKgPerKwh);
  const trees = treeEquivalent(co2 * 12, config.kgCo2PerTreePerYear);

  return (
    <>
      <PageHeader
        title="Хэмнэлт"
        intro="Компьютерыг шөнө унтраавал хэр их эрчим хүч, мөнгө, CO₂ хэмнэхийг тооцоол."
      />

      {buildings.error ? (
        <ErrorState error={buildings.error} onRetry={buildings.retry} />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-5">
            <Card title="Тооцоолуур" className="lg:col-span-2">
              <div className="space-y-5">
                <div>
                  <p className="mb-2 text-sm text-muted">Барилга</p>
                  {buildings.data ? (
                    <Segmented
                      label="Барилга"
                      value={buildingId}
                      onChange={setBuildingId}
                      options={[
                        { value: '', label: 'Бүгд' },
                        ...buildings.data.map((b) => ({ value: b.id, label: shortName(b.name) })),
                      ]}
                    />
                  ) : (
                    <Skeleton className="h-9 w-56" />
                  )}
                </div>

                <div>
                  <label htmlFor={ids.s} className="mb-1 flex justify-between text-sm">
                    <span className="text-muted">Унтраах цаг</span>
                    <strong className="tabular text-lg">{fmtHour(shutdown)}</strong>
                  </label>
                  <input
                    id={ids.s}
                    type="range"
                    min={18}
                    max={24}
                    step={0.5}
                    value={shutdown}
                    onChange={(e) => setShutdown(Number(e.target.value))}
                    className="w-full"
                    aria-valuetext={fmtHour(shutdown)}
                  />
                  <div className="tabular flex justify-between text-xs text-muted" aria-hidden="true">
                    <span>18:00</span>
                    <span>20:00</span>
                    <span>22:00</span>
                    <span>24:00</span>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    Шөнө бүр <strong className="text-ink">{fmtNum(offH, 1)} цаг</strong> унтарсан байна (
                    {fmtHour(shutdown)} → {fmtHour(config.workStartHour)})
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor={ids.p} className="mb-1 block text-sm text-muted">
                      Компьютерын тоо
                    </label>
                    <input
                      id={ids.p}
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={pcCount}
                      onChange={(e) => setPcCount(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)))}
                      className="tabular w-full rounded-lg border border-line bg-surface px-2 py-2"
                    />
                  </div>
                  <div>
                    <label htmlFor={ids.n} className="mb-1 block text-sm text-muted">
                      Сард хэдэн шөнө
                    </label>
                    <input
                      id={ids.n}
                      type="number"
                      min={0}
                      max={31}
                      value={nights}
                      onChange={(e) => setNights(Math.min(31, Math.max(0, Number(e.target.value))))}
                      className="tabular w-full rounded-lg border border-line bg-surface px-2 py-2"
                    />
                  </div>
                </div>

                <p className="border-t border-line pt-4 font-mono text-xs leading-relaxed text-muted">
                  кВт·ц = {fmtNum(pcs)} × {fmtNum(config.idlePcWatts)} Вт × {fmtNum(offH, 1)} ц × {nights} ÷ 1000
                  <br />₮ = кВт·ц × {fmtNum(config.tariffMntPerKwh, 2)}
                  <br />
                  CO₂ = кВт·ц × {fmtNum(config.emissionFactorKgPerKwh, 3)}
                </p>
              </div>
            </Card>

            <div className="space-y-4 lg:col-span-3">
              <section className="rounded-xl border border-line bg-surface p-5 sm:p-6" aria-live="polite">
                <p className="text-xs font-medium tracking-wide text-good-ink uppercase">Үр дүн</p>
                <p className="mt-2 text-xl leading-snug sm:text-2xl">
                  Хэрэв компьютеруудыг <Hl>{fmtHour(shutdown)}</Hl>-аас унтраавал сард <Hl>{fmtKwh(kwh)}</Hl>,{' '}
                  <Hl>{fmtMnt(mnt)}</Hl>, <Hl>{fmtCo2(co2)}</Hl> хэмнэнэ.
                </p>
              </section>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Stat label="Эрчим хүч, сард" value={fmtKwh(kwh)} year={fmtKwh(kwh * 12)} />
                <Stat label="Мөнгө, сард" value={fmtMnt(mnt)} year={fmtMnt(mnt * 12)} />
                <Stat label="CO₂, сард" value={fmtCo2(co2)} year={fmtCo2(co2 * 12)} />
              </div>

              <Card title="Энэ нь юутай тэнцэх вэ?" subtitle="Жилийн CO₂ хэмнэлтийг модны шингээлтээр илэрхийлэв">
                <TreeInfographic trees={trees} />
                <p className="mt-3 text-xs text-muted">
                  Жилийн CO₂ хэмнэлт ({fmtCo2(co2 * 12)}) ÷ нэг модны жилд шингээх CO₂ (
                  {fmtNum(config.kgCo2PerTreePerYear, 1)} кг). Коэффициентыг Тохиргоо хэсэгт өөрчилнө; тайланд эх
                  сурвалжийг иш татна уу.
                </p>
              </Card>
            </div>
          </div>

          <Card title="Эрчим хүч хэмнэх зөвлөмж">
            <ol className="grid gap-x-10 sm:grid-cols-2">
              {TIPS.map((t, i) => (
                <li key={t} className="flex gap-4 border-t border-line py-3.5 text-sm">
                  <span className="figure w-6 shrink-0 font-medium text-muted">{String(i + 1).padStart(2, '0')}</span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      )}
    </>
  );
}

function Hl({ children }: { children: ReactNode }) {
  return <strong className="figure font-semibold text-good-ink">{children}</strong>;
}

function Stat({ label, value, year }: { label: string; value: string; year: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-line bg-surface p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="figure mt-2 text-xl font-semibold">{value}</p>
      <p className="mt-1 text-sm text-muted">
        жилд ≈ <span className="tabular">{year}</span>
      </p>
    </div>
  );
}

/** Unit chart: each glyph = `per` trees, at most 40 glyphs. */
function TreeInfographic({ trees }: { trees: number }) {
  const n = Math.round(trees);
  const per = n <= 40 ? 1 : Math.pow(10, Math.ceil(Math.log10(n / 40)));
  const glyphs = Math.ceil(n / per);
  return (
    <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
      <div>
        <p className="figure text-5xl font-semibold text-good-ink">{fmtNum(trees, trees < 10 ? 1 : 0)}</p>
        <p className="mt-1 text-sm text-muted">модны жилийн шингээлттэй тэнцэнэ</p>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex max-w-sm flex-wrap gap-1 text-good" role="img" aria-label={`${fmtNum(n)} мод`}>
          {Array.from({ length: glyphs }, (_, i) => (
            <TreeGlyph key={i} size={18} />
          ))}
        </div>
        {per > 1 && <p className="mt-2 text-xs text-muted">1 дүрс = {fmtNum(per)} мод</p>}
      </div>
    </div>
  );
}
