import { PlateStackLoader } from '@/components/ui/PlateStack';

export function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="bg-white rounded-md border border-slate-300/80 p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div className="h-3.5 w-28 bg-slate-200 rounded animate-pulse" />
        <div className="h-5 w-5 bg-slate-100 rounded animate-pulse" />
      </div>
      <div className="h-7 w-36 bg-slate-200 rounded animate-pulse" />
      {rows > 2 && <div className="h-3 w-44 bg-slate-100 rounded animate-pulse" />}
    </div>
  );
}

export function TableSkeleton({ columns = 6, rows = 6 }: { columns?: number; rows?: number }) {
  return (
    <div className="bg-white rounded-md border border-slate-300/80 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <PlateStackLoader size={36} />
          <span className="text-xs font-medium text-slate-600">Loading records...</span>
        </div>
        <div className="h-3 w-24 bg-slate-200 rounded animate-pulse" />
      </div>
      <div className="bg-slate-100/80 border-b border-slate-200 px-4 py-2.5 flex gap-4 animate-pulse">
        {Array.from({ length: columns }).map((_, idx) => (
          <div key={idx} className="h-3 bg-slate-300/70 rounded flex-1" />
        ))}
      </div>
      <div className="divide-y divide-slate-200 animate-pulse">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="px-4 py-3.5 flex gap-4">
            {Array.from({ length: columns }).map((__, c) => (
              <div key={c} className="h-3.5 bg-slate-200/80 rounded flex-1" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-md border border-slate-300/80 px-5 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <PlateStackLoader size={56} />
          <div className="space-y-2 animate-pulse">
            <div className="h-5 w-48 bg-slate-200 rounded" />
            <div className="h-3 w-64 bg-slate-100 rounded" />
          </div>
        </div>
        <div className="hidden sm:flex gap-2 animate-pulse">
          <div className="h-8 w-24 bg-slate-200 rounded" />
          <div className="h-8 w-28 bg-slate-200 rounded" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <CardSkeleton key={i} />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 animate-pulse">
        <div className="lg:col-span-2 bg-white rounded-md border border-slate-300/80 p-5 h-64 space-y-4">
          <div className="h-4 w-40 bg-slate-200 rounded" />
          <div className="h-44 w-full bg-slate-100 rounded" />
        </div>
        <div className="bg-white rounded-md border border-slate-300/80 p-5 h-64 space-y-3">
          <div className="h-4 w-32 bg-slate-200 rounded" />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-9 w-full bg-slate-100 rounded" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function FormSkeleton({ fields = 6 }: { fields?: number }) {
  return (
    <div className="bg-white rounded-md border border-slate-300/80 max-w-3xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
        <PlateStackLoader size={42} />
        <div className="space-y-1.5 animate-pulse">
          <div className="h-4 w-44 bg-slate-200 rounded" />
          <div className="h-3 w-56 bg-slate-100 rounded" />
        </div>
      </div>
      <div className="p-5 space-y-5 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {Array.from({ length: fields }).map((_, idx) => (
            <div key={idx} className="space-y-2">
              <div className="h-3 w-24 bg-slate-200 rounded" />
              <div className="h-9 w-full bg-slate-100 border border-slate-200 rounded" />
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
          <div className="h-9 w-24 bg-slate-200 rounded" />
          <div className="h-9 w-32 bg-slate-300 rounded" />
        </div>
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="space-y-5 max-w-5xl">
      <div className="bg-white rounded-md border border-slate-300/80 p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <PlateStackLoader size={48} />
          <div className="space-y-2 animate-pulse">
            <div className="h-5 w-52 bg-slate-200 rounded" />
            <div className="h-3 w-64 bg-slate-100 rounded" />
          </div>
        </div>
        <div className="hidden sm:flex gap-2 animate-pulse">
          <div className="h-9 w-24 bg-slate-200 rounded" />
          <div className="h-9 w-28 bg-slate-300 rounded" />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <CardSkeleton rows={4} />
        <CardSkeleton rows={4} />
      </div>
      <TableSkeleton columns={6} rows={4} />
    </div>
  );
}

export function ReportSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <CardSkeleton key={i} rows={2} />
        ))}
      </div>
      <TableSkeleton columns={7} rows={6} />
    </div>
  );
}
