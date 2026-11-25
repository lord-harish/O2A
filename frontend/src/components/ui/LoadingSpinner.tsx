import { PlateStackLoader } from '@/components/ui/PlateStack';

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
      <div className="bg-white rounded-md border border-slate-300/80 min-h-[220px] flex items-center justify-center p-6">
        <PlateStackLoader size={108} message={message} />
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-[#F1F3F5] flex items-center justify-center p-6">
      <PlateStackLoader size={140} message={message} />
    </div>
  );
}
