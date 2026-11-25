import { Button } from '@/components/ui/Button';

interface ErrorAlertProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorAlert({
  title = 'Unable to load records',
  message,
  onRetry,
}: ErrorAlertProps) {
  return (
    <div
      role="alert"
      className="bg-red-50 border border-red-300 rounded-md p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
    >
      <div>
        <div className="text-sm font-semibold text-red-900">{title}</div>
        <div className="text-xs text-red-800 mt-0.5">{message}</div>
      </div>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}
