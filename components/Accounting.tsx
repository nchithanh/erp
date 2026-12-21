"use client";

import * as Tabs from "@radix-ui/react-tabs";
import {
  ArrowDownRight,
  ArrowUpRight,
  BadgeDollarSign,
  CalendarDays,
  CalendarRange,
  Clock,
  Coins,
  HandCoins,
  Landmark,
  Receipt,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useMemo, useState } from "react";
import { ActionButton } from "./ActionDialog";
import { Badge } from "./Badge";
import { FinanceBars } from "./charts";
import { DataTable, type Column } from "./DataTable";
import { SearchSelect } from "./SearchSelect";
import {
  ACCOUNTING_TODAY,
  ACCOUNTING_YEARS,
  AGING_BUCKETS,
  PERIOD_MODE_OPTIONS,
  VAT_PURCHASE,
  VAT_SALES,
  agingOf,
  agingSummary,
  arAgingSummary,
  apAgingSummary,
  expenseBreakdown,
  financeSeries,
  formatDateVn,
  inAccountingScope,
  openPayables,
  openReceivables,
  overduePayable,
  overdueReceivable,
  purchaseInvoicesInScope,
  revenueByCustomer,
  salesInvoices,
  salesInvoicesInScope,
  salesSummarySeries,
  scopeBadge,
  scopeLabel,
  sumFinanceRows,
  totalPayable,
  totalReceivable,
  vatSummarySeries,
  voucherSummarySeries,
  vouchers,
  vouchersInScope,
  type AccountingVoucher,
  type PeriodMode,
  type PurchaseInvoice,
  type SalesInvoice,
  type VatSummaryRow,
} from "@/lib/accounting";
import { go } from "@/lib/hash";
import { customers, formatVnd, suppliers } from "@/lib/seed";
import type { Tone } from "@/lib/types";

type TableFilter<T> = { key: keyof T; label: string; options: string[] };

function yearFilter<T>(mode: PeriodMode, year: string): TableFilter<T>[] {
  return mode === "year" ? [{ key: "year" as keyof T, label: "Năm", options: ACCOUNTING_YEARS }] : [];
}

function pct(part: number, whole: number) {
  return whole ? Math.round((part / whole) * 100) : 0;
}

function num(value: number) {
  return value.toLocaleString("vi-VN");
}

function vndParts(value: number) {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) {
    return { value: (value / 1_000_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 2 }), unit: "tỷ đ" };
  }
  if (abs >= 1_000_000) {
    return { value: Math.round(value / 1_000_000).toLocaleString("vi-VN"), unit: "triệu đ" };
  }
  return { value: Math.round(value).toLocaleString("vi-VN"), unit: "đ" };
}

function shortVnd(value: number) {
  const p = vndParts(value);
  return `${p.value} ${p.unit}`;
}

const TONE_BAR: Record<string, string> = {
  info: "#2563eb",
  warning: "#d97706",
  success: "#16a34a",
  danger: "#dc2626",
  neutral: "#94a3b8",
};

function AccKpi({
  label,
  value,
  unit,
  icon,
  pill,
  tone,
  hint,
  onClick,
}: {
  label: string;
  value: string;
  unit: string;
  icon: React.ReactNode;
  pill: string;
  tone: "info" | "success" | "warning" | "danger";
  hint: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      <div className="dash-kpi-top">
        <span>{label}</span>
        <i className="dash-kpi-icon">{icon}</i>
      </div>
      <div className="dash-kpi-value">
        <strong className="tabular">{value}</strong>
        <span>{unit}</span>
      </div>
      <div className="dash-kpi-foot">
        <em className={tone}>{pill}</em>
        <span>{hint}</span>
      </div>
    </>
  );
  if (onClick) {
    return (
      <button type="button" className="dash-kpi clickable" onClick={onClick}>
        {content}
      </button>
    );
  }
  return <article className="dash-kpi">{content}</article>;
}

function PeriodPicker({
  mode,
  year,
  onMode,
  onYear,
}: {
  mode: PeriodMode;
  year: string;
  onMode: (mode: PeriodMode) => void;
  onYear: (year: string) => void;
}) {
  return (
    <>
      <div className="dash-pill acc-pill-mode">
        <CalendarRange size={15} aria-hidden />
        <SearchSelect
          className="sselect-toolbar"
          value={mode}
          ariaLabel="Kỳ báo cáo"
          options={PERIOD_MODE_OPTIONS}
          onChange={(next) => onMode(next as PeriodMode)}
        />
      </div>
      {mode !== "year" ? (
        <div className="dash-pill acc-pill-year">
          <CalendarDays size={15} aria-hidden />
          <SearchSelect
            className="sselect-toolbar"
            value={year}
            ariaLabel="Năm kế toán"
            options={ACCOUNTING_YEARS.map((y) => ({ value: y, label: `Năm ${y}` }))}
            onChange={onYear}
          />
        </div>
      ) : null}
    </>
  );
}

function FinanceLegend() {
  return (
    <div className="dash-legend">
      <span>
        <i style={{ background: "#2563eb" }} />
        Doanh thu
      </span>
      <span>
        <i style={{ background: "#f59e0b" }} />
        Chi phí
      </span>
      <span>
        <i style={{ background: "#16a34a" }} />
        Lợi nhuận sau thuế
      </span>
    </div>
  );
}

function AccNote() {
  return (
    <p className="acc-note">
      Số liệu minh họa phục vụ kế toán quản trị nội bộ (doanh thu, chi phí, công nợ, dòng tiền). Không phải sổ sách kế
      toán tài chính hoặc tờ khai thuế; số liệu thật thay từ kế toán khi triển khai.
    </p>
  );
}

function A3ActionInvoice() {
  return (
    <ActionButton
      label="Lập hóa đơn bán"
      title="Lập hóa đơn bán ra"
      desc="Ghi nhận doanh thu bán hàng theo PO, tính VAT đầu ra và hạn thu tiền theo điều khoản khách hàng."
      fields={[
        { name: "date", label: "Ngày hóa đơn", type: "date", defaultValue: ACCOUNTING_TODAY, section: "Chứng từ & khách hàng" },
        { name: "customer", label: "Khách hàng", type: "select", options: customers.map((c) => c.name), section: "Chứng từ & khách hàng" },
        { name: "po", label: "PO / hợp đồng", placeholder: "VD: PO-1025", hint: "Mã đơn hàng hoặc hợp đồng liên kết để đối soát doanh thu." , section: "Chứng từ & khách hàng" },
        { name: "product", label: "Mặt hàng", type: "select", options: ["MH-PE-01 · Cuộn PE", "MH-OPP-02 · Cuộn OPP", "MH-HD-03 · Cuộn HD", "MH-PP-04 · Cuộn PP"], section: "Hàng hóa & thuế" },
        { name: "qty", label: "Sản lượng", unit: "kg", placeholder: "VD: 2500", section: "Hàng hóa & thuế" },
        { name: "price", label: "Đơn giá", unit: "đ/kg", placeholder: "VD: 42000", section: "Hàng hóa & thuế" },
        { name: "vat", label: "Thuế VAT", type: "select", options: ["8%", "10%"], section: "Hàng hóa & thuế" },
        { name: "note", label: "Ghi chú", type: "textarea", section: "Ghi chú" },
      ]}
      confirmLabel="Ghi nhận hóa đơn (demo)"
      nextStep="Hóa đơn ghi nhận doanh thu, VAT đầu ra và công nợ phải thu theo khách hàng (demo)."
    />
  );
}

function AddExpenseAction() {
  return (
    <ActionButton
      label="Ghi nhận chi phí"
      title="Ghi nhận chi phí"
      desc="Nhập chi phí phát sinh theo nhóm giá vốn, bán hàng hoặc quản lý; chứng từ gốc đính kèm sau."
      fields={[
        { name: "date", label: "Ngày chứng từ", type: "date", defaultValue: ACCOUNTING_TODAY, section: "Chứng từ & phân loại" },
        {
          name: "group",
          label: "Nhóm chi phí",
          type: "select",
          options: ["Giá vốn hàng bán", "Chi phí bán hàng", "Chi phí quản lý"],
          section: "Chứng từ & phân loại",
        },
        {
          name: "item",
          label: "Khoản mục",
          type: "select",
          options: [
            "Nguyên vật liệu trực tiếp",
            "Nhân công trực tiếp",
            "Điện, khấu hao & chi phí xưởng",
            "Vận chuyển & giao hàng",
            "Marketing & tiếp thị",
            "Lương khối văn phòng",
            "Mặt bằng & dịch vụ",
            "Chi phí quản lý khác",
          ],
          section: "Chứng từ & phân loại",
        },
        { name: "supplier", label: "Nhà cung cấp / đối tượng", type: "select", options: suppliers.map((s) => s.name), section: "Chứng từ & phân loại" },
        { name: "amount", label: "Số tiền", unit: "đ", placeholder: "VD: 15000000", section: "Số tiền & thuế" },
        { name: "vat", label: "VAT đầu vào", type: "select", options: ["10%", "8%", "Không VAT"], section: "Số tiền & thuế" },
        { name: "note", label: "Diễn giải", type: "textarea", section: "Ghi chú" },
      ]}
      confirmLabel="Ghi nhận chi phí (demo)"
      nextStep="Chi phí được phân bổ vào giá vốn / bán hàng / quản lý để tính lợi nhuận kỳ (demo)."
      variant="default"
    />
  );
}

function ReceiveMoneyAction() {
  return (
    <ActionButton
      label="Ghi nhận thu tiền"
      title="Ghi nhận thu tiền khách hàng"
      desc="Lập phiếu thu cho hóa đơn bán ra; cập nhật số đã thu và dư nợ phải thu."
      fields={[
        { name: "date", label: "Ngày thu", type: "date", defaultValue: ACCOUNTING_TODAY, section: "Chứng từ & khách hàng" },
        { name: "customer", label: "Khách hàng", type: "select", options: customers.map((c) => c.name), section: "Chứng từ & khách hàng" },
        { name: "ref", label: "Hóa đơn / PO", placeholder: "VD: HĐ-2026-001", hint: "Chứng từ gốc dùng để đối trừ công nợ phải thu.", section: "Chứng từ & khách hàng" },
        { name: "method", label: "Phương thức", type: "select", options: ["Chuyển khoản", "Tiền mặt"], section: "Số tiền & ghi chú" },
        { name: "amount", label: "Số tiền thu", unit: "đ", placeholder: "VD: 50000000", section: "Số tiền & ghi chú" },
        { name: "note", label: "Ghi chú", type: "textarea", section: "Số tiền & ghi chú" },
      ]}
      confirmLabel="Lập phiếu thu (demo)"
      nextStep="Phiếu thu cập nhật số đã thu, dư nợ phải thu và dòng tiền vào (demo)."
    />
  );
}

function PaySupplierAction() {
  return (
    <ActionButton
      label="Ghi nhận trả NCC"
      title="Ghi nhận trả tiền nhà cung cấp"
      desc="Lập phiếu chi thanh toán hóa đơn mua vào; cập nhật công nợ phải trả."
      fields={[
        { name: "date", label: "Ngày chi", type: "date", defaultValue: ACCOUNTING_TODAY, section: "Chứng từ & nhà cung cấp" },
        { name: "supplier", label: "Nhà cung cấp", type: "select", options: suppliers.map((s) => s.name), section: "Chứng từ & nhà cung cấp" },
        { name: "ref", label: "Hóa đơn mua vào", placeholder: "VD: HĐM-2026-014", hint: "Chứng từ gốc dùng để đối trừ công nợ phải trả.", section: "Chứng từ & nhà cung cấp" },
        { name: "method", label: "Phương thức", type: "select", options: ["Chuyển khoản", "Tiền mặt"], section: "Số tiền & ghi chú" },
        { name: "amount", label: "Số tiền chi", unit: "đ", placeholder: "VD: 20000000", section: "Số tiền & ghi chú" },
        { name: "note", label: "Ghi chú", type: "textarea", section: "Số tiền & ghi chú" },
      ]}
      confirmLabel="Lập phiếu chi (demo)"
      nextStep="Phiếu chi cập nhật công nợ phải trả và dòng tiền ra (demo)."
      variant="default"
    />
  );
}

function CreateVoucherActions() {
  return (
    <>
      <ActionButton
        label="Lập phiếu thu"
        title="Lập phiếu thu"
        desc="Ghi nhận tiền thu từ khách hàng hoặc thu khác."
        fields={[
          { name: "date", label: "Ngày phiếu", type: "date", defaultValue: ACCOUNTING_TODAY, section: "Chứng từ & đối tượng" },
          { name: "category", label: "Loại thu", type: "select", options: ["Thu tiền khách hàng", "Thu khác"], section: "Chứng từ & đối tượng" },
          { name: "partner", label: "Người nộp / khách hàng", type: "select", options: customers.map((c) => c.name), section: "Chứng từ & đối tượng" },
          { name: "ref", label: "Chứng từ gốc", placeholder: "VD: HĐ-2026-001 / UNC", section: "Chứng từ & đối tượng" },
          { name: "method", label: "Phương thức", type: "select", options: ["Chuyển khoản", "Tiền mặt"], section: "Số tiền & ghi chú" },
          { name: "amount", label: "Số tiền", unit: "đ", placeholder: "VD: 12000000", section: "Số tiền & ghi chú" },
          { name: "note", label: "Diễn giải", type: "textarea", section: "Số tiền & ghi chú" },
        ]}
        confirmLabel="Lập phiếu thu (demo)"
        nextStep="Phiếu thu được ghi vào sổ quỹ và dòng tiền vào (demo)."
      />
      <ActionButton
        label="Lập phiếu chi"
        title="Lập phiếu chi"
        desc="Ghi nhận tiền chi trả nhà cung cấp hoặc chi phí hoạt động."
        fields={[
          { name: "date", label: "Ngày phiếu", type: "date", defaultValue: ACCOUNTING_TODAY, section: "Chứng từ & đối tượng" },
          {
            name: "category",
            label: "Loại chi",
            type: "select",
            options: ["Trả tiền nhà cung cấp", "Chi phí vận chuyển", "Lương văn phòng", "Chi phí khác"],
            section: "Chứng từ & đối tượng",
          },
          { name: "partner", label: "Người nhận", type: "select", options: [...suppliers.map((s) => s.name), "Vận tải Đông Dương", "Bảng lương khối văn phòng"], section: "Chứng từ & đối tượng" },
          { name: "ref", label: "Chứng từ gốc", placeholder: "VD: HĐM-2026-014 / PC", section: "Chứng từ & đối tượng" },
          { name: "method", label: "Phương thức", type: "select", options: ["Chuyển khoản", "Tiền mặt"], section: "Số tiền & ghi chú" },
          { name: "amount", label: "Số tiền", unit: "đ", placeholder: "VD: 8000000", section: "Số tiền & ghi chú" },
          { name: "note", label: "Diễn giải", type: "textarea", section: "Số tiền & ghi chú" },
        ]}
        confirmLabel="Lập phiếu chi (demo)"
        nextStep="Phiếu chi được ghi vào sổ quỹ và dòng tiền ra (demo)."
        variant="default"
      />
    </>
  );
}

export function AccountingOverviewPage() {
  const [mode, setMode] = useState<PeriodMode>("month");
  const [year, setYear] = useState(ACCOUNTING_YEARS[0]);

  const series = useMemo(() => financeSeries(mode, year), [mode, year]);
  const totals = useMemo(() => sumFinanceRows(series), [series]);
  const chartData = useMemo(
    () => series.map((r) => ({ label: r.label, revenue: r.revenue, expense: r.expense, profit: r.netProfit })),
    [series],
  );
  const scopedInvoices = salesInvoicesInScope(mode, year);
  const outputVat = scopedInvoices.reduce((s, r) => s + r.vatAmount, 0);
  const inputVat = purchaseInvoicesInScope(mode, year).reduce((s, r) => s + r.vatAmount, 0);

  const arOpen = openReceivables();
  const apOpen = openPayables();
  const arOverdueCount = arOpen.filter((r) => r.dueDate < ACCOUNTING_TODAY).length;
  const apOverdueCount = apOpen.filter((r) => r.dueDate < ACCOUNTING_TODAY).length;
  const arAging = arAgingSummary();
  const apAging = apAgingSummary();

  const revenue = vndParts(totals.revenue);
  const gross = vndParts(totals.grossProfit);
  const net = vndParts(totals.netProfit);
  const ar = vndParts(totalReceivable);
  const ap = vndParts(totalPayable);
  const outTax = vndParts(outputVat);

  const recentInvoices = useMemo(
    () =>
      [...salesInvoices]
        .filter((inv) => inv.year === ACCOUNTING_YEARS[0])
        .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
        .slice(0, 5),
    [],
  );
  const recentVouchers = useMemo(
    () =>
      [...vouchers]
        .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
        .slice(0, 5),
    [],
  );

  return (
    <div className="dash acc">
      <div className="dash-head">
        <div>
          <h2>Tổng quan kế toán</h2>
          <p>Doanh thu, chi phí, lợi nhuận, thuế GTGT và công nợ theo tháng / quý / năm</p>
        </div>
        <div className="dash-filters">
          <PeriodPicker mode={mode} year={year} onMode={setMode} onYear={setYear} />
        </div>
      </div>

      <div className="dash-kpis">
        <AccKpi
          label="Doanh thu thuần"
          value={revenue.value}
          unit={revenue.unit}
          icon={<TrendingUp size={16} aria-hidden />}
          pill={`Biên gộp ${totals.margin}%`}
          tone="info"
          hint={`${scopeLabel(mode, year)} · ${series.length} kỳ · bấm để xem doanh thu`}
          onClick={() => go("#/ke-toan/doanh-thu")}
        />
        <AccKpi
          label="Lợi nhuận gộp"
          value={gross.value}
          unit={gross.unit}
          icon={<Coins size={16} aria-hidden />}
          pill={`${totals.margin}% DT`}
          tone="info"
          hint="Doanh thu − giá vốn · bấm để xem báo cáo"
          onClick={() => go("#/ke-toan/bao-cao")}
        />
        <AccKpi
          label="Lợi nhuận sau thuế"
          value={net.value}
          unit={net.unit}
          icon={<BadgeDollarSign size={16} aria-hidden />}
          pill={`${totals.netMargin}% DT`}
          tone={totals.netProfit >= 0 ? "success" : "danger"}
          hint="Sau thuế TNDN tạm tính 20% · bấm để xem báo cáo"
          onClick={() => go("#/ke-toan/bao-cao")}
        />
        <AccKpi
          label="Phải thu khách hàng"
          value={ar.value}
          unit={ar.unit}
          icon={<HandCoins size={16} aria-hidden />}
          pill={arOverdueCount > 0 ? `${arOverdueCount} HĐ quá hạn` : "Trong hạn"}
          tone={arOverdueCount > 0 ? "danger" : "success"}
          hint={`${arOpen.length} hóa đơn còn nợ · bấm để xem công nợ`}
          onClick={() => go("#/ke-toan/cong-no")}
        />
        <AccKpi
          label="Phải trả nhà cung cấp"
          value={ap.value}
          unit={ap.unit}
          icon={<Receipt size={16} aria-hidden />}
          pill={apOverdueCount > 0 ? `${apOverdueCount} HĐ quá hạn` : "Trong hạn"}
          tone={apOverdueCount > 0 ? "warning" : "success"}
          hint={`${apOpen.length} hóa đơn còn nợ · bấm để xem công nợ`}
          onClick={() => go("#/ke-toan/cong-no")}
        />
        <AccKpi
          label="Thuế GTGT đầu ra"
          value={outTax.value}
          unit={outTax.unit}
          icon={<Landmark size={16} aria-hidden />}
          pill={`VAT ${Math.round(VAT_SALES * 100)}%`}
          tone="info"
          hint={`Đầu vào ${shortVnd(inputVat)} · phải nộp ${shortVnd(Math.max(0, outputVat - inputVat))} · bấm để xem báo cáo`}
          onClick={() => go("#/ke-toan/bao-cao")}
        />
      </div>

      <div className="dash-grid dash-grid-a">
        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Doanh thu – Chi phí – Lợi nhuận</h3>
              <p>{scopeLabel(mode, year)} · đơn vị: đồng</p>
            </div>
            <FinanceLegend />
          </header>
          <FinanceBars data={chartData} height={274} />
        </section>

        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Công nợ hiện tại</h3>
              <p>Dư nợ theo tuổi nợ đến {formatDateVn(ACCOUNTING_TODAY)}</p>
            </div>
            <button type="button" className="dash-link" onClick={() => go("#/ke-toan/cong-no")}>
              Chi tiết
            </button>
          </header>
          <div className="acc-debt-tiles">
            <div>
              <span>Phải thu khách hàng</span>
              <strong className="tabular">{formatVnd(totalReceivable)}</strong>
              <small>
                {arOpen.length} hóa đơn · quá hạn <b className="tabular">{formatVnd(overdueReceivable)}</b>
              </small>
            </div>
            <div>
              <span>Phải trả nhà cung cấp</span>
              <strong className="tabular">{formatVnd(totalPayable)}</strong>
              <small>
                {apOpen.length} hóa đơn · quá hạn <b className="tabular">{formatVnd(overduePayable)}</b>
              </small>
            </div>
          </div>
          <div className="dash-table-wrap">
            <table className="dash-table acc-static acc-aging-mini">
              <thead>
                <tr>
                  <th>Tuổi nợ</th>
                  <th>Phải thu</th>
                  <th>Phải trả</th>
                </tr>
              </thead>
              <tbody>
                {AGING_BUCKETS.map((b, i) => (
                  <tr key={b.label}>
                    <td>
                      <Badge tone={b.tone}>{b.label}</Badge>
                    </td>
                    <td className="tabular">{arAging[i]?.amount ? formatVnd(arAging[i].amount) : "—"}</td>
                    <td className="tabular">{apAging[i]?.amount ? formatVnd(apAging[i].amount) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="dash-card acc-block">
        <header className="dash-card-head">
          <div>
            <h3>Kết quả kinh doanh theo kỳ</h3>
            <p>
              {scopeBadge(mode, year)} · {scopeLabel(mode, year)}
            </p>
          </div>
          <button type="button" className="dash-link" onClick={() => go("#/ke-toan/bao-cao")}>
            Báo cáo kế toán
          </button>
        </header>
        <div className="dash-table-wrap">
          <table className="dash-table acc-static acc-pl-table">
            <thead>
              <tr>
                <th>Kỳ</th>
                <th>Doanh thu thuần</th>
                <th>Giá vốn</th>
                <th>Lợi nhuận gộp</th>
                <th>CP bán hàng</th>
                <th>CP quản lý</th>
                <th>LN trước thuế</th>
                <th>Thuế TNDN</th>
                <th>LN sau thuế</th>
                <th>Biên gộp</th>
              </tr>
            </thead>
            <tbody>
              {series.map((r) => (
                <tr key={r.key}>
                  <td className="tabular">
                    <b>{r.label}</b>
                  </td>
                  <td className="tabular">{formatVnd(r.revenue)}</td>
                  <td className="tabular">{formatVnd(r.cogs)}</td>
                  <td className="tabular">{formatVnd(r.grossProfit)}</td>
                  <td className="tabular">{formatVnd(r.selling)}</td>
                  <td className="tabular">{formatVnd(r.admin)}</td>
                  <td className="tabular">{formatVnd(r.operatingProfit)}</td>
                  <td className="tabular">{formatVnd(r.tax)}</td>
                  <td className="tabular acc-strong">{formatVnd(r.netProfit)}</td>
                  <td className="tabular">{r.margin}%</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Tổng cộng</td>
                <td className="tabular">{formatVnd(totals.revenue)}</td>
                <td className="tabular">{formatVnd(totals.cogs)}</td>
                <td className="tabular">{formatVnd(totals.grossProfit)}</td>
                <td className="tabular">{formatVnd(totals.selling)}</td>
                <td className="tabular">{formatVnd(totals.admin)}</td>
                <td className="tabular">{formatVnd(totals.operatingProfit)}</td>
                <td className="tabular">{formatVnd(totals.tax)}</td>
                <td className="tabular acc-strong">{formatVnd(totals.netProfit)}</td>
                <td className="tabular">{totals.margin}%</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <div className="dash-grid dash-grid-2">
        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Hóa đơn bán ra gần đây</h3>
              <p>Chứng từ doanh thu mới nhất</p>
            </div>
            <button type="button" className="dash-link" onClick={() => go("#/ke-toan/doanh-thu")}>
              Xem tất cả
            </button>
          </header>
          <div className="dash-table-wrap">
            <table className="dash-table acc-static">
              <thead>
                <tr>
                  <th>Số HĐ</th>
                  <th>Ngày</th>
                  <th>Khách hàng</th>
                  <th>Tổng TT</th>
                  <th>Còn nợ</th>
                  <th>TT</th>
                </tr>
              </thead>
              <tbody>
                {recentInvoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="tabular">{inv.id}</td>
                    <td className="tabular">{formatDateVn(inv.date)}</td>
                    <td>{inv.customerName}</td>
                    <td className="tabular">{formatVnd(inv.total)}</td>
                    <td className="tabular">{inv.remaining ? formatVnd(inv.remaining) : "—"}</td>
                    <td>
                      <Badge tone={inv.statusTone}>{inv.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Phiếu thu / chi gần đây</h3>
              <p>Dòng tiền ghi nhận trên chứng từ</p>
            </div>
            <button type="button" className="dash-link" onClick={() => go("#/ke-toan/chung-tu")}>
              Xem tất cả
            </button>
          </header>
          <div className="dash-table-wrap">
            <table className="dash-table acc-static">
              <thead>
                <tr>
                  <th>Mã phiếu</th>
                  <th>Ngày</th>
                  <th>Loại</th>
                  <th>Đối tượng</th>
                  <th>Số tiền</th>
                </tr>
              </thead>
              <tbody>
                {recentVouchers.map((v) => (
                  <tr key={v.id}>
                    <td className="tabular">{v.id}</td>
                    <td className="tabular">{formatDateVn(v.date)}</td>
                    <td>
                      <Badge tone={v.kind === "receipt" ? "success" : "warning"}>{v.kindLabel}</Badge>
                    </td>
                    <td>{v.partner}</td>
                    <td className="tabular">{formatVnd(v.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <AccNote />
    </div>
  );
}

export function RevenuePage() {
  const [mode, setMode] = useState<PeriodMode>("month");
  const [year, setYear] = useState(ACCOUNTING_YEARS[0]);

  const series = useMemo(() => financeSeries(mode, year), [mode, year]);
  const chartData = useMemo(
    () => series.map((r) => ({ label: r.label, revenue: r.revenue, expense: r.expense, profit: r.netProfit })),
    [series],
  );
  const rows = useMemo(() => salesInvoicesInScope(mode, year), [mode, year]);
  const summary = useMemo(() => salesSummarySeries(mode, year), [mode, year]);
  const byCustomer = useMemo(() => revenueByCustomer(mode, year), [mode, year]);

  const revenue = rows.reduce((s, r) => s + r.netAmount, 0);
  const vat = rows.reduce((s, r) => s + r.vatAmount, 0);
  const gross = rows.reduce((s, r) => s + r.total, 0);
  const paid = rows.reduce((s, r) => s + r.paid, 0);
  const remaining = rows.reduce((s, r) => s + r.remaining, 0);
  const qtyKg = rows.reduce((s, r) => s + r.qtyKg, 0);
  const overdueCount = rows.filter((r) => r.remaining > 0 && r.dueDate < ACCOUNTING_TODAY).length;

  const kRevenue = vndParts(revenue);
  const kTax = vndParts(vat);
  const kPaid = vndParts(paid);
  const kRemain = vndParts(remaining);

  const columns: Column<SalesInvoice>[] = [
    { key: "id", label: "Số hóa đơn" },
    { key: "date", label: "Ngày", render: (r) => <span className="tabular">{formatDateVn(r.date)}</span> },
    { key: "customerName", label: "Khách hàng" },
    { key: "taxCode", label: "MST" },
    { key: "po", label: "PO" },
    { key: "productName", label: "Mặt hàng" },
    { key: "qtyKg", label: "SL (kg)", render: (r) => <span className="tabular">{num(r.qtyKg)}</span> },
    { key: "unitPrice", label: "Đơn giá", render: (r) => <span className="tabular">{formatVnd(r.unitPrice)}</span> },
    { key: "netAmount", label: "Doanh thu", render: (r) => <span className="tabular">{formatVnd(r.netAmount)}</span> },
    { key: "vatAmount", label: "VAT 8%", render: (r) => <span className="tabular">{formatVnd(r.vatAmount)}</span> },
    { key: "total", label: "Tổng thanh toán", render: (r) => <span className="tabular">{formatVnd(r.total)}</span> },
    { key: "paid", label: "Đã thu", render: (r) => <span className="tabular">{formatVnd(r.paid)}</span> },
    { key: "remaining", label: "Còn nợ", render: (r) => <span className="tabular">{formatVnd(r.remaining)}</span> },
    { key: "dueDate", label: "Hạn TT", render: (r) => <span className="tabular">{formatDateVn(r.dueDate)}</span> },
    { key: "status", label: "Trạng thái", render: (r) => <Badge tone={r.statusTone}>{r.status}</Badge> },
  ];

  const statusOptions = Array.from(new Set(rows.map((r) => r.status)));

  return (
    <div className="dash acc">
      <div className="dash-head">
        <div>
          <h2>Doanh thu bán hàng</h2>
          <p>Hóa đơn bán ra, VAT đầu ra và tình trạng thu tiền theo tháng / quý / năm</p>
        </div>
        <div className="dash-filters acc-filters">
          <PeriodPicker mode={mode} year={year} onMode={setMode} onYear={setYear} />
          <A3ActionInvoice />
        </div>
      </div>

      <div className="dash-kpis acc-kpis-4">
        <AccKpi
          label="Doanh thu thuần"
          value={kRevenue.value}
          unit={kRevenue.unit}
          icon={<TrendingUp size={16} aria-hidden />}
          pill={`${rows.length} hóa đơn`}
          tone="info"
          hint={`${num(qtyKg)} kg · ${scopeLabel(mode, year)}`}
        />
        <AccKpi
          label="Thuế GTGT đầu ra"
          value={kTax.value}
          unit={kTax.unit}
          icon={<Landmark size={16} aria-hidden />}
          pill={`VAT ${Math.round(VAT_SALES * 100)}%`}
          tone="warning"
          hint="Hóa đơn bán ra trong kỳ"
        />
        <AccKpi
          label="Đã thu"
          value={kPaid.value}
          unit={kPaid.unit}
          icon={<Wallet size={16} aria-hidden />}
          pill={`${pct(paid, gross)}% tổng TT`}
          tone="success"
          hint="Theo hóa đơn trong kỳ"
        />
        <AccKpi
          label="Còn phải thu"
          value={kRemain.value}
          unit={kRemain.unit}
          icon={<HandCoins size={16} aria-hidden />}
          pill={overdueCount > 0 ? `${overdueCount} HĐ quá hạn` : "Trong hạn"}
          tone={overdueCount > 0 ? "danger" : "success"}
          hint="Dư nợ hóa đơn trong kỳ"
        />
      </div>

      <div className="dash-grid dash-grid-a">
        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Doanh thu &amp; lợi nhuận theo kỳ</h3>
              <p>{scopeLabel(mode, year)} · so sánh doanh thu, chi phí và lợi nhuận sau thuế</p>
            </div>
            <FinanceLegend />
          </header>
          <FinanceBars data={chartData} height={270} />
        </section>

        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Doanh thu theo khách hàng</h3>
              <p>Top khách hàng theo doanh thu thuần</p>
            </div>
          </header>
          <div className="dash-table-wrap">
            <table className="dash-table acc-static">
              <thead>
                <tr>
                  <th>Khách hàng</th>
                  <th>HĐ</th>
                  <th>Doanh thu thuần</th>
                  <th>Tỷ trọng</th>
                </tr>
              </thead>
              <tbody>
                {byCustomer.slice(0, 8).map((c) => (
                  <tr key={c.customerId}>
                    <td>{c.customerName}</td>
                    <td className="tabular">{c.invoices}</td>
                    <td className="tabular">{formatVnd(c.revenue)}</td>
                    <td>
                      <div className="dash-progress">
                        <span className="dash-progress-track">
                          <span style={{ width: `${Math.min(100, c.share)}%`, background: "#2563eb" }} />
                        </span>
                        <b className="tabular">{c.share}%</b>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="dash-card acc-block">
        <header className="dash-card-head">
          <div>
            <h3>Tổng hợp doanh thu theo kỳ</h3>
            <p>
              {scopeBadge(mode, year)} · sản lượng, doanh thu thuần, VAT và công nợ phát sinh
            </p>
          </div>
        </header>
        <div className="dash-table-wrap">
          <table className="dash-table acc-static acc-pl-table">
            <thead>
              <tr>
                <th>Kỳ</th>
                <th>Số HĐ</th>
                <th>Sản lượng (kg)</th>
                <th>Doanh thu thuần</th>
                <th>VAT đầu ra</th>
                <th>Tổng thanh toán</th>
                <th>Đã thu</th>
                <th>Còn phải thu</th>
              </tr>
            </thead>
            <tbody>
              {summary.map((r) => (
                <tr key={r.key}>
                  <td className="tabular">
                    <b>{r.label}</b>
                  </td>
                  <td className="tabular">{r.invoiceCount}</td>
                  <td className="tabular">{num(r.qtyKg)}</td>
                  <td className="tabular">{formatVnd(r.revenue)}</td>
                  <td className="tabular">{formatVnd(r.vat)}</td>
                  <td className="tabular">{formatVnd(r.gross)}</td>
                  <td className="tabular">{formatVnd(r.paid)}</td>
                  <td className="tabular acc-strong">{formatVnd(r.remaining)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Tổng cộng</td>
                <td className="tabular">{rows.length}</td>
                <td className="tabular">{num(qtyKg)}</td>
                <td className="tabular">{formatVnd(revenue)}</td>
                <td className="tabular">{formatVnd(vat)}</td>
                <td className="tabular">{formatVnd(gross)}</td>
                <td className="tabular">{formatVnd(paid)}</td>
                <td className="tabular acc-strong">{formatVnd(remaining)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <div className="acc-table">
        <div className="acc-table-title">
          <div>
            <h3>Hóa đơn bán ra</h3>
            <p>
              {rows.length} hóa đơn trong kỳ · lọc theo quý, trạng thái thanh toán; xuất Excel từ dữ liệu đang lọc
            </p>
          </div>
        </div>
        <DataTable
          key={`${mode}-${year}`}
          rows={rows}
          columns={columns}
          searchKeys={["id", "serial", "customerName", "customerId", "po", "productName", "status", "taxCode"]}
          filters={[
            ...yearFilter<SalesInvoice>(mode, year),
            { key: "quarterLabel", label: "Quý", options: ["Quý 1", "Quý 2", "Quý 3", "Quý 4"] },
            { key: "status", label: "Trạng thái", options: statusOptions },
          ]}
        />
      </div>

      <AccNote />
    </div>
  );
}

export function ExpensesPage() {
  const [mode, setMode] = useState<PeriodMode>("month");
  const [year, setYear] = useState(ACCOUNTING_YEARS[0]);

  const series = useMemo(() => financeSeries(mode, year), [mode, year]);
  const totals = useMemo(() => sumFinanceRows(series), [series]);
  const breakdown = useMemo(() => expenseBreakdown(mode, year), [mode, year]);
  const purchases = useMemo(() => purchaseInvoicesInScope(mode, year), [mode, year]);
  const chartData = useMemo(
    () => series.map((r) => ({ label: r.label, revenue: r.revenue, expense: r.expense, profit: r.netProfit })),
    [series],
  );

  const kExpense = vndParts(totals.expense);
  const kCogs = vndParts(totals.cogs);
  const kSelling = vndParts(totals.selling);
  const kAdmin = vndParts(totals.admin);
  const inputVat = purchases.reduce((s, r) => s + r.vatAmount, 0);

  const columns: Column<PurchaseInvoice>[] = [
    { key: "id", label: "Số HĐ mua" },
    { key: "date", label: "Ngày", render: (r) => <span className="tabular">{formatDateVn(r.date)}</span> },
    { key: "supplierName", label: "Nhà cung cấp" },
    { key: "materialName", label: "Nguyên vật liệu" },
    { key: "qtyKg", label: "SL (kg)", render: (r) => <span className="tabular">{num(r.qtyKg)}</span> },
    { key: "unitPrice", label: "Đơn giá", render: (r) => <span className="tabular">{formatVnd(r.unitPrice)}</span> },
    { key: "netAmount", label: "Tiền hàng", render: (r) => <span className="tabular">{formatVnd(r.netAmount)}</span> },
    { key: "vatAmount", label: "VAT 10%", render: (r) => <span className="tabular">{formatVnd(r.vatAmount)}</span> },
    { key: "total", label: "Tổng thanh toán", render: (r) => <span className="tabular">{formatVnd(r.total)}</span> },
    { key: "paid", label: "Đã trả", render: (r) => <span className="tabular">{formatVnd(r.paid)}</span> },
    { key: "remaining", label: "Còn nợ", render: (r) => <span className="tabular">{formatVnd(r.remaining)}</span> },
    { key: "dueDate", label: "Hạn trả", render: (r) => <span className="tabular">{formatDateVn(r.dueDate)}</span> },
    { key: "status", label: "Trạng thái", render: (r) => <Badge tone={r.statusTone}>{r.status}</Badge> },
  ];
  const statusOptions = Array.from(new Set(purchases.map((r) => r.status)));
  const supplierOptions = Array.from(new Set(purchases.map((r) => r.supplierName)));

  return (
    <div className="dash acc">
      <div className="dash-head">
        <div>
          <h2>Chi phí &amp; nhà cung cấp</h2>
          <p>Giá vốn, chi phí bán hàng, chi phí quản lý và công nợ phải trả theo kỳ</p>
        </div>
        <div className="dash-filters acc-filters">
          <PeriodPicker mode={mode} year={year} onMode={setMode} onYear={setYear} />
          <AddExpenseAction />
        </div>
      </div>

      <div className="dash-kpis acc-kpis-4">
        <AccKpi
          label="Tổng chi phí"
          value={kExpense.value}
          unit={kExpense.unit}
          icon={<Receipt size={16} aria-hidden />}
          pill={`${pct(totals.expense, totals.revenue)}% DT`}
          tone="info"
          hint={scopeLabel(mode, year)}
        />
        <AccKpi
          label="Giá vốn hàng bán"
          value={kCogs.value}
          unit={kCogs.unit}
          icon={<Coins size={16} aria-hidden />}
          pill={`${pct(totals.cogs, totals.revenue)}% DT`}
          tone="warning"
          hint="NVL, nhân công, chi phí xưởng"
        />
        <AccKpi
          label="Chi phí bán hàng"
          value={kSelling.value}
          unit={kSelling.unit}
          icon={<TrendingUp size={16} aria-hidden />}
          pill={`${pct(totals.selling, totals.revenue)}% DT`}
          tone="warning"
          hint="Vận chuyển, marketing"
        />
        <AccKpi
          label="Chi phí quản lý"
          value={kAdmin.value}
          unit={kAdmin.unit}
          icon={<Landmark size={16} aria-hidden />}
          pill={`${pct(totals.admin, totals.revenue)}% DT`}
          tone="warning"
          hint="Lương văn phòng, mặt bằng, khác"
        />
      </div>

      <div className="dash-grid dash-grid-a">
        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Chi phí &amp; lợi nhuận theo kỳ</h3>
              <p>{scopeLabel(mode, year)} · so sánh doanh thu, chi phí và lợi nhuận sau thuế</p>
            </div>
            <FinanceLegend />
          </header>
          <FinanceBars data={chartData} height={280} />
        </section>

        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Cơ cấu chi phí</h3>
              <p>Theo nhóm và khoản mục · tỷ trọng trên doanh thu</p>
            </div>
          </header>
          <div className="dash-table-wrap">
            <table className="dash-table acc-static">
              <thead>
                <tr>
                  <th>Khoản mục</th>
                  <th>Nhóm</th>
                  <th>Số tiền</th>
                  <th>% DT</th>
                </tr>
              </thead>
              <tbody>
                {breakdown.map((r) => (
                  <tr key={`${r.group}-${r.item}`} title={r.note}>
                    <td>{r.item}</td>
                    <td>
                      <Badge tone={r.group === "Giá vốn hàng bán" ? "warning" : r.group === "Chi phí bán hàng" ? "info" : "neutral"}>
                        {r.group}
                      </Badge>
                    </td>
                    <td className="tabular">{formatVnd(r.amount)}</td>
                    <td className="tabular">{r.share}%</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Tổng chi phí</td>
                  <td />
                  <td className="tabular">{formatVnd(totals.expense)}</td>
                  <td className="tabular">{pct(totals.expense, totals.revenue)}%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>

      <div className="acc-table">
        <div className="acc-table-title">
          <div>
            <h3>Hóa đơn mua vào / phải trả nhà cung cấp</h3>
            <p>
              {purchases.length} hóa đơn trong kỳ · VAT đầu vào {formatVnd(inputVat)} (
              {Math.round(VAT_PURCHASE * 100)}%) · công nợ theo hạn thanh toán
            </p>
          </div>
        </div>
        <DataTable
          key={`${mode}-${year}`}
          rows={purchases}
          columns={columns}
          searchKeys={["id", "supplierName", "materialName", "status"]}
          filters={[
            ...yearFilter<PurchaseInvoice>(mode, year),
            { key: "quarterLabel", label: "Quý", options: ["Quý 1", "Quý 2", "Quý 3", "Quý 4"] },
            { key: "supplierName", label: "Nhà cung cấp", options: supplierOptions },
            { key: "status", label: "Trạng thái", options: statusOptions },
          ]}
        />
      </div>

      <AccNote />
    </div>
  );
}

type ArRow = SalesInvoice & { agingLabel: string; agingTone: Tone; overdueDays: number };
type ApRow = PurchaseInvoice & { agingLabel: string; agingTone: Tone; overdueDays: number };

function AgingCard({
  title,
  sub,
  rows,
  total,
}: {
  title: string;
  sub: string;
  rows: ReturnType<typeof agingSummary>;
  total: number;
}) {
  return (
    <section className="dash-card">
      <header className="dash-card-head">
        <div>
          <h3>{title}</h3>
          <p>{sub}</p>
        </div>
        <b className="tabular acc-card-total">{formatVnd(total)}</b>
      </header>
      <div className="dash-table-wrap">
        <table className="dash-table acc-static">
          <thead>
            <tr>
              <th>Nhóm tuổi</th>
              <th>HĐ</th>
              <th>Số tiền</th>
              <th>Tỷ trọng</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.bucket}>
                <td>
                  <Badge tone={r.tone}>{r.bucket}</Badge>
                </td>
                <td className="tabular">{r.count}</td>
                <td className="tabular">{r.amount ? formatVnd(r.amount) : "—"}</td>
                <td>
                  <div className="dash-progress">
                    <span className="dash-progress-track">
                      <span style={{ width: `${Math.min(100, r.share)}%`, background: TONE_BAR[r.tone] ?? TONE_BAR.neutral }} />
                    </span>
                    <b className="tabular">{r.share}%</b>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function AccountingDebtsPage() {
  const [mode, setMode] = useState<PeriodMode>("month");
  const [year, setYear] = useState(ACCOUNTING_YEARS[0]);

  const arRows = useMemo<ArRow[]>(
    () =>
      openReceivables()
        .filter((inv) => inAccountingScope(inv.year, mode, year))
        .map((inv) => {
          const a = agingOf(inv.dueDate);
          return { ...inv, agingLabel: a.bucket, agingTone: a.tone, overdueDays: a.overdueDays };
        })
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [mode, year],
  );
  const apRows = useMemo<ApRow[]>(
    () =>
      openPayables()
        .filter((p) => inAccountingScope(p.year, mode, year))
        .map((p) => {
          const a = agingOf(p.dueDate);
          return { ...p, agingLabel: a.bucket, agingTone: a.tone, overdueDays: a.overdueDays };
        })
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [mode, year],
  );

  const arSummary = useMemo(() => agingSummary(arRows), [arRows]);
  const apSummary = useMemo(() => agingSummary(apRows), [apRows]);
  const arTotal = arRows.reduce((s, r) => s + r.remaining, 0);
  const apTotal = apRows.reduce((s, r) => s + r.remaining, 0);
  const arOverdue = arRows.filter((r) => r.dueDate < ACCOUNTING_TODAY).reduce((s, r) => s + r.remaining, 0);
  const apOverdue = apRows.filter((r) => r.dueDate < ACCOUNTING_TODAY).reduce((s, r) => s + r.remaining, 0);
  const arOverdueCount = arRows.filter((r) => r.dueDate < ACCOUNTING_TODAY).length;
  const apOverdueCount = apRows.filter((r) => r.dueDate < ACCOUNTING_TODAY).length;

  const kAr = vndParts(arTotal);
  const kArOver = vndParts(arOverdue);
  const kAp = vndParts(apTotal);
  const kApOver = vndParts(apOverdue);

  const arColumns: Column<ArRow>[] = [
    { key: "id", label: "Số hóa đơn" },
    { key: "date", label: "Ngày HĐ", render: (r) => <span className="tabular">{formatDateVn(r.date)}</span> },
    { key: "customerName", label: "Khách hàng" },
    { key: "po", label: "PO" },
    { key: "dueDate", label: "Hạn thanh toán", render: (r) => <span className="tabular">{formatDateVn(r.dueDate)}</span> },
    { key: "total", label: "Tổng thanh toán", render: (r) => <span className="tabular">{formatVnd(r.total)}</span> },
    { key: "paid", label: "Đã thu", render: (r) => <span className="tabular">{formatVnd(r.paid)}</span> },
    { key: "remaining", label: "Còn phải thu", render: (r) => <span className="tabular acc-strong">{formatVnd(r.remaining)}</span> },
    {
      key: "agingLabel",
      label: "Tuổi nợ",
      render: (r) => <Badge tone={r.agingTone}>{r.overdueDays > 0 ? `${r.agingLabel} (${r.overdueDays}n)` : r.agingLabel}</Badge>,
    },
    { key: "status", label: "Trạng thái", render: (r) => <Badge tone={r.statusTone}>{r.status}</Badge> },
  ];

  const apColumns: Column<ApRow>[] = [
    { key: "id", label: "Số HĐ mua" },
    { key: "date", label: "Ngày HĐ", render: (r) => <span className="tabular">{formatDateVn(r.date)}</span> },
    { key: "supplierName", label: "Nhà cung cấp" },
    { key: "materialName", label: "Nguyên vật liệu" },
    { key: "dueDate", label: "Hạn thanh toán", render: (r) => <span className="tabular">{formatDateVn(r.dueDate)}</span> },
    { key: "total", label: "Tổng thanh toán", render: (r) => <span className="tabular">{formatVnd(r.total)}</span> },
    { key: "paid", label: "Đã trả", render: (r) => <span className="tabular">{formatVnd(r.paid)}</span> },
    { key: "remaining", label: "Còn phải trả", render: (r) => <span className="tabular acc-strong">{formatVnd(r.remaining)}</span> },
    {
      key: "agingLabel",
      label: "Tuổi nợ",
      render: (r) => <Badge tone={r.agingTone}>{r.overdueDays > 0 ? `${r.agingLabel} (${r.overdueDays}n)` : r.agingLabel}</Badge>,
    },
    { key: "status", label: "Trạng thái", render: (r) => <Badge tone={r.statusTone}>{r.status}</Badge> },
  ];

  const arStatusOptions = Array.from(new Set(arRows.map((r) => r.status)));
  const apStatusOptions = Array.from(new Set(apRows.map((r) => r.status)));
  const agingOptions = AGING_BUCKETS.map((b) => b.label);

  return (
    <div className="dash acc">
      <div className="dash-head">
        <div>
          <h2>Công nợ phải thu &amp; phải trả</h2>
          <p>Tuổi nợ, hạn thanh toán và tình trạng thu / trả theo hóa đơn và nhà cung cấp</p>
        </div>
        <div className="dash-filters acc-filters">
          <PeriodPicker mode={mode} year={year} onMode={setMode} onYear={setYear} />
          <ReceiveMoneyAction />
          <PaySupplierAction />
        </div>
      </div>

      <div className="dash-kpis acc-kpis-4">
        <AccKpi
          label="Tổng phải thu"
          value={kAr.value}
          unit={kAr.unit}
          icon={<HandCoins size={16} aria-hidden />}
          pill={`${arRows.length} hóa đơn`}
          tone="info"
          hint={`Quá hạn ${shortVnd(arOverdue)}`}
        />
        <AccKpi
          label="Quá hạn phải thu"
          value={kArOver.value}
          unit={kArOver.unit}
          icon={<Clock size={16} aria-hidden />}
          pill={arOverdueCount > 0 ? `${arOverdueCount} HĐ` : "Không quá hạn"}
          tone={arOverdueCount > 0 ? "danger" : "success"}
          hint={`Đến ${formatDateVn(ACCOUNTING_TODAY)}`}
        />
        <AccKpi
          label="Tổng phải trả"
          value={kAp.value}
          unit={kAp.unit}
          icon={<Receipt size={16} aria-hidden />}
          pill={`${apRows.length} hóa đơn`}
          tone="warning"
          hint={`Quá hạn ${shortVnd(apOverdue)}`}
        />
        <AccKpi
          label="Quá hạn phải trả"
          value={kApOver.value}
          unit={kApOver.unit}
          icon={<ArrowDownRight size={16} aria-hidden />}
          pill={apOverdueCount > 0 ? `${apOverdueCount} HĐ` : "Không quá hạn"}
          tone={apOverdueCount > 0 ? "warning" : "success"}
          hint={`Đến ${formatDateVn(ACCOUNTING_TODAY)}`}
        />
      </div>

      <div className="dash-grid dash-grid-2">
        <AgingCard
          title="Tuổi nợ phải thu"
          sub="Khách hàng còn nợ theo hạn thanh toán"
          rows={arSummary}
          total={arTotal}
        />
        <AgingCard
          title="Tuổi nợ phải trả"
          sub="Nhà cung cấp còn phải trả theo hạn thanh toán"
          rows={apSummary}
          total={apTotal}
        />
      </div>

      <Tabs.Root defaultValue="ar" className="acc-tabs">
        <Tabs.List className="tabs" aria-label="Công nợ phải thu và phải trả">
          <Tabs.Trigger className="tab" value="ar">
            Phải thu khách hàng ({arRows.length})
          </Tabs.Trigger>
          <Tabs.Trigger className="tab" value="ap">
            Phải trả nhà cung cấp ({apRows.length})
          </Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="ar" className="tab-panel">
          <DataTable
            key={`ar-${mode}-${year}`}
            rows={arRows}
            columns={arColumns}
            searchKeys={["id", "customerName", "po", "status", "agingLabel", "customerId"]}
            filters={[
              ...yearFilter<ArRow>(mode, year),
              { key: "quarterLabel", label: "Quý", options: ["Quý 1", "Quý 2", "Quý 3", "Quý 4"] },
              { key: "agingLabel", label: "Tuổi nợ", options: agingOptions },
              { key: "status", label: "Trạng thái", options: arStatusOptions },
            ]}
          />
        </Tabs.Content>
        <Tabs.Content value="ap" className="tab-panel">
          <DataTable
            key={`ap-${mode}-${year}`}
            rows={apRows}
            columns={apColumns}
            searchKeys={["id", "supplierName", "materialName", "status", "agingLabel"]}
            filters={[
              ...yearFilter<ApRow>(mode, year),
              { key: "quarterLabel", label: "Quý", options: ["Quý 1", "Quý 2", "Quý 3", "Quý 4"] },
              { key: "agingLabel", label: "Tuổi nợ", options: agingOptions },
              { key: "status", label: "Trạng thái", options: apStatusOptions },
            ]}
          />
        </Tabs.Content>
      </Tabs.Root>

      <AccNote />
    </div>
  );
}

export function VoucherPage() {
  const [mode, setMode] = useState<PeriodMode>("month");
  const [year, setYear] = useState(ACCOUNTING_YEARS[0]);

  const rows = useMemo(() => vouchersInScope(mode, year), [mode, year]);
  const summary = useMemo(() => voucherSummarySeries(mode, year), [mode, year]);
  const receipts = summary.reduce((s, r) => s + r.receipts, 0);
  const payments = summary.reduce((s, r) => s + r.payments, 0);
  const net = receipts - payments;
  const receiptCount = rows.filter((r) => r.kind === "receipt").length;
  const paymentCount = rows.filter((r) => r.kind === "payment").length;

  const kReceipts = vndParts(receipts);
  const kPayments = vndParts(payments);
  const kNet = vndParts(net);

  const categories = Array.from(new Set(rows.map((r) => r.category)));
  const columns: Column<AccountingVoucher>[] = [
    { key: "id", label: "Mã phiếu" },
    { key: "date", label: "Ngày", render: (r) => <span className="tabular">{formatDateVn(r.date)}</span> },
    {
      key: "kindLabel",
      label: "Loại",
      render: (r) => <Badge tone={r.kind === "receipt" ? "success" : "warning"}>{r.kindLabel}</Badge>,
    },
    { key: "category", label: "Hạng mục" },
    { key: "partner", label: "Đối tượng" },
    { key: "ref", label: "Chứng từ gốc" },
    { key: "method", label: "Phương thức" },
    {
      key: "amount",
      label: "Số tiền",
      render: (r) => (
        <span className={`tabular ${r.kind === "receipt" ? "acc-up" : "acc-down"}`}>{formatVnd(r.amount)}</span>
      ),
    },
    { key: "createdBy", label: "Người lập" },
    { key: "note", label: "Diễn giải" },
  ];

  return (
    <div className="dash acc">
      <div className="dash-head">
        <div>
          <h2>Phiếu thu / phiếu chi</h2>
          <p>Sổ quỹ theo chứng từ thu chi: thu khách hàng, trả nhà cung cấp và chi phí hoạt động</p>
        </div>
        <div className="dash-filters acc-filters">
          <PeriodPicker mode={mode} year={year} onMode={setMode} onYear={setYear} />
          <CreateVoucherActions />
        </div>
      </div>

      <div className="dash-kpis acc-kpis-4">
        <AccKpi
          label="Tổng thu"
          value={kReceipts.value}
          unit={kReceipts.unit}
          icon={<ArrowUpRight size={16} aria-hidden />}
          pill={`${receiptCount} phiếu thu`}
          tone="success"
          hint={scopeLabel(mode, year)}
        />
        <AccKpi
          label="Tổng chi"
          value={kPayments.value}
          unit={kPayments.unit}
          icon={<ArrowDownRight size={16} aria-hidden />}
          pill={`${paymentCount} phiếu chi`}
          tone="warning"
          hint={scopeLabel(mode, year)}
        />
        <AccKpi
          label="Chênh lệch thu − chi"
          value={kNet.value}
          unit={kNet.unit}
          icon={<Wallet size={16} aria-hidden />}
          pill={net >= 0 ? "Thu > chi" : "Chi > thu"}
          tone={net >= 0 ? "success" : "danger"}
          hint="Dòng tiền ghi nhận trên chứng từ"
        />
        <AccKpi
          label="Số chứng từ"
          value={String(rows.length)}
          unit="phiếu"
          icon={<Receipt size={16} aria-hidden />}
          pill={`${receiptCount} thu · ${paymentCount} chi`}
          tone="info"
          hint="Đã gồm trong kỳ đang chọn"
        />
      </div>

      <section className="dash-card acc-block">
        <header className="dash-card-head">
          <div>
            <h3>Dòng tiền thu – chi theo kỳ</h3>
            <p>
              {scopeBadge(mode, year)} · thu từ khách hàng, trả nhà cung cấp và chi phí hoạt động
            </p>
          </div>
        </header>
        <div className="dash-table-wrap">
          <table className="dash-table acc-static acc-pl-table">
            <thead>
              <tr>
                <th>Kỳ</th>
                <th>Số phiếu</th>
                <th>Tổng thu</th>
                <th>Tổng chi</th>
                <th>Chênh lệch</th>
              </tr>
            </thead>
            <tbody>
              {summary.map((r) => (
                <tr key={r.key}>
                  <td className="tabular">
                    <b>{r.label}</b>
                  </td>
                  <td className="tabular">{r.count}</td>
                  <td className="tabular acc-up">{formatVnd(r.receipts)}</td>
                  <td className="tabular acc-down">{formatVnd(r.payments)}</td>
                  <td className={`tabular ${r.net >= 0 ? "acc-up" : "acc-down"}`}>{formatVnd(r.net)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Tổng cộng</td>
                <td className="tabular">{rows.length}</td>
                <td className="tabular acc-up">{formatVnd(receipts)}</td>
                <td className="tabular acc-down">{formatVnd(payments)}</td>
                <td className={`tabular ${net >= 0 ? "acc-up" : "acc-down"}`}>{formatVnd(net)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <div className="acc-table">
        <div className="acc-table-title">
          <div>
            <h3>Chứng từ thu / chi</h3>
            <p>{rows.length} phiếu trong kỳ · lọc theo loại, phương thức, hạng mục; xuất Excel từ dữ liệu đang lọc</p>
          </div>
        </div>
        <DataTable
          key={`${mode}-${year}`}
          rows={rows}
          columns={columns}
          searchKeys={["id", "partner", "ref", "category", "note", "createdBy"]}
          filters={[
            ...yearFilter<AccountingVoucher>(mode, year),
            { key: "quarterLabel", label: "Quý", options: ["Quý 1", "Quý 2", "Quý 3", "Quý 4"] },
            { key: "kindLabel", label: "Loại", options: ["Phiếu thu", "Phiếu chi"] },
            { key: "method", label: "Phương thức", options: ["Chuyển khoản", "Tiền mặt"] },
            { key: "category", label: "Hạng mục", options: categories },
          ]}
        />
      </div>

      <AccNote />
    </div>
  );
}

export function AccountingReportPage() {
  const [mode, setMode] = useState<PeriodMode>("month");
  const [year, setYear] = useState(ACCOUNTING_YEARS[0]);

  const series = useMemo(() => financeSeries(mode, year), [mode, year]);
  const totals = useMemo(() => sumFinanceRows(series), [series]);
  const vatRows = useMemo(() => vatSummarySeries(mode, year), [mode, year]);
  const chartData = useMemo(
    () => series.map((r) => ({ label: r.label, revenue: r.revenue, expense: r.expense, profit: r.netProfit })),
    [series],
  );

  const outputVat = vatRows.reduce((s, r) => s + r.outputVat, 0);
  const inputVat = vatRows.reduce((s, r) => s + r.inputVat, 0);
  const payableVat = vatRows.reduce((s, r) => s + r.payable, 0);

  const kRevenue = vndParts(totals.revenue);
  const kExpense = vndParts(totals.expense);
  const kNet = vndParts(totals.netProfit);
  const kVat = vndParts(payableVat);

  const plColumns: Column<(typeof series)[number]>[] = [
    { key: "label", label: "Kỳ" },
    { key: "revenue", label: "Doanh thu thuần", render: (r) => <span className="tabular">{formatVnd(r.revenue)}</span> },
    { key: "cogs", label: "Giá vốn hàng bán", render: (r) => <span className="tabular">{formatVnd(r.cogs)}</span> },
    { key: "grossProfit", label: "Lợi nhuận gộp", render: (r) => <span className="tabular">{formatVnd(r.grossProfit)}</span> },
    { key: "selling", label: "Chi phí bán hàng", render: (r) => <span className="tabular">{formatVnd(r.selling)}</span> },
    { key: "admin", label: "Chi phí quản lý", render: (r) => <span className="tabular">{formatVnd(r.admin)}</span> },
    {
      key: "operatingProfit",
      label: "LN trước thuế",
      render: (r) => <span className="tabular">{formatVnd(r.operatingProfit)}</span>,
    },
    { key: "tax", label: "Thuế TNDN tạm tính", render: (r) => <span className="tabular">{formatVnd(r.tax)}</span> },
    {
      key: "netProfit",
      label: "LN sau thuế",
      render: (r) => <span className="tabular acc-strong">{formatVnd(r.netProfit)}</span>,
    },
    { key: "margin", label: "Biên gộp", render: (r) => <span className="tabular">{r.margin}%</span> },
  ];

  const vatColumns: Column<VatSummaryRow>[] = [
    { key: "label", label: "Kỳ" },
    { key: "revenue", label: "Doanh thu chịu thuế", render: (r) => <span className="tabular">{formatVnd(r.revenue)}</span> },
    { key: "outputVat", label: "VAT đầu ra (bán ra)", render: (r) => <span className="tabular">{formatVnd(r.outputVat)}</span> },
    { key: "purchaseNet", label: "Giá trị mua vào (net)", render: (r) => <span className="tabular">{formatVnd(r.purchaseNet)}</span> },
    { key: "inputVat", label: "VAT đầu vào (mua vào)", render: (r) => <span className="tabular">{formatVnd(r.inputVat)}</span> },
    {
      key: "payable",
      label: "VAT phải nộp tạm tính",
      render: (r) => <span className="tabular acc-strong">{formatVnd(r.payable)}</span>,
    },
  ];

  return (
    <div className="dash acc">
      <div className="dash-head">
        <div>
          <h2>Báo cáo kế toán</h2>
          <p>Kết quả kinh doanh và thuế GTGT theo tháng / quý / năm — kế toán quản trị nội bộ</p>
        </div>
        <div className="dash-filters acc-filters">
          <PeriodPicker mode={mode} year={year} onMode={setMode} onYear={setYear} />
          <ActionButton
            label="Kết xuất báo cáo"
            title="Kết xuất báo cáo kế toán"
            desc="Xuất báo cáo kết quả kinh doanh và tổng hợp VAT theo kỳ đang chọn."
            fields={[
              { name: "report", label: "Báo cáo", type: "select", options: ["Kết quả kinh doanh", "Tổng hợp VAT", "Công nợ phải thu / phải trả", "Sổ quỹ thu chi"], section: "Phạm vi báo cáo" },
              { name: "period", label: "Kỳ", type: "select", options: ["Tháng", "Quý", "Năm"], section: "Phạm vi báo cáo" },
              { name: "year", label: "Năm", type: "select", options: ACCOUNTING_YEARS, section: "Phạm vi báo cáo" },
              { name: "format", label: "Định dạng", type: "select", options: ["Excel (CSV)", "PDF"], section: "Định dạng & ghi chú" },
            ]}
            confirmLabel="Kết xuất (demo)"
            note="Bản kết xuất demo theo kỳ đang chọn; chưa tạo tệp từ backend."
            nextStep="Tệp kết xuất sẽ theo mẫu báo cáo kế toán quản trị nội bộ (demo)."
            variant="default"
          />
        </div>
      </div>

      <div className="dash-kpis acc-kpis-4">
        <AccKpi
          label="Doanh thu thuần"
          value={kRevenue.value}
          unit={kRevenue.unit}
          icon={<TrendingUp size={16} aria-hidden />}
          pill={`Biên gộp ${totals.margin}%`}
          tone="info"
          hint={`${scopeLabel(mode, year)} · bấm để xem doanh thu`}
          onClick={() => go("#/ke-toan/doanh-thu")}
        />
        <AccKpi
          label="Tổng chi phí"
          value={kExpense.value}
          unit={kExpense.unit}
          icon={<Receipt size={16} aria-hidden />}
          pill={`${pct(totals.expense, totals.revenue)}% DT`}
          tone="warning"
          hint="Giá vốn + bán hàng + quản lý · bấm để xem chi phí"
          onClick={() => go("#/ke-toan/chi-phi")}
        />
        <AccKpi
          label="Lợi nhuận sau thuế"
          value={kNet.value}
          unit={kNet.unit}
          icon={<BadgeDollarSign size={16} aria-hidden />}
          pill={`${totals.netMargin}% DT`}
          tone={totals.netProfit >= 0 ? "success" : "danger"}
          hint="Thuế TNDN tạm tính 20%"
        />
        <AccKpi
          label="VAT phải nộp tạm tính"
          value={kVat.value}
          unit={kVat.unit}
          icon={<Landmark size={16} aria-hidden />}
          pill="Đầu ra − đầu vào"
          tone="info"
          hint={`Đầu ra ${shortVnd(outputVat)} · vào ${shortVnd(inputVat)} · xem bảng VAT bên dưới`}
        />
      </div>

      <section className="dash-card acc-block">
        <header className="dash-card-head">
          <div>
            <h3>Doanh thu – Chi phí – Lợi nhuận</h3>
            <p>
              {scopeLabel(mode, year)} · {series.length} kỳ
            </p>
          </div>
          <FinanceLegend />
        </header>
        <FinanceBars data={chartData} height={286} />
      </section>

      <div className="acc-table">
        <div className="acc-table-title">
          <div>
            <h3>Báo cáo kết quả kinh doanh</h3>
            <p>Doanh thu thuần, giá vốn, chi phí hoạt động, thuế TNDN tạm tính và lợi nhuận sau thuế theo kỳ</p>
          </div>
        </div>
        <DataTable
          key={`pl-${mode}-${year}`}
          rows={series}
          columns={plColumns}
          searchKeys={["label"]}
        />
      </div>

      <div className="acc-table">
        <div className="acc-table-title">
          <div>
            <h3>Thuế GTGT đầu ra – đầu vào</h3>
            <p>
              VAT bán ra {Math.round(VAT_SALES * 100)}% trên hóa đơn bán, VAT mua vào {Math.round(VAT_PURCHASE * 100)}%
              trên hóa đơn mua; số phải nộp chỉ là ước tính quản trị nội bộ
            </p>
          </div>
        </div>
        <DataTable
          key={`vat-${mode}-${year}`}
          rows={vatRows}
          columns={vatColumns}
          searchKeys={["label"]}
        />
      </div>

      <AccNote />
    </div>
  );
}
