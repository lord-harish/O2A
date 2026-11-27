import type { ReactNode } from 'react';
import { FilterIcon } from '@/components/ui/Icons';

interface FilterBarProps {
  children: ReactNode;
  actions?: ReactNode;
  label?: string;
}

export function FilterBar({ children, actions, label }: FilterBarProps) {
  return (
    <div className="bg-white rounded-md border border-slate-300/80 p-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
        {label && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 pr-1">
            <FilterIcon className="w-3.5 h-3.5" />
            {label}
          </span>
        )}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
