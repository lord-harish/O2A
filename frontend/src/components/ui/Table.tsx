import { useMemo, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { SortIcon } from '@/components/ui/Icons';
import { TableSkeleton } from '@/components/ui/Skeleton';

export interface TableColumn<T> {
  key: string;
  header: string;
  render?: (item: T) => ReactNode;
  className?: string;
  sortable?: boolean;
  sortValue?: (item: T) => string | number;
}

export interface TablePagination {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (nextPage: number) => void;
}

interface TableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  loading?: boolean;
  emptyMessage?: string;
  rowKey?: (item: T, index: number) => string;
  onRowClick?: (item: T) => void;
  pagination?: TablePagination;
}

export function Table<T>({
  columns,
  data,
  loading = false,
  emptyMessage = 'No matching records found.',
  rowKey,
  onRowClick,
  pagination,
}: TableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const sortedData = useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return data;
    const getVal =
      col.sortValue ??
      ((row: T) => {
        const raw = (row as Record<string, unknown>)[col.key];
        if (typeof raw === 'number') return raw;
        return raw == null ? '' : String(raw).toLowerCase();
      });

    return [...data].sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [data, columns, sortKey, sortDir]);

  if (loading) {
    return <TableSkeleton columns={columns.length} rows={6} />;
  }

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  return (
    <div className="bg-white rounded-md border border-slate-300/80 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse tabular-nums">
          <thead>
            <tr className="bg-slate-100/90 border-b border-slate-300/80">
              {columns.map((col) => {
                const isSortable = col.sortable ?? (col.key !== 'actions');
                const isActive = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    className={`px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 whitespace-nowrap ${col.className || ''}`}
                  >
                    {isSortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors"
                      >
                        <span>{col.header}</span>
                        <SortIcon
                          className={`w-3.5 h-3.5 ${isActive ? 'text-brand-600' : 'text-slate-400'}`}
                          direction={isActive ? sortDir : null}
                        />
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm text-slate-800">
            {sortedData.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-12 text-center text-sm text-slate-500"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              sortedData.map((item, idx) => {
                const key = rowKey
                  ? rowKey(item, idx)
                  : ((item as { id?: string }).id ?? String(idx));
                return (
                  <tr
                    key={key}
                    onClick={onRowClick ? () => onRowClick(item) : undefined}
                    className={`hover:bg-slate-50 transition-colors ${
                      onRowClick ? 'cursor-pointer' : ''
                    }`}
                  >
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

      {pagination && pagination.total > pagination.pageSize && (
        <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
          <span>
            Showing {(pagination.page - 1) * pagination.pageSize + 1}-
            {Math.min(pagination.page * pagination.pageSize, pagination.total)} of {pagination.total}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => pagination.onPageChange(pagination.page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page * pagination.pageSize >= pagination.total}
              onClick={() => pagination.onPageChange(pagination.page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
