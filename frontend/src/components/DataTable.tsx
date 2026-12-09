// Table with search, sort (asc, desc, clear), row menu and row virtualisation (R-TBL-1..6, C12).
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type FilterFn,
  type Row,
  type RowData,
  type SortingFn,
  type SortingState,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { memo, useMemo, useRef, useState, type ReactNode } from "react";
import { RowMenu } from "./RowMenu";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Right-aligned number column. */
    numeric?: boolean;
    /** Text used by the search box; columns without it are searched by their value if it's text. */
    searchText?: (row: TData) => string | null | undefined;
    /** Leave this column out of the search. */
    noSearch?: boolean;
  }
}

const ROW_HEIGHT = 48;
/** Above this many rows only the rows in view are drawn. The sample data's tables (40 rows at most) stay whole. */
const VIRTUAL_FROM = 50;

/** Lower-cased text of every searchable column of a row, joined, built once per data load. */
function searchTextOf<T>(row: T, columns: ColumnDef<T, any>[]): string {
  const parts: string[] = [];
  for (const col of columns) {
    const meta = col.meta;
    if (meta?.noSearch) continue;
    let v: unknown;
    if (meta?.searchText) v = meta.searchText(row);
    else if ("accessorFn" in col && col.accessorFn) v = col.accessorFn(row, 0);
    else if ("accessorKey" in col && col.accessorKey) v = (row as Record<string, unknown>)[col.accessorKey as string];
    if (typeof v === "string") parts.push(v.toLowerCase());
  }
  return parts.join("\u0001");
}

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

/** Text sorts case-insensitively, numbers by value; empty values sort first. */
const smartSort: SortingFn<unknown> = (a, b, columnId) => {
  const x = a.getValue(columnId);
  const y = b.getValue(columnId);
  if (x === y) return 0;
  if (x === null || x === undefined || x === "") return -1;
  if (y === null || y === undefined || y === "") return 1;
  if (typeof x === "number" && typeof y === "number") return x - y;
  if (typeof x === "boolean" && typeof y === "boolean") return Number(x) - Number(y);
  return collator.compare(String(x), String(y));
};

export interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T, any>[];
  getRowId: (row: T) => string;
  rowLabel: (row: T) => string;
  noun: [string, string]; // ["contact", "contacts"]
  onRowClick?: (row: T) => void;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  filters?: ReactNode;
  actions?: ReactNode;
  searchLabel?: string;
  maxHeight?: string;
  initialSorting?: SortingState;
}

export function DataTable<T>({
  data,
  columns,
  getRowId,
  rowLabel,
  noun,
  onRowClick,
  onEdit,
  onDelete,
  filters,
  actions,
  searchLabel,
  maxHeight,
  initialSorting = [],
}: DataTableProps<T>) {
  const [globalFilter, setGlobalFilter] = useState("");
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  // R-TBL-1: matches any visible text column, case-insensitive. Indexed once so typing stays fast (R-GEN-6).
  const index = useMemo(() => new Map(data.map((r) => [r, searchTextOf(r, columns)])), [data, columns]);
  const matchAnyText = useMemo<FilterFn<T>>(
    () => (row, _id, query: string) => {
      const q = query.trim().toLowerCase();
      return !q || (index.get(row.original) ?? "").includes(q);
    },
    [index],
  );
  const table = useReactTable({
    data,
    columns,
    getRowId,
    state: { globalFilter, sorting },
    onGlobalFilterChange: setGlobalFilter,
    onSortingChange: setSorting,
    globalFilterFn: matchAnyText,
    getColumnCanGlobalFilter: () => true,
    sortDescFirst: false,
    defaultColumn: { sortingFn: smartSort as SortingFn<T> },
    enableSortingRemoval: true,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  const rows = table.getRowModel().rows;
  const scrollRef = useRef<HTMLDivElement>(null);
  const virtual = rows.length > VIRTUAL_FROM;
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 6,
    enabled: virtual,
  });
  const items = virtual ? virtualizer.getVirtualItems() : [];
  const visible = virtual ? items.map((i) => rows[i.index]) : rows;
  const padTop = virtual && items.length ? items[0].start : 0;
  const padBottom = virtual && items.length ? virtualizer.getTotalSize() - items[items.length - 1].end : 0;
  const colCount = columns.length + (onEdit || onDelete ? 1 : 0);
  const hasMenu = Boolean(onEdit || onDelete);

  return (
    <div className="panel">
      <div className="toolbar">
        <label className="search">
          <Search size={16} aria-hidden />
          <span className="sr-only">{searchLabel ?? `Search ${noun[1]}`}</span>
          <input
            className="input"
            type="search"
            placeholder={searchLabel ?? `Search ${noun[1]}`}
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
          />
        </label>
        {filters}
        <span className="spacer" />
        <span className="muted num" aria-live="polite">
          {rows.length.toLocaleString("en-US")} {rows.length === 1 ? noun[0] : noun[1]}
        </span>
        {actions}
      </div>
      <div className="table-scroll" ref={scrollRef} style={maxHeight ? { maxHeight } : undefined}>
        <table className="table">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => {
                  const sorted = h.column.getIsSorted();
                  return (
                    <th
                      key={h.id}
                      className={h.column.columnDef.meta?.numeric ? "num" : undefined}
                      aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}
                    >
                      {h.column.getCanSort() ? (
                        <button onClick={h.column.getToggleSortingHandler()}>
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {sorted === "asc" && <ArrowUp size={13} aria-label="sorted ascending" />}
                          {sorted === "desc" && <ArrowDown size={13} aria-label="sorted descending" />}
                        </button>
                      ) : (
                        flexRender(h.column.columnDef.header, h.getContext())
                      )}
                    </th>
                  );
                })}
                {hasMenu && (
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            ))}
          </thead>
          <tbody>
            {padTop > 0 && (
              <tr aria-hidden style={{ height: padTop }}>
                <td colSpan={colCount} style={{ padding: 0, border: 0 }} />
              </tr>
            )}
            {visible.map((row) => (
              <TableRow
                key={row.id}
                row={row}
                onRowClick={onRowClick}
                onEdit={hasMenu ? onEdit : undefined}
                onDelete={hasMenu ? onDelete : undefined}
                rowLabel={rowLabel}
              />
            ))}
            {padBottom > 0 && (
              <tr aria-hidden style={{ height: padBottom }}>
                <td colSpan={colCount} style={{ padding: 0, border: 0 }} />
              </tr>
            )}
          </tbody>
        </table>
        {rows.length === 0 && (
          <div className="empty">
            {globalFilter ? (
              <>
                <span>No matches for “{globalFilter}”</span>
                <button className="btn btn-secondary btn-sm" onClick={() => setGlobalFilter("")}>
                  Clear search
                </button>
              </>
            ) : (
              <span>No {noun[1]} yet</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface TableRowProps<T> {
  row: Row<T>;
  onRowClick?: (row: T) => void;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  rowLabel: (row: T) => string;
}

/** One row. Memoised: a row that stays on screen while the search or sort changes is not drawn again (R-GEN-6). */
const TableRow = memo(function TableRow<T>({ row, onRowClick, onEdit, onDelete, rowLabel }: TableRowProps<T>) {
  return (
    <tr onClick={onRowClick ? () => onRowClick(row.original) : undefined}>
      {row.getVisibleCells().map((cell) => (
        <td key={cell.id} className={cell.column.columnDef.meta?.numeric ? "num" : undefined}>
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </td>
      ))}
      {(onEdit || onDelete) && (
        <td className="actions" onClick={(e) => e.stopPropagation()}>
          <RowMenu
            label={rowLabel(row.original)}
            onEdit={() => onEdit?.(row.original)}
            onDelete={() => onDelete?.(row.original)}
          />
        </td>
      )}
    </tr>
  );
}) as <T>(props: TableRowProps<T>) => ReactNode;
