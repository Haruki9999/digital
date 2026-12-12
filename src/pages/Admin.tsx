import { Card } from '../components/Card';
import { PageHeader } from '../components/PageHeader';

// Placeholder only – the PC shutdown feature will be implemented later.
// Intentionally contains no shutdown logic.

const PLANNED = [
  { icon: '🔐', title: 'Админ нэвтрэлт', text: 'Зөвхөн эрх бүхий ажилтан нэвтэрч удирдана.' },
  {
    icon: '🕕',
    title: 'Хуваарьт унтраалт',
    text: 'Барилга, давхар, өрөө тус бүрээр компьютерыг тогтсон цагт унтраах хуваарь тохируулна.',
  },
  {
    icon: '⏳',
    title: 'Хэрэглэгчид урьдчилан анхааруулах',
    text: 'Унтраахаас 5–10 минутын өмнө дэлгэц дээр мэдэгдэл гаргаж, ажлаа хадгалах боломж олгоно.',
  },
  {
    icon: '📒',
    title: 'Бүртгэл ба хэмнэлтийн тайлан',
    text: 'Унтраалт бүрийг бүртгэж, хэмнэсэн кВт·ц, ₮, CO₂-ийг энэ самбар дээр харуулна.',
  },
];

export default function Admin() {
  return (
    <>
      <PageHeader title="Удирдлага" />
      <Card>
        <div className="py-6 text-center">
          <span className="inline-block rounded-full bg-accent-soft px-4 py-1.5 text-lg font-semibold">Удахгүй</span>
          <p className="mx-auto mt-3 max-w-xl text-muted">
            Энэ хэсэгт компьютеруудыг төвлөрсөн байдлаар, хуваарийн дагуу унтраах удирдлагын хэрэгсэл нэмэгдэнэ.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {PLANNED.map((p) => (
            <li key={p.title} className="flex gap-3 rounded-lg border border-dashed border-line p-4">
              <span className="text-2xl" aria-hidden="true">
                {p.icon}
              </span>
              <span>
                <span className="block font-medium">{p.title}</span>
                <span className="text-sm text-muted">{p.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
