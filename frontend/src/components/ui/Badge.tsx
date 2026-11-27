import type { ReactNode } from 'react';

interface BadgeProps {
  variant?: 'success' | 'warning' | 'danger' | 'info' | 'default';
  children: ReactNode;
  className?: string;
  dot?: boolean;
}

const VARIANT_CLASSES: Record<NonNullable<BadgeProps['variant']>, string> = {
  success: 'bg-emerald-50 text-emerald-800 border border-emerald-300',
  warning: 'bg-amber-50 text-amber-800 border border-amber-300',
  danger: 'bg-red-50 text-red-800 border border-red-300',
  info: 'bg-sky-50 text-sky-800 border border-sky-300',
  default: 'bg-slate-100 text-slate-700 border border-slate-300',
};

const DOT_CLASSES: Record<NonNullable<BadgeProps['variant']>, string> = {
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-red-500',
  info: 'bg-sky-500',
  default: 'bg-slate-400',
};

export function Badge({
  variant = 'default',
  children,
  className = '',
  dot = false,
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-wide uppercase whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${DOT_CLASSES[variant]}`} aria-hidden="true" />}
      {children}
    </span>
  );
}
