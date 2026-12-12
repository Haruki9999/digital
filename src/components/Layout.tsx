import { NavLink, Outlet } from 'react-router-dom';
import { Suspense } from 'react';
import { useTheme } from '../context/ThemeContext';
import { PageSkeleton } from './Skeleton';

const NAV = [
  { to: '/', label: 'Нүүр' },
  { to: '/analysis', label: 'Шинжилгээ' },
  { to: '/savings', label: 'Хэмнэлт' },
  { to: '/sdg', label: 'Тогтвортой хөгжил' },
  { to: '/admin', label: 'Удирдлага' },
  { to: '/settings', label: 'Тохиргоо' },
];

export function Layout() {
  const { theme, toggle } = useTheme();
  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:p-2">
        Үндсэн агуулга руу шилжих
      </a>
      <header className="sticky top-0 z-10 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5">
          <span className="flex items-center gap-2 font-bold whitespace-nowrap">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-good text-white" aria-hidden="true">
              ⚡
            </span>
            <span className="hidden sm:inline">Кампусын цахилгаан</span>
          </span>
          <nav aria-label="Үндсэн цэс" className="-mx-1 flex flex-1 gap-1 overflow-x-auto">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === '/'}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm whitespace-nowrap ${
                    isActive ? 'bg-accent-soft font-semibold text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink'
                  }`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <button
            onClick={toggle}
            className="rounded-lg border border-line px-2.5 py-1.5 text-sm"
            aria-label={theme === 'dark' ? 'Цайвар горим' : 'Бараан горим'}
            title={theme === 'dark' ? 'Цайвар горим' : 'Бараан горим'}
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-7xl px-4 py-6">
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="mx-auto max-w-7xl px-4 pb-8 text-xs text-muted">
        Тогтвортой хөгжлийн хичээлийн төсөл · НҮБ-ын ТХЗ 7, 12, 13, 4.7, 9.4
      </footer>
    </div>
  );
}
