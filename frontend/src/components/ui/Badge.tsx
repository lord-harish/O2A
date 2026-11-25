import type { ReactNode } from 'react';

interface BadgeProps {
  variant?: 'success' | 'warning' | 'danger' | 'info' | 'default';
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<NonNullable<BadgeProps['variant']>, string> = {
  success: 'bg-emerald-50 text-emerald-800 border border-emerald-300',
  warning: 'bg-amber-50 text-amber-800 border border-amber-300',
  danger: 'bg-red-50 text-red-800 border border-red-300',
  info: 'bg-sky-50 text-sky-800 border border-sky-300',
  default: 'bg-slate-100 text-slate-700 border border-slate-300',
};

export function Badge({
  variant = 'default',
  children,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold tracking-wide uppercase ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
