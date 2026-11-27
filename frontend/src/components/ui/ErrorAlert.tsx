import { Button } from '@/components/ui/Button';
import { AlertTriangleIcon } from '@/components/ui/Icons';

interface ErrorAlertProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export function ErrorAlert({
  title = 'Unable to load records',
  message,
  onRetry,
  retryLabel = 'Try Again',
  action,
}: ErrorAlertProps) {
  return (
    <div
      role="alert"
      className="bg-red-50 border border-red-300 rounded-md p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
    >
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded bg-red-100 border border-red-200 text-red-700 flex items-center justify-center shrink-0 mt-0.5">
          <AlertTriangleIcon className="w-4 h-4" />
        </div>
        <div>
          <div className="text-sm font-semibold text-red-900">{title}</div>
          <div className="text-xs text-red-800 mt-0.5 leading-relaxed">{message}</div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {action && (
          <Button size="sm" variant="secondary" onClick={action.onClick}>
            {action.label}
          </Button>
        )}
        {onRetry && (
          <Button size="sm" variant="secondary" onClick={onRetry}>
            {retryLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
