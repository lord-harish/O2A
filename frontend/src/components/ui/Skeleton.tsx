import { PlateStackLoader } from '@/components/ui/PlateStack';

export function CardSkeleton(_props: { rows?: number }) {
  return (
    <div className="bg-white rounded-md border border-slate-300/80 min-h-[160px] flex items-center justify-center p-5">
      <PlateStackLoader size={88} message="Loading..." />
    </div>
  );
}

export function TableSkeleton(_props: { columns?: number; rows?: number }) {
  return (
    <div className="bg-white rounded-md border border-slate-300/80 min-h-[260px] flex items-center justify-center p-6">
      <PlateStackLoader size={116} message="Loading records..." />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="bg-white rounded-md border border-slate-300/80 min-h-[340px] flex items-center justify-center p-8">
      <PlateStackLoader size={136} message="Loading workspace..." />
    </div>
  );
}

export function FormSkeleton(_props: { fields?: number }) {
  return (
    <div className="bg-white rounded-md border border-slate-300/80 max-w-3xl min-h-[280px] flex items-center justify-center p-8">
      <PlateStackLoader size={116} message="Loading form..." />
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="bg-white rounded-md border border-slate-300/80 max-w-5xl min-h-[320px] flex items-center justify-center p-8">
      <PlateStackLoader size={128} message="Loading details..." />
    </div>
  );
}

export function ReportSkeleton() {
  return (
    <div className="bg-white rounded-md border border-slate-300/80 min-h-[300px] flex items-center justify-center p-8">
      <PlateStackLoader size={124} message="Generating report..." />
    </div>
  );
}
