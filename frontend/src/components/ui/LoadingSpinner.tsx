import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  message?: string;
  fullPage?: boolean;
}

export function LoadingSpinner({
  message = 'Loading...',
  fullPage = false,
}: LoadingSpinnerProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 text-slate-500 ${
        fullPage ? 'min-h-screen bg-slate-50' : 'py-12'
      }`}
    >
      <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
      {message && <p className="text-sm font-medium">{message}</p>}
    </div>
  );
}
