import { TableSkeleton } from '@/components/ui/Skeleton';

interface LoadingSpinnerProps {
  message?: string;
  fullPage?: boolean;
}

export function LoadingSpinner({
  message = 'Loading...',
  fullPage = false,
}: LoadingSpinnerProps) {
  if (!fullPage) {
    return (
      <div className="space-y-2">
        {message && <p className="text-xs font-medium text-slate-500">{message}</p>}
        <TableSkeleton columns={5} rows={5} />
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-[#F1F3F5] flex flex-col items-center justify-center gap-3 text-slate-600">
      <span
        className="inline-block w-6 h-6 border-2 border-brand-600 border-t-transparent rounded-full animate-spin"
        aria-hidden="true"
      />
      {message && <p className="text-xs font-medium uppercase tracking-wider">{message}</p>}
    </div>
  );
}
