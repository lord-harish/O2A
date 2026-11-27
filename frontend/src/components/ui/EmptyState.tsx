import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { ClipboardListIcon } from '@/components/ui/Icons';

interface EmptyStateProps {
  icon?: ReactNode | unknown;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  secondaryAction,
}: EmptyStateProps) {
  const renderedIcon =
    icon && typeof icon === 'object' ? (
      (icon as ReactNode)
    ) : (
      <ClipboardListIcon className="w-5 h-5" />
    );

  return (
    <div className="bg-white rounded-md border border-slate-300/80 px-6 py-10 text-center flex flex-col items-center">
      <div className="w-10 h-10 rounded-md bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center mb-3">
        {renderedIcon}
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-xs text-slate-600 max-w-md leading-relaxed">{description}</p>
      {(action || secondaryAction) && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {secondaryAction && (
            <Button size="sm" variant="secondary" onClick={secondaryAction.onClick}>
              {secondaryAction.label}
            </Button>
          )}
          {action && (
            <Button size="sm" onClick={action.onClick}>
              {action.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
