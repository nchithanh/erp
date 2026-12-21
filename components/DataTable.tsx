"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  flexRender,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type PaginationState,
  type Row,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Check, ChevronsUpDown, Columns3, Download, Search, Upload } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ConfirmDialog, EmptyState } from "./ui";
import { SearchSelect } from "./SearchSelect";

export type Column<T> = {
  key: string;
  label: string;
  render?: (row: T) => React.ReactNode;
};

const PAGE_SIZES = [10, 20, 30, 40, 50] as const;

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  columnVisibilityFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
});

function csvEscape(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

export function DataTable<T extends Record<string, unknown>>({
  rows,
  columns,
  searchKeys,
  onRow,
  filters,
}: {
  rows: T[];
  columns: Column<T>[];
  searchKeys: (keyof T)[];
  onRow?: (row: T) => void;
  filters?: { key: keyof T; label: string; options: string[] }[];
}) {
  const [q, setQ] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>({});
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });
  const [importOpen, setImportOpen] = useState(false);

  const tableColumns = useMemo<ColumnDef<typeof features, T>[]>(
    () =>
      columns.map((c) => ({
        id: c.key,
        accessorFn: (row) => row[c.key],
        header: c.label,
        sortingFn: (a: Row<typeof features, T>, b: Row<typeof features, T>) =>
          String(a.original[c.key] ?? "").localeCompare(String(b.original[c.key] ?? ""), "vi"),
        filterFn: (row, _columnId, filterValue) => !filterValue || String(row.original[c.key] ?? "") === filterValue,
        cell: ({ row }) => (c.render ? c.render(row.original) : String(row.original[c.key] ?? "")),
      })),
    [columns],
  );

  const table = useTable({
    features,
    data: rows,
    columns: tableColumns,
    state: { sorting, columnVisibility, globalFilter: q, columnFilters, pagination },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnFiltersChange: setColumnFilters,
    onPaginationChange: setPagination,
    onGlobalFilterChange: (updater) =>
      setQ((prev) => String((typeof updater === "function" ? updater(prev) : updater) ?? "")),
    globalFilterFn: (row, _columnId, filterValue) => {
      const needle = String(filterValue ?? "").toLowerCase();
      if (!needle) return true;
      return searchKeys.some((k) => String(row.original[k] ?? "").toLowerCase().includes(needle));
    },
    autoResetPageIndex: false,
  });

  useEffect(() => {
    setPagination((p) => (p.pageIndex === 0 ? p : { ...p, pageIndex: 0 }));
  }, [q, columnFilters, sorting]);

  const pageRows = table.getRowModel().rows;
  const totalRows = table.getFilteredRowModel().rows.length;
  const pageCount = Math.max(1, table.getPageCount());
  const safePage = Math.min(pagination.pageIndex, pageCount - 1) + 1;
  const pageSize = pagination.pageSize;
  const start = (safePage - 1) * pageSize;

  function exportCsv() {
    const exportCols = table.getVisibleLeafColumns();
    const exportRows = table.getPrePaginatedRowModel().rows;
    const header = exportCols
      .map((c) => csvEscape(columns.find((x) => x.key === c.id)?.label ?? c.id))
      .join(",");
    const body = exportRows
      .map((r) => exportCols.map((c) => csvEscape(String(r.original[c.id] ?? ""))).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + header + "\n" + body], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "erp-daiaau-bang.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const windowStart = Math.max(1, Math.min(safePage - 2, pageCount - 4));
  const windowEnd = Math.min(pageCount, windowStart + 4);
  const pages = Array.from({ length: windowEnd - windowStart + 1 }, (_, i) => windowStart + i);

  return (
    <div className="panel vantus-card">
      <div className="toolbar table-head">
        <div className="search-inline">
          <Search size={14} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm mã, tên, PO, lô…"
            aria-label="Tìm kiếm bảng"
          />
        </div>
        {filters?.map((f) => {
          const key = String(f.key);
          const value = String(columnFilters.find((c) => c.id === key)?.value ?? "");
          return (
            <SearchSelect
              key={key}
              className="sselect-toolbar"
              value={value}
              ariaLabel={f.label}
              options={[{ value: "", label: `${f.label}: tất cả` }, ...f.options]}
              onChange={(next) =>
                setColumnFilters((prev) => {
                  const rest = prev.filter((c) => c.id !== key);
                  return next ? [...rest, { id: key, value: next }] : rest;
                })
              }
            />
          );
        })}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button type="button" className="btn">
              <Columns3 size={15} />
              Cột
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="menu-pop" align="end" sideOffset={6}>
              <DropdownMenu.Label className="menu-label">Cột hiển thị</DropdownMenu.Label>
              {columns.map((c) => {
                const col = table.getColumn(c.key);
                if (!col) return null;
                return (
                  <DropdownMenu.CheckboxItem
                    key={c.key}
                    className="menu-item"
                    checked={col.getIsVisible()}
                    onCheckedChange={() => col.toggleVisibility()}
                    onSelect={(e) => e.preventDefault()}
                  >
                    <span className="menu-check">{col.getIsVisible() ? <Check size={13} /> : null}</span>
                    {c.label}
                  </DropdownMenu.CheckboxItem>
                );
              })}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
        <button type="button" className="btn" onClick={exportCsv}>
          <Download size={15} />
          Xuất Excel
        </button>
        <button type="button" className="btn" onClick={() => setImportOpen(true)}>
          <Upload size={15} />
          Nhập Excel
        </button>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              {table.getVisibleLeafColumns().map((col) => {
                const sorted = col.getIsSorted();
                return (
                  <th
                    key={col.id}
                    aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}
                  >
                    <button type="button" className="th-sort" onClick={col.getToggleSortingHandler()}>
                      {columns.find((c) => c.key === col.id)?.label ?? col.id}
                      {sorted === "asc" ? (
                        <ArrowUp size={13} />
                      ) : sorted === "desc" ? (
                        <ArrowDown size={13} />
                      ) : (
                        <ChevronsUpDown size={13} className="th-sort-idle" />
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr key={row.id} onClick={() => onRow?.(row.original)}>
                {row.getVisibleCells().map((cell) => (
                  <td
                    key={cell.id}
                    className={
                      cell.column.id.toLowerCase().includes("id") || cell.column.id === "po" ? "tabular" : undefined
                    }
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {totalRows === 0 ? <EmptyState>Không có dòng phù hợp.</EmptyState> : null}
      </div>
      <div className="pager">
        <span className="tabular">
          {totalRows === 0
            ? "0 dòng"
            : `Hiển thị ${start + 1}–${Math.min(start + pageSize, totalRows)} / ${totalRows}`}
        </span>
        <label className="pager-size">
          Số dòng
          <SearchSelect
            className="sselect-pager"
            value={String(pageSize)}
            ariaLabel="Số dòng mỗi trang"
            options={PAGE_SIZES.map((n) => String(n))}
            onChange={(next) => setPagination({ pageIndex: 0, pageSize: Number(next) })}
          />
        </label>
        <div className="pager-nav">
          <button
            type="button"
            className="page-btn"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
          >
            Previous
          </button>
          {pages.map((n) => (
            <button
              key={n}
              type="button"
              className={`page-btn${n === safePage ? " on" : ""}`}
              onClick={() => table.setPageIndex(n - 1)}
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            className="page-btn"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
          >
            Next
          </button>
        </div>
      </div>
      {importOpen ? (
        <ConfirmDialog
          title="Nhập Excel"
          body="Demo chưa nhận file mẫu từ nhà máy. Thao tác này không ghi đè dữ liệu minh họa hiện có."
          confirmLabel="Đã hiểu"
          onCancel={() => setImportOpen(false)}
          onConfirm={() => setImportOpen(false)}
        />
      ) : null}
    </div>
  );
}
