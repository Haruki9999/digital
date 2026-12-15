import { NavLink, Outlet } from 'react-router-dom';
import { Suspense } from 'react';
import { hasSensorApi, isMock } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { Icon, type IconName } from './Icon';
import { PageSkeleton } from './Skeleton';

const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Тойм', icon: 'overview' },
  { to: '/twin', label: 'Хяналт ба удирдлага', icon: 'building' },
  { to: '/analysis', label: 'Шинжилгээ', icon: 'analysis' },
  { to: '/savings', label: 'Хэмнэлтийн тооцоо', icon: 'savings' },
  { to: '/settings', label: 'Тохиргоо', icon: 'sliders' },
];

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <img src="/logo.svg" alt="" width={36} height={36} className="h-9 w-9 shrink-0 drop-shadow-[0_6px_10px_rgba(3,169,219,0.25)]" />
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold tracking-tight">
          Smart <span className="brand-text">Energy</span>
        </span>
        <span className="block text-xs text-muted">7, 8-р байр</span>
      </span>
    </div>
  );
}

/** Icon-only theme toggle. The label stays available to screen readers and as a tooltip. */
function ThemeButton() {
  const { theme, toggle } = useTheme();
  const label = theme === 'dark' ? 'Цайвар горим' : 'Бараан горим';
  return (
    <button
      onClick={toggle}
      className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink"
      aria-label={label}
      title={label}
    >
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  );
}

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm whitespace-nowrap transition-colors ${
    isActive ? 'bg-accent-soft font-medium text-ink shadow-[inset_3px_0_0_var(--accent)] [&>svg]:text-accent' : 'text-muted hover:bg-surface-2 hover:text-ink'
  }`;

export function Layout() {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[232px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-surface focus:p-2">
        Үндсэн агуулга руу шилжих
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-surface/80 px-3 py-5 backdrop-blur lg:flex">
        <div className="px-1.5">
          <Brand />
        </div>
        <nav aria-label="Үндсэн цэс" className="mt-8 flex flex-col gap-0.5">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={linkClass}>
              <Icon name={n.icon} />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex items-center justify-between border-t border-line pt-3">
          <div className="space-y-1 px-2.5 text-xs text-muted">
            <p className="flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${hasSensorApi ? 'bg-good' : 'bg-warn'}`} aria-hidden="true" />
              Мэдрэгч: {hasSensorApi ? 'бодит' : 'тохируулаагүй'}
            </p>
            <p className="flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${isMock ? 'bg-warn' : 'bg-good'}`} aria-hidden="true" />
              кВт·ц: {isMock ? 'симуляц' : 'бодит'}
            </p>
          </div>
          <ThemeButton />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-10 border-b border-line bg-surface/85 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between px-4 pt-3">
          <Brand />
          <ThemeButton />
        </div>
        <nav aria-label="Үндсэн цэс" className="flex gap-1 overflow-x-auto px-3 py-2">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={linkClass}>
              {n.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <div className="min-w-0">
        <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
        <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-muted sm:px-8">
          Тогтвортой хөгжлийн хичээлийн төсөл · НҮБ-ын ТХЗ 7, 12, 13, 4.7, 9.4
        </footer>
      </div>
    </div>
  );
}
