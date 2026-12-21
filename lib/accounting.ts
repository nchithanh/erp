import {
  PRODUCTION_PLAN_ACTUAL,
  customerCredit,
  customers,
  orders,
  productUnitPrice,
  products,
  suppliers,
} from "./seed";
import type { Tone } from "./types";

// TODO (real data): toàn bộ doanh thu, giá vốn, chi phí, hóa đơn, công nợ, phiếu thu/chi và thuế dưới đây
// là số liệu demo cho kế toán quản trị nội bộ; thay bằng số liệu thật từ kế toán khi có.
// Không phải sổ sách kế toán tài chính / tờ khai thuế; UI không hiển thị chữ TODO.
export const ACCOUNTING_YEARS = ["2026", "2025", "2024"];
export const ACCOUNTING_TODAY = "2026-12-21";
export const VAT_SALES = 0.08;
export const VAT_PURCHASE = 0.1;

export type PeriodMode = "month" | "quarter" | "year";

export const PERIOD_MODE_OPTIONS: { value: PeriodMode; label: string }[] = [
  { value: "month", label: "Theo tháng" },
  { value: "quarter", label: "Theo quý" },
  { value: "year", label: "Theo năm" },
];

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function pad3(n: number) {
  return String(n).padStart(3, "0");
}

function addDays(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1, (d ?? 1) + days)).toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function formatDateVn(iso: string) {
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function parseTermDays(term: string) {
  const n = parseInt(term, 10);
  return Number.isNaN(n) ? 30 : n;
}

export function quarterOf(month: number) {
  return Math.floor((month - 1) / 3) + 1;
}

export function quarterLabel(month: number) {
  return `Quý ${quarterOf(month)}`;
}

export function customerTaxCode(customerId: string) {
  const idx = Math.max(0, customers.findIndex((c) => c.id === customerId));
  return `0312${String(456001 + idx * 137).padStart(6, "0")}`;
}

export type SalesInvoice = {
  id: string;
  serial: string;
  date: string;
  year: string;
  month: number;
  quarterLabel: string;
  customerId: string;
  customerName: string;
  taxCode: string;
  po: string;
  productId: string;
  productName: string;
  qtyKg: number;
  unitPrice: number;
  netAmount: number;
  vatRate: number;
  vatAmount: number;
  total: number;
  paid: number;
  remaining: number;
  dueDate: string;
  paidDate: string | null;
  status: string;
  statusTone: Tone;
  /** Trạng thái thanh toán theo hạn tính đến ngày demo; dùng cho cột màu. */
  dueTone: Tone;
};

export type PurchaseInvoice = {
  id: string;
  date: string;
  year: string;
  month: number;
  quarterLabel: string;
  supplierId: string;
  supplierName: string;
  materialId: string;
  materialName: string;
  qtyKg: number;
  unitPrice: number;
  netAmount: number;
  vatRate: number;
  vatAmount: number;
  total: number;
  paid: number;
  remaining: number;
  dueDate: string;
  paidDate: string | null;
  status: string;
  statusTone: Tone;
  dueTone: Tone;
};

export type AccountingVoucher = {
  id: string;
  date: string;
  year: string;
  month: number;
  quarterLabel: string;
  kind: "receipt" | "payment";
  kindLabel: string;
  category: string;
  partner: string;
  ref: string;
  method: "Tiền mặt" | "Chuyển khoản";
  amount: number;
  createdBy: string;
  note: string;
};

function salesStatus(remaining: number, paid: number, dueDate: string) {
  if (remaining <= 0) return { status: "Đã thu", statusTone: "success" as Tone, dueTone: "success" as Tone };
  if (dueDate < ACCOUNTING_TODAY) return { status: "Quá hạn", statusTone: "danger" as Tone, dueTone: "danger" as Tone };
  if (paid > 0) return { status: "Thu một phần", statusTone: "warning" as Tone, dueTone: "warning" as Tone };
  return { status: "Chưa thu", statusTone: "info" as Tone, dueTone: "neutral" as Tone };
}

function purchaseStatus(remaining: number, paid: number, dueDate: string) {
  if (remaining <= 0) return { status: "Đã trả", statusTone: "success" as Tone, dueTone: "success" as Tone };
  if (dueDate < ACCOUNTING_TODAY) return { status: "Quá hạn", statusTone: "danger" as Tone, dueTone: "danger" as Tone };
  if (paid > 0) return { status: "Trả một phần", statusTone: "warning" as Tone, dueTone: "warning" as Tone };
  return { status: "Chưa trả", statusTone: "info" as Tone, dueTone: "neutral" as Tone };
}

const SALES_SPLIT = [0.42, 0.34, 0.24];
const SALES_FALLBACK_PRODUCTS = ["MH-PE-01", "MH-OPP-02", "MH-HD-03", "MH-PP-04"];

function buildSalesInvoices(): SalesInvoice[] {
  const out: SalesInvoice[] = [];
  ACCOUNTING_YEARS.forEach((year, yi) => {
    const monthly = PRODUCTION_PLAN_ACTUAL[year] ?? [];
    for (let m = 0; m < 12; m += 1) {
      const actualKg = monthly[m]?.actual ?? 0;
      const qty = [Math.round(actualKg * SALES_SPLIT[0]), Math.round(actualKg * SALES_SPLIT[1]), 0];
      qty[2] = actualKg - qty[0] - qty[1];
      for (let k = 0; k < 3; k += 1) {
        const idx = yi * 36 + m * 3 + k;
        const linkedOrder = year === "2026" ? orders[(m * 3 + k) % orders.length] : undefined;
        const customer = linkedOrder
          ? customers.find((c) => c.id === linkedOrder.customerId) ?? customers[idx % customers.length]
          : customers[(m * 3 + k + yi * 5) % customers.length];
        const productId = linkedOrder
          ? linkedOrder.productId
          : SALES_FALLBACK_PRODUCTS[(m + k + yi) % SALES_FALLBACK_PRODUCTS.length];
        const product = products.find((p) => p.id === productId);
        const unitPrice = productUnitPrice(productId);
        const qtyKg = qty[k];
        const netAmount = qtyKg * unitPrice;
        const vatAmount = Math.round(netAmount * VAT_SALES);
        const total = netAmount + vatAmount;
        const saleDays = year === "2026" && m === 11 ? [8, 14, 20] : [8, 18, 26];
        const date = `${year}-${pad2(m + 1)}-${pad2(saleDays[k])}`;
        const termDays = parseTermDays(customerCredit(customer.id).term);
        const dueDate = addDays(date, termDays);

        let paidRatio = 1;
        if (year === "2026") {
          if (m === 11) paidRatio = k === 0 ? 0.5 : 0;
          else if (m === 10) paidRatio = k === 0 ? 1 : 0.35;
          else if (m === 9) paidRatio = k === 0 ? 1 : 0.6;
          else if (m === 8) paidRatio = k === 0 ? 1 : 0.5;
          else if (m === 7 && k === 0) paidRatio = 0;
          else if (m === 6 && k === 2) paidRatio = 0;
          else if ((m + k) % 7 === 0) paidRatio = 0.5;
        } else if ((m * 3 + k + yi) % 23 === 0) {
          paidRatio = 0.6;
        }

        const paid = paidRatio >= 1 ? total : Math.min(total - 1, Math.round(total * paidRatio));
        const remaining = total - paid;
        const state = salesStatus(remaining, paid, dueDate);
        let paidDate = paid > 0 ? addDays(date, Math.min(termDays, 4 + (idx % 9))) : null;
        if (paidDate && paidDate.slice(0, 4) !== year) paidDate = `${year}-12-30`;
        if (paidDate && paidDate > ACCOUNTING_TODAY) paidDate = ACCOUNTING_TODAY;
        out.push({
          id: `HD-${year}-${pad3(m * 3 + k + 1)}`,
          serial: `1C${year.slice(2)}TAA`,
          date,
          year,
          month: m + 1,
          quarterLabel: quarterLabel(m + 1),
          customerId: customer.id,
          customerName: customer.name,
          taxCode: customerTaxCode(customer.id),
          po: linkedOrder ? linkedOrder.id : "—",
          productId,
          productName: product?.name ?? productId,
          qtyKg,
          unitPrice,
          netAmount,
          vatRate: VAT_SALES,
          vatAmount,
          total,
          paid,
          remaining,
          dueDate,
          paidDate,
          status: state.status,
          statusTone: state.statusTone,
          dueTone: state.dueTone,
        });
      }
    }
  });
  return out;
}

export const salesInvoices: SalesInvoice[] = buildSalesInvoices();

const COGS_RATIO = [0.712, 0.705, 0.724, 0.718, 0.706, 0.715, 0.721, 0.709, 0.717, 0.703, 0.713, 0.71];
const SELLING_RATIO = [0.042, 0.041, 0.044, 0.043, 0.04, 0.042, 0.043, 0.041, 0.042, 0.04, 0.041, 0.042];
const ADMIN_RATIO = [0.054, 0.052, 0.055, 0.053, 0.051, 0.053, 0.054, 0.052, 0.053, 0.051, 0.052, 0.053];

export type MonthFinance = {
  month: number;
  label: string;
  year: string;
  revenue: number;
  cogs: number;
  selling: number;
  admin: number;
  expense: number;
  grossProfit: number;
  operatingProfit: number;
  tax: number;
  netProfit: number;
  margin: number;
  netMargin: number;
};

function buildFinance(): Record<string, MonthFinance[]> {
  const map: Record<string, MonthFinance[]> = {};
  ACCOUNTING_YEARS.forEach((year, yi) => {
    map[year] = Array.from({ length: 12 }, (_, m) => {
      const revenue = salesInvoices
        .filter((inv) => inv.year === year && inv.month === m + 1)
        .reduce((sum, inv) => sum + inv.netAmount, 0);
      const costDrift = yi * 0.006;
      const cogs = Math.round(revenue * (COGS_RATIO[m] + costDrift));
      const selling = Math.round(revenue * SELLING_RATIO[m]);
      const admin = Math.round(revenue * ADMIN_RATIO[m]);
      const expense = cogs + selling + admin;
      const grossProfit = revenue - cogs;
      const operatingProfit = grossProfit - selling - admin;
      const tax = operatingProfit > 0 ? Math.round(operatingProfit * 0.2) : 0;
      const netProfit = operatingProfit - tax;
      return {
        month: m + 1,
        label: `T${m + 1}`,
        year,
        revenue,
        cogs,
        selling,
        admin,
        expense,
        grossProfit,
        operatingProfit,
        tax,
        netProfit,
        margin: revenue ? Math.round((grossProfit / revenue) * 100) : 0,
        netMargin: revenue ? Math.round((netProfit / revenue) * 100) : 0,
      };
    });
  });
  return map;
}

export const FINANCE_BY_YEAR: Record<string, MonthFinance[]> = buildFinance();

export type FinanceRow = {
  key: string;
  label: string;
  revenue: number;
  cogs: number;
  selling: number;
  admin: number;
  expense: number;
  grossProfit: number;
  operatingProfit: number;
  tax: number;
  netProfit: number;
  margin: number;
  netMargin: number;
};

export function aggregateFinance(rows: MonthFinance[], key: string, label: string): FinanceRow {
  const revenue = rows.reduce((s, r) => s + r.revenue, 0);
  const cogs = rows.reduce((s, r) => s + r.cogs, 0);
  const selling = rows.reduce((s, r) => s + r.selling, 0);
  const admin = rows.reduce((s, r) => s + r.admin, 0);
  const expense = cogs + selling + admin;
  const grossProfit = revenue - cogs;
  const operatingProfit = grossProfit - selling - admin;
  const tax = rows.reduce((s, r) => s + r.tax, 0);
  const netProfit = operatingProfit - tax;
  return {
    key,
    label,
    revenue,
    cogs,
    selling,
    admin,
    expense,
    grossProfit,
    operatingProfit,
    tax,
    netProfit,
    margin: revenue ? Math.round((grossProfit / revenue) * 100) : 0,
    netMargin: revenue ? Math.round((netProfit / revenue) * 100) : 0,
  };
}

export function sumFinanceRows(rows: FinanceRow[]): FinanceRow {
  const revenue = rows.reduce((s, r) => s + r.revenue, 0);
  const cogs = rows.reduce((s, r) => s + r.cogs, 0);
  const selling = rows.reduce((s, r) => s + r.selling, 0);
  const admin = rows.reduce((s, r) => s + r.admin, 0);
  const expense = cogs + selling + admin;
  const grossProfit = revenue - cogs;
  const operatingProfit = grossProfit - selling - admin;
  const tax = rows.reduce((s, r) => s + r.tax, 0);
  const netProfit = operatingProfit - tax;
  return {
    key: "total",
    label: "Tổng",
    revenue,
    cogs,
    selling,
    admin,
    expense,
    grossProfit,
    operatingProfit,
    tax,
    netProfit,
    margin: revenue ? Math.round((grossProfit / revenue) * 100) : 0,
    netMargin: revenue ? Math.round((netProfit / revenue) * 100) : 0,
  };
}

export function financeSeries(mode: PeriodMode, year: string): FinanceRow[] {
  if (mode === "year") {
    return [...ACCOUNTING_YEARS]
      .reverse()
      .map((y) => aggregateFinance(FINANCE_BY_YEAR[y] ?? [], y, `Năm ${y}`));
  }
  const months = FINANCE_BY_YEAR[year] ?? [];
  if (mode === "quarter") {
    return [1, 2, 3, 4].map((q) =>
      aggregateFinance(
        months.filter((m) => quarterOf(m.month) === q),
        `Q${q}`,
        `Quý ${q}`,
      ),
    );
  }
  return months.map((m) => ({
    key: m.label,
    label: m.label,
    revenue: m.revenue,
    cogs: m.cogs,
    selling: m.selling,
    admin: m.admin,
    expense: m.expense,
    grossProfit: m.grossProfit,
    operatingProfit: m.operatingProfit,
    tax: m.tax,
    netProfit: m.netProfit,
    margin: m.margin,
    netMargin: m.netMargin,
  }));
}

export function inAccountingScope(rowYear: string, mode: PeriodMode, year: string) {
  if (mode === "year") return ACCOUNTING_YEARS.includes(rowYear);
  return rowYear === year;
}

export function scopeLabel(mode: PeriodMode, year: string) {
  if (mode === "year") {
    const asc = [...ACCOUNTING_YEARS].reverse();
    return `3 năm ${asc[0]}–${asc[asc.length - 1]}`;
  }
  return `Năm ${year}`;
}

export function scopeBadge(mode: PeriodMode, year: string) {
  return mode === "year" ? "Theo năm" : mode === "quarter" ? `Năm ${year} · theo quý` : `Năm ${year} · theo tháng`;
}

export function salesInvoicesInScope(mode: PeriodMode, year: string) {
  return salesInvoices.filter((inv) => inAccountingScope(inv.year, mode, year));
}

export function purchaseInvoicesInScope(mode: PeriodMode, year: string) {
  return purchaseInvoices.filter((p) => inAccountingScope(p.year, mode, year));
}

export function vouchersInScope(mode: PeriodMode, year: string) {
  return vouchers.filter((v) => inAccountingScope(v.year, mode, year));
}

type PeriodBucket = { key: string; label: string; months: { year: string; m: number }[] };

function periodBuckets(mode: PeriodMode, year: string): PeriodBucket[] {
  if (mode === "year") {
    return [...ACCOUNTING_YEARS].reverse().map((y) => ({
      key: y,
      label: `Năm ${y}`,
      months: Array.from({ length: 12 }, (_, i) => ({ year: y, m: i + 1 })),
    }));
  }
  if (mode === "quarter") {
    return [1, 2, 3, 4].map((q) => ({
      key: `Q${q}`,
      label: `Quý ${q}`,
      months: [0, 1, 2].map((k) => ({ year, m: (q - 1) * 3 + k + 1 })),
    }));
  }
  return Array.from({ length: 12 }, (_, i) => ({
    key: `M${i + 1}`,
    label: `T${i + 1}`,
    months: [{ year, m: i + 1 }],
  }));
}

function bucketHas(bucket: PeriodBucket, rowYear: string, rowMonth: number) {
  return bucket.months.some((x) => x.year === rowYear && x.m === rowMonth);
}

export type SalesSummaryRow = {
  key: string;
  label: string;
  invoiceCount: number;
  qtyKg: number;
  revenue: number;
  vat: number;
  gross: number;
  paid: number;
  remaining: number;
};

export function salesSummarySeries(mode: PeriodMode, year: string): SalesSummaryRow[] {
  return periodBuckets(mode, year).map((b) => {
    const rows = salesInvoices.filter((inv) => bucketHas(b, inv.year, inv.month));
    return {
      key: b.key,
      label: b.label,
      invoiceCount: rows.length,
      qtyKg: rows.reduce((s, r) => s + r.qtyKg, 0),
      revenue: rows.reduce((s, r) => s + r.netAmount, 0),
      vat: rows.reduce((s, r) => s + r.vatAmount, 0),
      gross: rows.reduce((s, r) => s + r.total, 0),
      paid: rows.reduce((s, r) => s + r.paid, 0),
      remaining: rows.reduce((s, r) => s + r.remaining, 0),
    };
  });
}

export type VatSummaryRow = {
  key: string;
  label: string;
  revenue: number;
  outputVat: number;
  inputVat: number;
  payable: number;
  purchaseNet: number;
  invoiceCount: number;
  purchaseCount: number;
};

export function vatSummarySeries(mode: PeriodMode, year: string): VatSummaryRow[] {
  return periodBuckets(mode, year).map((b) => {
    const sales = salesInvoices.filter((inv) => bucketHas(b, inv.year, inv.month));
    const buys = purchaseInvoices.filter((p) => bucketHas(b, p.year, p.month));
    const revenue = sales.reduce((s, r) => s + r.netAmount, 0);
    const outputVat = sales.reduce((s, r) => s + r.vatAmount, 0);
    const inputVat = buys.reduce((s, r) => s + r.vatAmount, 0);
    return {
      key: b.key,
      label: b.label,
      revenue,
      outputVat,
      inputVat,
      payable: Math.max(0, outputVat - inputVat),
      purchaseNet: buys.reduce((s, r) => s + r.netAmount, 0),
      invoiceCount: sales.length,
      purchaseCount: buys.length,
    };
  });
}

export function revenueByCustomer(mode: PeriodMode, year: string) {
  const rows = salesInvoicesInScope(mode, year);
  const total = rows.reduce((s, r) => s + r.netAmount, 0);
  const map = new Map<string, { customerId: string; customerName: string; invoices: number; qtyKg: number; revenue: number }>();
  for (const inv of rows) {
    const cur = map.get(inv.customerId) ?? {
      customerId: inv.customerId,
      customerName: inv.customerName,
      invoices: 0,
      qtyKg: 0,
      revenue: 0,
    };
    cur.invoices += 1;
    cur.qtyKg += inv.qtyKg;
    cur.revenue += inv.netAmount;
    map.set(inv.customerId, cur);
  }
  return [...map.values()]
    .map((r) => ({ ...r, share: total ? Math.round((r.revenue / total) * 100) : 0 }))
    .sort((a, b) => b.revenue - a.revenue);
}

// ---- Hóa đơn mua vào / phải trả nhà cung cấp ----

const MATERIAL_PRICE: Record<string, number> = {
  "NVL-PE": 32000,
  "NVL-HD": 36000,
  "NVL-PP": 38000,
  "NVL-OPP": 45000,
};

const MATERIAL_LABEL: Record<string, string> = {
  "NVL-PE": "Hạt PE",
  "NVL-HD": "Hạt HD",
  "NVL-PP": "Hạt PP",
  "NVL-OPP": "Màng OPP nền",
};

function buildPurchaseInvoices(): PurchaseInvoice[] {
  const out: PurchaseInvoice[] = [];
  ACCOUNTING_YEARS.forEach((year, yi) => {
    const months = FINANCE_BY_YEAR[year] ?? [];
    for (let m = 0; m < 12; m += 1) {
      const cogs = months[m]?.cogs ?? 0;
      const materialCost = cogs * 0.64;
      const targets = [materialCost * 0.72, materialCost * 0.28];
      for (let k = 0; k < 2; k += 1) {
        const supplier = k === 0 ? suppliers[0] : suppliers[2];
        const materialId =
          k === 0 ? ["NVL-PE", "NVL-HD", "NVL-PP"][(m + yi) % 3] : "NVL-OPP";
        const unitPrice = MATERIAL_PRICE[materialId] ?? 32000;
        const qtyKg = Math.max(1, Math.round(targets[k] / unitPrice));
        const netAmount = qtyKg * unitPrice;
        const vatAmount = Math.round(netAmount * VAT_PURCHASE);
        const total = netAmount + vatAmount;
        const date = `${year}-${pad2(m + 1)}-${k === 0 ? "05" : "20"}`;
        const dueDate = addDays(date, 30);
        let paidRatio = 1;
        if (year === "2026") {
          if (m === 11) paidRatio = k === 0 ? 0.5 : 0;
          else if (m === 10) paidRatio = k === 0 ? 1 : 0.4;
          else if (m === 9) paidRatio = k === 0 ? 1 : 0.65;
          else if (m === 8) paidRatio = k === 0 ? 1 : 0.75;
          else if (m === 7 && k === 0) paidRatio = 0;
          else if (m === 6 && k === 1) paidRatio = 0.3;
          else if ((m * 2 + k + yi) % 6 === 0) paidRatio = 0.55;
        } else if ((m * 2 + k + yi) % 29 === 0) {
          paidRatio = 0.7;
        }
        const paid = paidRatio >= 1 ? total : Math.min(total - 1, Math.round(total * paidRatio));
        const remaining = total - paid;
        const state = purchaseStatus(remaining, paid, dueDate);
        let paidDate = paid > 0 ? addDays(date, 5 + ((m + k + yi) % 14)) : null;
        if (paidDate && paidDate.slice(0, 4) !== year) paidDate = `${year}-12-30`;
        if (paidDate && paidDate > ACCOUNTING_TODAY) paidDate = ACCOUNTING_TODAY;
        out.push({
          id: `HDM-${year}-${pad3(m * 2 + k + 1)}`,
          date,
          year,
          month: m + 1,
          quarterLabel: quarterLabel(m + 1),
          supplierId: supplier.id,
          supplierName: supplier.name,
          materialId,
          materialName: MATERIAL_LABEL[materialId] ?? materialId,
          qtyKg,
          unitPrice,
          netAmount,
          vatRate: VAT_PURCHASE,
          vatAmount,
          total,
          paid,
          remaining,
          dueDate,
          paidDate,
          status: state.status,
          statusTone: state.statusTone,
          dueTone: state.dueTone,
        });
      }
    }
  });
  return out;
}

export const purchaseInvoices: PurchaseInvoice[] = buildPurchaseInvoices();

// ---- Phiếu thu / phiếu chi ----

type VoucherDraft = Omit<AccountingVoucher, "id" | "quarterLabel">;

function buildVouchers(): AccountingVoucher[] {
  const drafts: VoucherDraft[] = [];

  for (const inv of salesInvoices) {
    if (inv.paid <= 0) continue;
    const method: "Tiền mặt" | "Chuyển khoản" =
      inv.customerId.charCodeAt(inv.customerId.length - 1) % 4 === 0 ? "Tiền mặt" : "Chuyển khoản";
    drafts.push({
      date: inv.paidDate ?? inv.date,
      year: inv.year,
      month: Number((inv.paidDate ?? inv.date).slice(5, 7)),
      kind: "receipt",
      kindLabel: "Phiếu thu",
      category: "Thu tiền khách hàng",
      partner: inv.customerName,
      ref: `${inv.id}${inv.po !== "—" ? ` · ${inv.po}` : ""}`,
      method,
      amount: inv.paid,
      createdBy: "Kế toán bán hàng",
      note: inv.remaining > 0 ? `Thu một phần hóa đơn ${inv.id}` : `Thu tiền hàng theo hóa đơn ${inv.id}`,
    });
  }

  for (const p of purchaseInvoices) {
    if (p.paid <= 0) continue;
    drafts.push({
      date: p.paidDate ?? p.date,
      year: p.year,
      month: Number((p.paidDate ?? p.date).slice(5, 7)),
      kind: "payment",
      kindLabel: "Phiếu chi",
      category: "Trả tiền nhà cung cấp",
      partner: p.supplierName,
      ref: p.id,
      method: "Chuyển khoản",
      amount: p.paid,
      createdBy: "Kế toán mua hàng",
      note: p.remaining > 0 ? `Trả một phần hóa đơn mua ${p.id}` : `Trả tiền hàng theo hóa đơn mua ${p.id}`,
    });
  }

  ACCOUNTING_YEARS.forEach((year) => {
    const months = FINANCE_BY_YEAR[year] ?? [];
    for (let m = 0; m < 12; m += 1) {
      const row = months[m];
      if (!row) continue;
      const baseDate = `${year}-${pad2(m + 1)}-28`;
      if (m >= 10 && year === "2026") continue;
      drafts.push({
        date: baseDate,
        year,
        month: m + 1,
        kind: "payment",
        kindLabel: "Phiếu chi",
        category: "Chi phí vận chuyển",
        partner: "Vận tải Đông Dương",
        ref: `BK-VC-${year}-${pad2(m + 1)}`,
        method: "Chuyển khoản",
        amount: Math.round(row.selling * 0.55),
        createdBy: "Kế toán dịch vụ",
        note: `Cước vận chuyển giao hàng tháng ${m + 1}/${year}`,
      });
      drafts.push({
        date: baseDate,
        year,
        month: m + 1,
        kind: "payment",
        kindLabel: "Phiếu chi",
        category: "Lương văn phòng",
        partner: "Bảng lương khối văn phòng",
        ref: `BL-${year}-${pad2(m + 1)}`,
        method: "Chuyển khoản",
        amount: Math.round(row.admin * 0.55),
        createdBy: "Kế toán tiền lương",
        note: `Chi trả lương văn phòng tháng ${m + 1}/${year}`,
      });
    }
  });

  const sorted = [...drafts].sort((a, b) => a.date.localeCompare(b.date));
  const seq: Record<string, number> = {};
  return sorted.map((d) => {
    const prefix = d.kind === "receipt" ? "PT" : "PC";
    const key = `${prefix}-${d.year}`;
    seq[key] = (seq[key] ?? 0) + 1;
    return {
      ...d,
      id: `${key}-${pad3(seq[key])}`,
      quarterLabel: quarterLabel(d.month),
    };
  });
}

export const vouchers: AccountingVoucher[] = buildVouchers();

export type VoucherSummaryRow = {
  key: string;
  label: string;
  receipts: number;
  payments: number;
  net: number;
  count: number;
};

export function voucherSummarySeries(mode: PeriodMode, year: string): VoucherSummaryRow[] {
  return periodBuckets(mode, year).map((b) => {
    const rows = vouchers.filter((v) => bucketHas(b, v.year, v.month));
    const receipts = rows.filter((r) => r.kind === "receipt").reduce((s, r) => s + r.amount, 0);
    const payments = rows.filter((r) => r.kind === "payment").reduce((s, r) => s + r.amount, 0);
    return {
      key: b.key,
      label: b.label,
      receipts,
      payments,
      net: receipts - payments,
      count: rows.length,
    };
  });
}

// ---- Cơ cấu chi phí ----

export type ExpenseBreakdownRow = {
  group: string;
  item: string;
  amount: number;
  share: number;
  note: string;
};

export function expenseBreakdown(mode: PeriodMode, year: string): ExpenseBreakdownRow[] {
  const totals = sumFinanceRows(financeSeries(mode, year));
  const split = (
    group: string,
    base: number,
    items: { name: string; ratio: number; note: string }[],
  ): ExpenseBreakdownRow[] => {
    let used = 0;
    return items.map((it, idx) => {
      const amount = idx === items.length - 1 ? base - used : Math.round(base * it.ratio);
      used += amount;
      return {
        group,
        item: it.name,
        amount,
        share: totals.revenue ? Math.round((amount / totals.revenue) * 100) : 0,
        note: it.note,
      };
    });
  };
  return [
    ...split("Giá vốn hàng bán", totals.cogs, [
      { name: "Nguyên vật liệu trực tiếp", ratio: 0.64, note: "Theo định mức BOM & giá NVL" },
      { name: "Nhân công trực tiếp", ratio: 0.21, note: "Lương công nhân vận hành máy" },
      { name: "Điện, khấu hao & chi phí xưởng", ratio: 0.15, note: "Điện sản xuất, khấu hao máy" },
    ]),
    ...split("Chi phí bán hàng", totals.selling, [
      { name: "Vận chuyển & giao hàng", ratio: 0.55, note: "Cước vận tải, bốc xếp" },
      { name: "Marketing & tiếp thị", ratio: 0.45, note: "Mẫu mã, chăm sóc khách hàng" },
    ]),
    ...split("Chi phí quản lý", totals.admin, [
      { name: "Lương khối văn phòng", ratio: 0.55, note: "Bảng lương hành chính" },
      { name: "Mặt bằng & dịch vụ", ratio: 0.25, note: "Thuê văn phòng, điện nước" },
      { name: "Chi phí quản lý khác", ratio: 0.2, note: "Công cụ, phần mềm, khác" },
    ]),
  ];
}

// ---- Tuổi nợ / công nợ ----

export const AGING_BUCKETS: { label: string; tone: Tone }[] = [
  { label: "Trong hạn", tone: "success" },
  { label: "Quá hạn 1–30 ngày", tone: "warning" },
  { label: "Quá hạn 31–60 ngày", tone: "warning" },
  { label: "Quá hạn 61–90 ngày", tone: "danger" },
  { label: "Quá hạn > 90 ngày", tone: "danger" },
];

export function agingOf(dueDate: string): { bucket: string; overdueDays: number; tone: Tone } {
  const overdue = daysBetween(dueDate, ACCOUNTING_TODAY);
  if (overdue <= 0) return { bucket: AGING_BUCKETS[0].label, overdueDays: 0, tone: AGING_BUCKETS[0].tone };
  if (overdue <= 30) return { bucket: AGING_BUCKETS[1].label, overdueDays: overdue, tone: AGING_BUCKETS[1].tone };
  if (overdue <= 60) return { bucket: AGING_BUCKETS[2].label, overdueDays: overdue, tone: AGING_BUCKETS[2].tone };
  if (overdue <= 90) return { bucket: AGING_BUCKETS[3].label, overdueDays: overdue, tone: AGING_BUCKETS[3].tone };
  return { bucket: AGING_BUCKETS[4].label, overdueDays: overdue, tone: AGING_BUCKETS[4].tone };
}

export type AgingSummaryRow = {
  bucket: string;
  tone: Tone;
  count: number;
  amount: number;
  share: number;
};

export function agingSummary(items: { dueDate: string; remaining: number }[]): AgingSummaryRow[] {
  const total = items.reduce((s, it) => s + it.remaining, 0);
  return AGING_BUCKETS.map((b) => {
    const rows = items.filter((it) => agingOf(it.dueDate).bucket === b.label);
    const amount = rows.reduce((s, it) => s + it.remaining, 0);
    return {
      bucket: b.label,
      tone: b.tone,
      count: rows.length,
      amount,
      share: total ? Math.round((amount / total) * 100) : 0,
    };
  });
}

export function openReceivables() {
  return salesInvoices.filter((inv) => inv.remaining > 0);
}

export function openPayables() {
  return purchaseInvoices.filter((p) => p.remaining > 0);
}

export function arAgingSummary() {
  return agingSummary(openReceivables());
}

export function apAgingSummary() {
  return agingSummary(openPayables());
}

export const totalReceivable = openReceivables().reduce((s, r) => s + r.remaining, 0);
export const totalPayable = openPayables().reduce((s, r) => s + r.remaining, 0);
export const overdueReceivable = openReceivables()
  .filter((r) => r.dueDate < ACCOUNTING_TODAY)
  .reduce((s, r) => s + r.remaining, 0);
export const overduePayable = openPayables()
  .filter((r) => r.dueDate < ACCOUNTING_TODAY)
  .reduce((s, r) => s + r.remaining, 0);
