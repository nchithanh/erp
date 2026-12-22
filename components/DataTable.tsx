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
import { ArrowDown, ArrowUp, Check, ChevronsUpDown, Columns3, Download, LayoutList, Search, Table2, Upload } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SearchSelectOption } from "./SearchSelect";
import { SearchSelect } from "./SearchSelect";
import { ConfirmDialog, EmptyState } from "./ui";

export type Column<T> = {
  key: string;
  label: string;
  render?: (row: T) => React.ReactNode;
  /** Plain value for CSV export when the display cell differs from raw data (relation labels, codes…). */
  exportValue?: (row: T) => string | number | null | undefined;
  align?: "left" | "center" | "right";
  defaultHidden?: boolean;
  /** Card/compact-table importance; inferred from column order when omitted. */
  priority?: "primary" | "secondary" | "detail";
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
  // Chặn CSV formula injection khi mở bằng Excel.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function DataTable<T extends Record<string, unknown>>({
  rows,
  columns,
  searchKeys,
  onRow,
  filters,
  searchText,
  storageKey,
  exportName = "erp-daiaau-bang",
  searchPlaceholder = "Tìm mã, tên, PO, lô…",
  emptyText,
  presetFilter,
}: {
  rows: T[];
  columns: Column<T>[];
  searchKeys: (keyof T)[];
  onRow?: (row: T) => void;
  filters?: { key: keyof T; label: string; options: (string | SearchSelectOption)[] }[];
  searchText?: (row: T) => string;
  storageKey?: string;
  exportName?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  presetFilter?: { key: string; value: string } | null;
}) {
  const filterKeys = useMemo(() => {
    const keys = (filters ?? []).map((f) => String(f.key));
    if (presetFilter?.value) keys.push(String(presetFilter.key));
    return [...new Set(keys)];
  }, [filters, presetFilter]);
  const columnKeySet = useMemo(() => new Set(columns.map((c) => c.key)), [columns]);
  const missingFilterKeys = useMemo(
    () => filterKeys.filter((key) => !columnKeySet.has(key)),
    [filterKeys, columnKeySet],
  );
  const missingFilterSignature = missingFilterKeys.join("|");
  const [q, setQ] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>(() => ({
    ...Object.fromEntries(columns.filter((c) => c.defaultHidden).map((c) => [c.key, false])),
    ...Object.fromEntries(missingFilterKeys.map((k) => [k, false])),
  }));

  useEffect(() => {
    if (!missingFilterKeys.length) return;
    setColumnVisibility((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const key of missingFilterKeys) {
        if (next[key] !== false) {
          next[key] = false;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missingFilterSignature]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });
  const [importOpen, setImportOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const hydratedRef = useRef(false);
  const [narrow, setNarrow] = useState(false);
  const [compact, setCompact] = useState(false);
  const [viewPref, setViewPref] = useState<"auto" | "table" | "card">("auto");

  useEffect(() => {
    const narrowMq = window.matchMedia("(max-width: 700px)");
    const compactMq = window.matchMedia("(max-width: 1024px)");
    const sync = () => {
      setNarrow(narrowMq.matches);
      setCompact(compactMq.matches);
    };
    sync();
    narrowMq.addEventListener("change", sync);
    compactMq.addEventListener("change", sync);
    try {
      const saved = sessionStorage.getItem("erp-daiaau:table-view");
      if (saved === "table" || saved === "card") setViewPref(saved);
    } catch {
      /* bỏ qua */
    }
    return () => {
      narrowMq.removeEventListener("change", sync);
      compactMq.removeEventListener("change", sync);
    };
  }, []);

  const effectiveView: "table" | "card" = !compact
    ? "table"
    : viewPref === "card"
      ? "card"
      : viewPref === "table"
        ? "table"
        : narrow
          ? "card"
          : "table";

  function toggleView() {
    const next = effectiveView === "card" ? "table" : "card";
    setViewPref(next);
    try {
      sessionStorage.setItem("erp-daiaau:table-view", next);
    } catch {
      /* bỏ qua */
    }
  }

  const keySignature = columns.map((c) => c.key).join("|");
  const keyListRef = useRef<Set<string>>(new Set());
  keyListRef.current = new Set([...columns.map((c) => c.key), ...missingFilterKeys]);
  const persistKey = `erp-daiaau:table:${storageKey ?? keySignature}`;

  useEffect(() => {
    hydratedRef.current = false;
    try {
      const raw = sessionStorage.getItem(persistKey);
      const saved = raw
        ? (JSON.parse(raw) as {
            visibility?: ColumnVisibilityState;
            pageSize?: number;
            filters?: ColumnFiltersState;
            q?: string;
            sorting?: SortingState;
          })
        : null;
      if (saved) {
        if (saved.visibility && typeof saved.visibility === "object") {
          const valid = Object.fromEntries(
            Object.entries(saved.visibility).filter(([k, v]) => keyListRef.current.has(k) && typeof v === "boolean"),
          );
          setColumnVisibility((prev) => ({ ...prev, ...valid }));
        }
        if (typeof saved.pageSize === "number" && (PAGE_SIZES as readonly number[]).includes(saved.pageSize)) {
          setPagination((prev) => ({ ...prev, pageIndex: 0, pageSize: saved.pageSize as number }));
        }
        if (Array.isArray(saved.filters)) {
          setColumnFilters(saved.filters.filter((f) => keyListRef.current.has(String(f.id))));
        }
        if (typeof saved.q === "string") setQ(saved.q);
        if (Array.isArray(saved.sorting)) {
          setSorting(
            saved.sorting.filter(
              (s) => s && typeof s.id === "string" && keyListRef.current.has(s.id) && typeof s.desc === "boolean",
            ),
          );
        }
      }
    } catch {
      /* sessionStorage không dùng được thì bỏ qua, bảng vẫn hoạt động */
    }
    hydratedRef.current = true;
    setHydrated(true);
  }, [persistKey]);

  useEffect(() => {
    if (!hydrated || !hydratedRef.current) return;
    try {
      sessionStorage.setItem(
        persistKey,
        JSON.stringify({
          visibility: columnVisibility,
          pageSize: pagination.pageSize,
          filters: columnFilters,
          q,
          sorting,
        }),
      );
    } catch {
      /* bỏ qua */
    }
  }, [hydrated, persistKey, columnVisibility, pagination.pageSize, columnFilters, q, sorting]);

  const columnMap = useMemo(() => new Map(columns.map((c) => [c.key, c])), [columns]);

  function priorityOf(c: Column<T>, index: number): "primary" | "secondary" | "detail" {
    if (c.priority) return c.priority;
    if (index === 0 || c.key === "status" || c.key === "statusTone") return "primary";
    if (index <= 2) return "secondary";
    return "detail";
  }

  function renderCell(c: Column<T>, row: T) {
    return c.render ? c.render(row) : String(row[c.key] ?? "");
  }

  const tableColumns = useMemo<ColumnDef<typeof features, T>[]>(() => {
    const real = columns.map((c) => ({
      id: c.key,
      accessorFn: (row: T) => row[c.key],
      header: c.label,
      sortingFn: (a: Row<typeof features, T>, b: Row<typeof features, T>) => {
        const av = a.original[c.key];
        const bv = b.original[c.key];
        if (typeof av === "number" && typeof bv === "number") return av - bv;
        return String(av ?? "").localeCompare(String(bv ?? ""), "vi", { numeric: true });
      },
      filterFn: (row: Row<typeof features, T>, _columnId: string, filterValue: unknown) =>
        !filterValue || String(row.original[c.key] ?? "") === filterValue,
      cell: ({ row }: { row: Row<typeof features, T> }) =>
        c.render ? c.render(row.original) : String(row.original[c.key] ?? ""),
    }));
    const derived = missingFilterKeys.map((key) => ({
      id: key,
      accessorFn: (row: T) => row[key],
      header: "",
      filterFn: (row: Row<typeof features, T>, _columnId: string, filterValue: unknown) =>
        !filterValue || String(row.original[key] ?? "") === filterValue,
      cell: () => null,
    }));
    return [...real, ...derived] as unknown as ColumnDef<typeof features, T>[];
  }, [columns, missingFilterKeys]);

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
      const needle = String(filterValue ?? "").trim().toLowerCase();
      if (!needle) return true;
      if (searchKeys.some((k) => String(row.original[k] ?? "").toLowerCase().includes(needle))) return true;
      if (searchText && searchText(row.original).toLowerCase().includes(needle)) return true;
      return false;
    },
    autoResetPageIndex: false,
  });

  useEffect(() => {
    setPagination((p) => (p.pageIndex === 0 ? p : { ...p, pageIndex: 0 }));
  }, [q, columnFilters, sorting]);

  useEffect(() => {
    if (!presetFilter) return;
    setColumnFilters(presetFilter.value ? [{ id: presetFilter.key, value: presetFilter.value }] : []);
  }, [presetFilter]);

  const pageRows = table.getRowModel().rows;
  const totalRows = table.getFilteredRowModel().rows.length;
  const pageCount = Math.max(1, table.getPageCount());
  const safePage = Math.min(pagination.pageIndex, pageCount - 1) + 1;
  const pageSize = pagination.pageSize;
  const start = (safePage - 1) * pageSize;

  const numericKeys = useMemo(() => {
    const set = new Set<string>();
    for (const c of columns) {
      if (c.align === "right") {
        set.add(c.key);
        continue;
      }
      if (c.align === "left" || c.align === "center") continue;
      for (const r of rows) {
        const value = r[c.key];
        if (typeof value === "number" && Number.isFinite(value)) {
          set.add(c.key);
          break;
        }
      }
    }
    return set;
  }, [columns, rows]);

  function cellClassName(key: string) {
    const def = columnMap.get(key);
    const classes: string[] = [];
    const numeric = numericKeys.has(key);
    if (def?.align === "center") classes.push("cell-center");
    else if (def?.align === "right" || numeric) classes.push("num");
    if (numeric || key.toLowerCase().includes("id") || key === "po") classes.push("tabular");
    return classes.join(" ") || undefined;
  }

  function exportCsv() {
    const exportCols = table.getVisibleLeafColumns();
    const exportRows = table.getPrePaginatedRowModel().rows;
    const header = exportCols
      .map((c) => csvEscape(columns.find((x) => x.key === c.id)?.label ?? c.id))
      .join(",");
    const body = exportRows
      .map((r) => {
        const row = r.original;
        return exportCols
          .map((c) => {
            const def = columns.find((x) => x.key === c.id);
            const value = def?.exportValue ? def.exportValue(row) : row[c.id];
            return csvEscape(String(value ?? ""));
          })
          .join(",");
      })
      .join("\n");
    const blob = new Blob(["\uFEFF" + header + "\n" + body], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exportName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function clearFilters() {
    setQ("");
    setColumnFilters([]);
  }

  const activeFilterCount = (q ? 1 : 0) + columnFilters.length;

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
            placeholder={searchPlaceholder}
            aria-label="Tìm kiếm bảng"
          />
        </div>
        {filters?.map((f) => {
          const key = String(f.key);
          const value = String(columnFilters.find((c) => c.id === key)?.value ?? "");
          const options: SearchSelectOption[] = [
            { value: "", label: `${f.label}: tất cả` },
            ...f.options,
          ];
          return (
            <SearchSelect
              key={key}
              className="sselect-toolbar"
              value={value}
              ariaLabel={f.label}
              options={options}
              onChange={(next) =>
                setColumnFilters((prev) => {
                  const rest = prev.filter((c) => c.id !== key);
                  return next ? [...rest, { id: key, value: next }] : rest;
                })
              }
            />
          );
        })}
        {activeFilterCount > 0 ? (
          <span className="filter-active" role="status">
            <span className="filter-active-count">{activeFilterCount}</span> đang lọc
          </span>
        ) : null}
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
        {activeFilterCount > 0 ? (
          <button type="button" className="btn btn-ghost" onClick={clearFilters}>
            Xóa tìm kiếm &amp; lọc
          </button>
        ) : null}
        <button
          type="button"
          className="btn dt-view-toggle"
          onClick={toggleView}
          title={effectiveView === "card" ? "Chuyển sang hiển thị bảng" : "Chuyển sang hiển thị dạng thẻ"}
          aria-pressed={effectiveView === "card"}
        >
          {effectiveView === "card" ? <Table2 size={15} /> : <LayoutList size={15} />}
          {effectiveView === "card" ? "Dạng bảng" : "Dạng thẻ"}
        </button>
        <button type="button" className="btn" onClick={exportCsv} title="Xuất CSV UTF-8 theo dòng đang lọc — mở trực tiếp bằng Excel">
          <Download size={15} />
          Xuất CSV (Excel)
        </button>
        <button type="button" className="btn" onClick={() => setImportOpen(true)} title="Demo chưa nhận file Excel — bấm để xem giới hạn">
          <Upload size={15} />
          Nhập Excel (demo)
        </button>
      </div>
      {effectiveView === "card" ? (
        <div className="dt-cards" role="list">
          {pageRows.map((row) => {
            const visible = table
              .getVisibleLeafColumns()
              .map((col) => columnMap.get(col.id))
              .filter((c): c is Column<T> => Boolean(c))
              .map((c) => ({ c, priority: priorityOf(c, columns.indexOf(c)) }));
            const primary = visible.filter((v) => v.priority === "primary");
            const secondary = visible.filter((v) => v.priority === "secondary");
            const detail = visible.filter((v) => v.priority === "detail");
            return (
              <article
                key={row.id}
                className={`dt-card${onRow ? " row-click" : ""}`}
                role={onRow ? "button" : "listitem"}
                tabIndex={onRow ? 0 : undefined}
                onClick={(e) => {
                  if (!onRow) return;
                  if ((e.target as HTMLElement).closest(".dt-card-more")) return;
                  onRow(row.original);
                }}
                onKeyDown={(e) => {
                  if (!onRow) return;
                  if ((e.target as HTMLElement).closest(".dt-card-more")) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onRow(row.original);
                  }
                }}
              >
                {primary.length > 0 ? (
                  <dl className="dt-card-head">
                    {primary.map(({ c }) => (
                      <div className="dt-card-field" key={c.key}>
                        <dt>{c.label}</dt>
                        <dd>{renderCell(c, row.original)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {secondary.length > 0 ? (
                  <dl className="dt-card-body">
                    {secondary.map(({ c }) => (
                      <div className="dt-card-field" key={c.key}>
                        <dt>{c.label}</dt>
                        <dd>{renderCell(c, row.original)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {detail.length > 0 ? (
                  <details className="dt-card-more" onClick={(e) => e.stopPropagation()}>
                    <summary>Thông tin thêm</summary>
                    <dl className="dt-card-body">
                      {detail.map(({ c }) => (
                        <div className="dt-card-field" key={c.key}>
                          <dt>{c.label}</dt>
                          <dd>{renderCell(c, row.original)}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data dt-table">
            <thead>
              <tr>
                {table.getVisibleLeafColumns().map((col) => {
                  const sorted = col.getIsSorted();
                  const def = columnMap.get(col.id);
                  const prio = def ? priorityOf(def, columns.indexOf(def)) : "secondary";
                  return (
                    <th
                      key={col.id}
                      aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}
                      className={`${cellClassName(col.id) ?? ""} dt-col-${prio}`.trim()}
                    >
                      <button type="button" className="th-sort" onClick={col.getToggleSortingHandler()}>
                        {def?.label ?? col.id}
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
                <tr
                  key={row.id}
                  className={onRow ? "row-click" : undefined}
                  tabIndex={onRow ? 0 : undefined}
                  onClick={() => onRow?.(row.original)}
                  onKeyDown={(e) => {
                    if (!onRow) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onRow(row.original);
                    }
                  }}
                >
                  {row.getVisibleCells().map((cell) => {
                    const def = columnMap.get(cell.column.id);
                    const prio = def ? priorityOf(def, columns.indexOf(def)) : "secondary";
                    return (
                      <td
                        key={cell.id}
                        className={`${cellClassName(cell.column.id) ?? ""} dt-col-${prio}`.trim()}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {totalRows === 0 ? (
        <EmptyState>
          <div>{rows.length === 0 ? emptyText ?? "Chưa có dữ liệu." : "Không có dòng phù hợp với từ khóa / bộ lọc hiện tại."}</div>
          {rows.length > 0 && (q || columnFilters.length > 0) ? (
            <button type="button" className="btn btn-ghost" onClick={clearFilters}>
              Xóa tìm kiếm &amp; lọc
            </button>
          ) : null}
        </EmptyState>
      ) : null}
      <div className="pager">
        <span className="tabular">
          {totalRows === 0
            ? "0 dòng"
            : `Hiển thị ${start + 1}–${Math.min(start + pageSize, totalRows)} / ${totalRows} dòng`}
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
            aria-label="Trang trước"
          >
            Trước
          </button>
          {pages.map((n) => (
            <button
              key={n}
              type="button"
              className={`page-btn${n === safePage ? " on" : ""}`}
              aria-current={n === safePage ? "page" : undefined}
              aria-label={`Trang ${n}`}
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
            aria-label="Trang sau"
          >
            Sau
          </button>
        </div>
      </div>
      {importOpen ? (
        <ConfirmDialog
          title="Nhập Excel (demo)"
          body="Demo chưa nhận file mẫu từ nhà máy và chưa có API import — thao tác này không ghi đè dữ liệu minh họa hiện có. Xuất CSV (Excel) đang hoạt động trên đúng dữ liệu sau khi lọc."
          confirmLabel="Đã hiểu"
          onCancel={() => setImportOpen(false)}
          onConfirm={() => setImportOpen(false)}
        />
      ) : null}
    </div>
  );
}
