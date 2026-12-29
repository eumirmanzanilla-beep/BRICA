import { Fragment, type ReactNode } from 'react';
import { Button } from './Button';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  className?: string;
  render: (item: T) => ReactNode;
}

export interface DataTableProps<T> {
  items: readonly T[];
  columns: readonly DataTableColumn<T>[];
  getRowKey: (item: T) => string | number;
  expandedKeys?: ReadonlySet<string | number>;
  renderExpandedRow?: (item: T) => ReactNode;
  onRowClick?: (item: T) => void;
  emptyState: ReactNode;
  loading?: boolean;
  page?: number;
  pageSize?: number;
  totalItems?: number;
  onPageChange?: (nextPage: number) => void;
  ariaLabel?: string;
}

export function DataTable<T>({
  items,
  columns,
  getRowKey,
  expandedKeys,
  renderExpandedRow,
  onRowClick,
  emptyState,
  loading = false,
  page = 0,
  pageSize = 20,
  totalItems,
  onPageChange,
  ariaLabel,
}: DataTableProps<T>) {
  const total = totalItems ?? items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const showPagination = Boolean(onPageChange) && total > 0;

  if (!loading && items.length === 0) {
    return (
      <div className="bg-surface-card border border-border-subtle rounded-lg p-8">
        {emptyState}
      </div>
    );
  }

  return (
    <div className="bg-surface-card border border-border-subtle rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table aria-label={ariaLabel} className="w-full border-collapse text-left">
          <thead className="bg-surface border-b border-border-subtle">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={`px-4 py-2.5 font-label text-label-md text-on-surface-variant whitespace-nowrap ${
                    column.align === 'right' ? 'text-right' : 'text-left'
                  } ${column.className ?? ''}`}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {items.map((item) => {
              const rowKey = getRowKey(item);
              const isExpanded = Boolean(expandedKeys?.has(rowKey) && renderExpandedRow);
              return (
                <Fragment key={rowKey}>
                  <tr
                    onClick={onRowClick ? () => onRowClick(item) : undefined}
                    className={`min-h-[42px] h-[42px] bg-surface-card hover:bg-surface-hover transition-colors duration-state-change ${
                      onRowClick ? 'cursor-pointer' : ''
                    } ${isExpanded ? 'bg-surface-selected' : ''}`}
                  >
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={`px-4 py-2 font-body text-body-md text-on-surface align-middle ${
                          column.align === 'right' ? 'text-right tabular-nums' : 'text-left'
                        } ${column.className ?? ''}`}
                      >
                        {column.render(item)}
                      </td>
                    ))}
                  </tr>
                  {isExpanded && renderExpandedRow && (
                    <tr className="bg-surface/60">
                      <td colSpan={columns.length} className="px-6 py-4 border-t border-border-subtle">
                        {renderExpandedRow(item)}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {showPagination && onPageChange && (
        <div className="px-4 py-3 border-t border-border-subtle bg-surface-card flex items-center justify-between gap-4">
          <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
            Mostrando página {page + 1} de {totalPages} ({total} registros)
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => onPageChange(Math.max(0, page - 1))}
              disabled={page <= 0 || loading}
            >
              Anterior
            </Button>
            <Button
              variant="secondary"
              onClick={() => onPageChange(page + 1)}
              disabled={page + 1 >= totalPages || loading}
            >
              Siguiente
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
