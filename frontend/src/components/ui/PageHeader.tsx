import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/ui/Icons';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  breadcrumbs?: BreadcrumbItem[];
  backTo?: string;
  backLabel?: string;
  badge?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({
  title,
  subtitle,
  breadcrumbs,
  backTo,
  backLabel = 'Back',
  badge,
  meta,
  actions,
}: PageHeaderProps) {
  return (
    <header className="pb-4 border-b border-slate-300/80 space-y-2">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
          {breadcrumbs.map((crumb, idx) => (
            <span key={idx} className="inline-flex items-center gap-1.5">
              {idx > 0 && <ChevronRightIcon className="w-3 h-3 text-slate-400" />}
              {crumb.to ? (
                <Link to={crumb.to} className="hover:text-brand-600 hover:underline font-medium">
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-slate-700 font-medium">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          {backTo && (
            <Link
              to={backTo}
              className="mt-0.5 inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 shrink-0 transition-colors"
            >
              <ChevronLeftIcon className="w-3.5 h-3.5" />
              {backLabel}
            </Link>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">{title}</h1>
              {badge}
            </div>
            {subtitle && (
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{subtitle}</p>
            )}
            {meta && <div className="mt-1.5 flex items-center gap-3 flex-wrap text-xs text-slate-500">{meta}</div>}
          </div>
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
        )}
      </div>
    </header>
  );
}
