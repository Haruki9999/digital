import { useEffect, type ReactNode } from 'react';

const APP_NAME = 'Кампусын цахилгаан';

export function PageHeader({ title, intro, children }: { title: string; intro?: string; children?: ReactNode }) {
  // Browser tab title follows the page: "Хэрэглээний тойм · Кампусын цахилгаан"
  useEffect(() => {
    document.title = `${title} · ${APP_NAME}`;
  }, [title]);

  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
        {intro && <p className="mt-1.5 max-w-xl text-sm text-muted">{intro}</p>}
      </div>
      {children}
    </div>
  );
}
