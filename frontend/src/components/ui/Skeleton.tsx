export function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="bg-white rounded-md border border-slate-300/80 p-5 animate-pulse space-y-3">
      <div className="h-3.5 w-1/3 bg-slate-200 rounded" />
      <div className="h-7 w-1/2 bg-slate-200 rounded" />
      {rows > 2 && <div className="h-3 w-2/3 bg-slate-100 rounded" />}
    </div>
  );
}

export function TableSkeleton({ columns = 6, rows = 6 }: { columns?: number; rows?: number }) {
  return (
    <div className="bg-white rounded-md border border-slate-300/80 overflow-hidden animate-pulse">
      <div className="bg-slate-100 border-b border-slate-200 px-4 py-3 flex gap-4">
        {Array.from({ length: columns }).map((_, idx) => (
          <div key={idx} className="h-3 bg-slate-300/80 rounded flex-1" />
        ))}
      </div>
      <div className="divide-y divide-slate-200">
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
    <div className="space-y-5 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-56 bg-slate-200 rounded" />
          <div className="h-3.5 w-80 bg-slate-200/70 rounded" />
        </div>
        <div className="h-7 w-32 bg-slate-200 rounded" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <TableSkeleton columns={4} rows={4} />
        <TableSkeleton columns={4} rows={4} />
      </div>
    </div>
  );
}

export function FormSkeleton({ fields = 6 }: { fields?: number }) {
  return (
    <div className="bg-white rounded-md border border-slate-300/80 p-5 max-w-3xl space-y-5 animate-pulse">
      <div className="h-5 w-48 bg-slate-200 rounded" />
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
  );
}

export function DetailSkeleton() {
  return (
    <div className="space-y-5 max-w-5xl animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-7 w-64 bg-slate-200 rounded" />
        <div className="flex gap-2">
          <div className="h-9 w-28 bg-slate-200 rounded" />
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
    <div className="space-y-4 animate-pulse">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <CardSkeleton key={i} rows={2} />
        ))}
      </div>
      <TableSkeleton columns={7} rows={6} />
    </div>
  );
}
