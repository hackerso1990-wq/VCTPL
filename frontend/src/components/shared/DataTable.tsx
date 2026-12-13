import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { Search, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';

export interface Column<T> {
  header: string;
  accessorKey?: keyof T;
  cell?: (item: T) => React.ReactNode;
  className?: string;
  align?: 'left' | 'center' | 'right';
}

export interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  searchPlaceholder?: string;
  searchKey?: keyof T;
  pageSize?: number;
  emptyMessage?: string;
  actions?: React.ReactNode;
  className?: string;
}

export function DataTable<T extends Record<string, any>>({
  data,
  columns,
  searchPlaceholder = 'بحث في السجلات...',
  searchKey,
  pageSize = 10,
  emptyMessage = 'لا توجد بيانات متاحة حالياً',
  actions,
  className,
}: DataTableProps<T>) {
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // Filter
  const filteredData = React.useMemo(() => {
    if (!searchTerm || !searchKey) return data;
    return data.filter((item) => {
      const val = item[searchKey];
      if (val === undefined || val === null) return false;
      return String(val).toLowerCase().includes(searchTerm.toLowerCase());
    });
  }, [data, searchTerm, searchKey]);

  // Pagination
  const totalPages = Math.ceil(filteredData.length / pageSize) || 1;
  const paginatedData = React.useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, currentPage, pageSize]);

  return (
    <div
      className={cn(
        'rounded-2xl bg-navy-900/90 border border-navy-750/80 backdrop-blur-md shadow-navy-md overflow-hidden',
        className
      )}
    >
      {/* Table Toolbar */}
      {(searchKey || actions) && (
        <div className="p-4 border-b border-navy-800/80 flex flex-col sm:flex-row items-center justify-between gap-3">
          {searchKey && (
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder={searchPlaceholder}
                className="w-full bg-navy-950/70 border border-navy-750 rounded-xl pr-10 pl-3.5 py-2 text-xs text-gray-200 placeholder:text-gray-500 focus:outline-none focus:border-gold-500/40 focus:ring-1 focus:ring-gold-500/40 transition-colors"
              />
            </div>
          )}

          {actions && <div className="flex items-center gap-2 mr-auto">{actions}</div>}
        </div>
      )}

      {/* Table Container */}
      <div className="overflow-x-auto">
        <table className="w-full text-right text-xs">
          <thead className="bg-navy-950/60 text-gray-400 font-semibold border-b border-navy-800/80 uppercase text-[11px] tracking-wider">
            <tr>
              {columns.map((col, idx) => (
                <th
                  key={idx}
                  className={cn(
                    'px-5 py-3.5',
                    col.align === 'center'
                      ? 'text-center'
                      : col.align === 'left'
                      ? 'text-left'
                      : 'text-right',
                    col.className
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-800/50">
            {paginatedData.length > 0 ? (
              paginatedData.map((row, rowIdx) => (
                <tr
                  key={rowIdx}
                  className="hover:bg-navy-850/60 transition-colors group"
                >
                  {columns.map((col, colIdx) => (
                    <td
                      key={colIdx}
                      className={cn(
                        'px-5 py-3.5 text-gray-200 whitespace-nowrap',
                        col.align === 'center'
                          ? 'text-center'
                          : col.align === 'left'
                          ? 'text-left'
                          : 'text-right',
                        col.className
                      )}
                    >
                      {col.cell
                        ? col.cell(row)
                        : col.accessorKey
                        ? String(row[col.accessorKey] ?? '')
                        : null}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-5 py-12 text-center text-gray-400"
                >
                  <Inbox className="w-8 h-8 mx-auto mb-2 text-gray-500" />
                  <p className="text-xs">{emptyMessage}</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Table Pagination */}
      {totalPages > 1 && (
        <div className="px-5 py-3.5 border-t border-navy-800/80 flex items-center justify-between text-xs text-gray-400">
          <span>
            صفحة <span className="font-mono text-gold-400 font-bold">{currentPage}</span> من{' '}
            <span className="font-mono text-white font-bold">{totalPages}</span> (
            <span className="font-mono">{filteredData.length}</span> سجل)
          </span>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1.5 rounded-lg border border-navy-750 hover:bg-navy-850 disabled:opacity-40 disabled:cursor-not-allowed text-gray-300 transition-colors"
              aria-label="السابق"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded-lg border border-navy-750 hover:bg-navy-850 disabled:opacity-40 disabled:cursor-not-allowed text-gray-300 transition-colors"
              aria-label="التالي"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
