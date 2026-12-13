import { Card } from '../components/Card';
import { Icon, type IconName } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';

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

export default function Admin() {
  return (
    <>
      <PageHeader
        title="Удирдлага"
        intro="Компьютеруудыг төвлөрсөн байдлаар, хуваарийн дагуу унтраах удирдлагын хэрэгсэл."
      />
      <Card
        title="Төлөвлөгдсөн боломжууд"
        actions={
          <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-ink">Удахгүй</span>
        }
      >
        <ol className="relative">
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
                <p className="mt-1 max-w-lg text-sm text-muted">{p.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}
