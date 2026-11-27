import type { ReactNode } from 'react';

export interface DetailField {
  label: string;
  value: ReactNode;
  mono?: boolean;
  fullWidth?: boolean;
}

interface DetailSectionProps {
  title: string;
  subtitle?: string;
  fields: DetailField[];
  actions?: ReactNode;
  columns?: 2 | 3 | 4;
}

const COL_CLS: Record<2 | 3 | 4, string> = {
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-4',
};

export function DetailSection({
  title,
  subtitle,
  fields,
  actions,
  columns = 2,
}: DetailSectionProps) {
  return (
    <section className="bg-white rounded-md border border-slate-300/80 overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        {actions}
      </div>
      <dl className={`p-5 grid ${COL_CLS[columns]} gap-x-6 gap-y-3.5 text-sm`}>
        {fields.map((f, idx) => (
          <div key={idx} className={f.fullWidth ? 'sm:col-span-full' : ''}>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {f.label}
            </dt>
            <dd className={`mt-1 text-slate-900 font-medium ${f.mono ? 'font-mono text-xs' : ''}`}>
              {f.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
