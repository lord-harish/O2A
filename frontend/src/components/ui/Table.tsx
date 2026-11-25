import type { ReactNode } from 'react';
import { TableSkeleton } from '@/components/ui/Skeleton';

export interface TableColumn<T> {
  key: string;
  header: string;
  render?: (item: T) => ReactNode;
  className?: string;
}

interface TableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  loading?: boolean;
  emptyMessage?: string;
  rowKey?: (item: T, index: number) => string;
}

export function Table<T>({
  columns,
  data,
  loading = false,
  emptyMessage = 'No matching records found.',
  rowKey,
}: TableProps<T>) {
  if (loading) {
    return <TableSkeleton columns={columns.length} rows={6} />;
  }

  return (
    <div className="bg-white rounded-md border border-slate-300/80 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse tabular-nums">
          <thead>
            <tr className="bg-slate-100/90 border-b border-slate-300/80">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600 ${col.className || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm text-slate-800">
            {data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-10 text-center text-sm text-slate-500"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((item, idx) => {
                const key = rowKey
                  ? rowKey(item, idx)
                  : ((item as { id?: string }).id ?? String(idx));
                return (
                  <tr key={key} className="hover:bg-slate-50 transition-colors">
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 py-2.5 whitespace-nowrap ${col.className || ''}`}
                      >
                        {col.render
                          ? col.render(item)
                          : String((item as Record<string, unknown>)[col.key] ?? '-')}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
