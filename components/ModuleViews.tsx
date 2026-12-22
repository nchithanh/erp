"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { Check, Minus } from "lucide-react";
import { useState } from "react";
import { ActionButton, formatViNumber, parseViNumber } from "./ActionDialog";
import { Badge } from "./Badge";
import { DataTable } from "./DataTable";
import { HandoffCard } from "./Handoff";
import { EmptyState, KpiStrip, MiniTable, PageHeader, SectionHeader } from "./ui";
import { go } from "@/lib/hash";
import { handoffForPo } from "@/lib/handoff";
import { NAV, navForRole } from "@/lib/nav";
import {
  WAREHOUSE_LABEL,
  lotsForMaterials,
  lotsForProduct,
  materialStock,
  pct,
  relatedMaterials,
  relatedSuppliers,
  tpLotsForOrderItem,
} from "@/lib/relations";
import { ROLES } from "@/lib/roles";
import {
  DEMO_TODAY,
  MACHINE_OEE,
  STAGE_PERFORMANCE,
  STAGE_LABEL,
  auditLogs,
  customerCredit,
  customerName,
  customers,
  dataEntries,
  debts,
  defects,
  deliveryRecords,
  designs,
  documents,
  formatVnd,
  lots,
  machineName,
  machineParamPlaceholders,
  machines,
  materialSpec,
  materials,
  notices,
  orderItemsList,
  orderProductIds,
  orderProductsFull,
  orderProductsLabel,
  orders,
  productName,
  products,
  productUnitPrice,
  purchases,
  qcRecords,
  quotes,
  staff,
  supplierDeliveries,
  suppliers,
  tasks,
  warehouseMoves,
  workflowForPo,
  workOrders,
} from "@/lib/seed";
import type { Lot, StageId, Tone } from "@/lib/types";

function Head({
  title,
  desc,
  detail,
  actions,
}: {
  title: string;
  desc: string;
  detail?: boolean;
  actions?: React.ReactNode;
}) {
  return <PageHeader title={title} desc={desc} detail={detail} actions={actions} />;
}

const STAGE_OPTIONS = ["Thổi", "Chia cuộn / Xếp", "In (nếu có)", "Cắt"];

function fmtNum(n: number) {
  return n.toLocaleString("vi-VN");
}

function fmtDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

function orderDueState(o: { status: string; dueTone: string }): { label: string; tone: Tone } {
  if (o.status === "Đã giao") return { label: "Đã giao", tone: "success" };
  if (o.status === "Trễ hạn" || o.dueTone === "danger") return { label: "Quá hạn", tone: "danger" };
  if (o.dueTone === "warning") return { label: "Sắp đến hạn", tone: "warning" };
  return { label: "Còn hạn", tone: "neutral" };
}

function orderCustomerName(po: string) {
  const order = orders.find((o) => o.id === po);
  return order ? customerName(order.customerId) : "—";
}

function orderProductsExport(order: (typeof orders)[number]) {
  return orderItemsList(order)
    .map((item) => `${item.id} · ${item.productId} · ${productName(item.productId)} · ${formatViNumber(item.qtyKg)} kg`)
    .join("; ");
}

function materialLabel(sku: string) {
  const mat = materials.find((m) => m.id === sku);
  return mat ? `${mat.id} · ${mat.name}` : sku;
}

const TASK_LEVEL: Record<string, string> = {
  danger: "Khẩn",
  warning: "Ưu tiên",
  info: "Theo dõi",
  neutral: "Thường",
};

const LSX_STAGE_VALUE: Record<string, StageId> = {
  "Thổi": "thoi",
  "Chia cuộn / Xếp": "chia-cuon",
  "In (nếu có)": "in",
  "Cắt": "cat",
};

function stagesForPo(po: string) {
  const order = orders.find((o) => o.id === po);
  const hasPrint = order
    ? orderProductIds(order).some((id) => products.find((p) => p.id === id)?.print)
    : true;
  const stages = ["Thổi", "Chia cuộn / Xếp"];
  if (hasPrint) stages.push("In (nếu có)");
  stages.push("Cắt");
  return stages;
}

function CreateLsxAction() {
  return (
    <ActionButton
      label="Tạo lệnh sản xuất"
      title="Tạo lệnh sản xuất"
      desc="Lệnh theo PO và từng công đoạn. Sản lượng có thể chia nhỏ cuốn chiếu theo kế hoạch."
      fields={[
        {
          name: "po",
          label: "PO",
          type: "select",
          section: "Lệnh & công đoạn",
          options: orders
            .filter((o) => o.status !== "Đã giao")
            .map((o) => ({
              value: o.id,
              label: `${o.id} · ${customerName(o.customerId)} · ${orderProductsLabel(o)}`,
            })),
        },
        {
          name: "stage",
          label: "Công đoạn",
          type: "select",
          section: "Lệnh & công đoạn",
          options: (v) => stagesForPo(v.po),
          dependsOn: ["po"],
          hint: "Công đoạn In chỉ hiện khi có ít nhất một mặt hàng của PO yêu cầu in.",
        },
        {
          name: "machine",
          label: "Máy",
          type: "select",
          section: "Máy & sản lượng",
          options: (v) => {
            const stageId = LSX_STAGE_VALUE[v.stage];
            const list = machines.filter((m) => m.stage === stageId);
            return list.map((m) => ({ value: m.id, label: `${m.id} · ${m.name} · ${m.status}` }));
          },
          dependsOn: ["stage"],
          hint: "Chỉ hiện máy thuộc công đoạn đã chọn.",
        },
        {
          name: "planKg",
          label: "Sản lượng kế hoạch",
          unit: "kg",
          section: "Máy & sản lượng",
          placeholder: (v) => {
            const o = orders.find((x) => x.id === v.po);
            return o ? `VD ${fmtNum(o.qtyKg)} kg theo PO` : "Nhập sản lượng kế hoạch";
          },
          hint: (v) => {
            const o = orders.find((x) => x.id === v.po);
            const existing = workOrders.filter((w) => w.po === v.po && w.stage === LSX_STAGE_VALUE[v.stage]).length;
            const poText = o ? `Tổng SL theo PO: ${fmtNum(o.qtyKg)} kg. ` : "";
            return `${poText}${existing > 0 ? `Đã có ${existing} lệnh cùng PO/công đoạn — vẫn có thể tách thêm nếu cần.` : "Có thể tách nhiều lệnh cuốn chiếu."}`;
          },
        },
        { name: "shift", label: "Ca", type: "select", section: "Máy & sản lượng", options: ["Ca 1", "Ca 2"] },
      ]}
      validate={(v) => {
        const errs: Record<string, string> = {};
        const plan = parseViNumber(v.planKg);
        if (v.planKg && (plan === null || plan <= 0)) errs.planKg = "Sản lượng kế hoạch phải là số lớn hơn 0 kg.";
        const machine = machines.find((m) => m.id === v.machine);
        const stageId = LSX_STAGE_VALUE[v.stage];
        if (machine && stageId && machine.stage !== stageId) {
          errs.machine = `Máy ${machine.name} không thuộc công đoạn ${v.stage}.`;
        }
        return errs;
      }}
      summary={(v) => {
        const po = orders.find((o) => o.id === v.po);
        if (!po) return null;
        const poProducts = orderProductIds(po)
          .map((id) => products.find((p) => p.id === id))
          .filter((p): p is (typeof products)[number] => Boolean(p));
        const print = poProducts.some((p) => p.print);
        const plan = parseViNumber(v.planKg);
        const over = plan !== null && plan > po.qtyKg;
        return (
          <>
            <div className="summary-row">
              <span>Mặt hàng / in ấn</span>
              <strong>{poProducts.length > 0 ? `${orderProductsLabel(po)} · ${print ? "có in" : "không in"}` : "—"}</strong>
            </div>
            <div className="summary-row">
              <span>Kế hoạch / SL theo PO</span>
              <span className={over ? "summary-warn" : undefined}>
                {plan !== null ? `${formatViNumber(plan)} kg` : "—"} / {formatViNumber(po.qtyKg)} kg
              </span>
            </div>
            {poProducts.length > 0 && !print ? (
              <div className="summary-warn">Các mặt hàng của PO không in — không tạo lệnh công đoạn In.</div>
            ) : null}
            {over ? (
              <div className="summary-warn">Sản lượng kế hoạch vượt sản lượng PO — kiểm tra lại nếu không phải chia bù.</div>
            ) : null}
          </>
        );
      }}
      nextStep="Lệnh xuất hiện theo PO/công đoạn; xưởng cập nhật sản lượng thực tế khi chạy."
    />
  );
}

const WAREHOUSE_MOVE_TYPES = ["Nhập NVL", "Xuất SX", "Chuyển BTP", "Nhập TP", "Trả hàng khách", "Phế phẩm / phế liệu"];
const NEW_LOT_VALUE = "__NEW__";

function CreateWarehouseMoveAction() {
  return (
    <ActionButton
      label="Tạo phiếu kho"
      title="Tạo phiếu nhập / xuất / chuyển kho"
      desc="Ghi nhận chứng từ cho NVL, BTP, thành phẩm, hàng khách trả về hoặc phế phẩm."
      fields={[
        {
          name: "type",
          label: "Loại phiếu",
          type: "select",
          section: "Chứng từ & hàng hóa",
          options: WAREHOUSE_MOVE_TYPES,
        },
        {
          name: "sku",
          label: "Mã hàng / NVL",
          type: "select",
          section: "Chứng từ & hàng hóa",
          defaultValue: "",
          placeholder: "Chọn mã hàng / NVL…",
          options: (v) => {
            const isNvl = v.type === "Nhập NVL" || v.type === "Xuất SX";
            return isNvl
              ? materials.map((m) => ({ value: m.id, label: `${m.id} · ${m.name} (${m.unit})` }))
              : products.map((p) => ({ value: p.id, label: `${p.id} · ${p.name}` }));
          },
          dependsOn: ["type"],
          hint: "Danh mục đổi theo loại phiếu: NVL cho Nhập NVL / Xuất SX, thành phẩm / BTP cho các loại còn lại.",
        },
        {
          name: "lot",
          label: "Mã lô",
          type: "select",
          section: "Chứng từ & hàng hóa",
          defaultValue: "",
          placeholder: (v) => (v.sku ? "Chọn lô…" : "Chọn mã hàng trước"),
          options: (v) => {
            if (!v.sku) return [];
            const list = lots
              .filter((l) => l.sku === v.sku)
              .map((l) => ({
                value: l.id,
                label: `${l.id} · ${formatViNumber(l.qty)} ${l.unit} · ${l.status} (${WAREHOUSE_LABEL[l.warehouse]})`,
              }));
            if (v.type === "Nhập NVL" || v.type === "Nhập TP") {
              list.push({ value: NEW_LOT_VALUE, label: "Lô mới theo chứng từ — cấp mã khi lưu" });
            }
            return list;
          },
          dependsOn: ["type", "sku"],
          hint: "Chọn lô có sẵn để giữ truy xuất; chỉ dùng lô mới khi hàng chưa có mã lô.",
        },
        {
          name: "qty",
          label: "Số lượng",
          unit: "kg",
          section: "Số lượng & ghi chú",
          hint: "Đơn vị theo chứng từ: kg. Không nhập số âm.",
        },
        { name: "note", label: "Ghi chú / số chứng từ", type: "textarea", section: "Số lượng & ghi chú" },
      ]}
      validate={(v) => {
        const errs: Record<string, string> = {};
        const qty = parseViNumber(v.qty);
        if (v.qty && (qty === null || qty <= 0)) errs.qty = "Số lượng phải là số lớn hơn 0 kg.";
        const isIssue = v.type === "Xuất SX" || v.type === "Chuyển BTP";
        if (isIssue && qty !== null && qty > 0 && v.lot && v.lot !== NEW_LOT_VALUE) {
          const lot = lots.find((l) => l.id === v.lot);
          if (lot && qty > lot.qty) {
            errs.qty = `Vượt tồn lô ${lot.id} hiện có (${formatViNumber(lot.qty)} ${lot.unit}).`;
          }
        }
        return errs;
      }}
      summary={(v) => {
        const qty = parseViNumber(v.qty);
        if (!v.sku && !v.lot && qty === null) return null;
        const lot = v.lot && v.lot !== NEW_LOT_VALUE ? lots.find((l) => l.id === v.lot) : undefined;
        const isIssue = v.type === "Xuất SX" || v.type === "Chuyển BTP";
        const over = isIssue && lot && qty !== null && qty > lot.qty;
        return (
          <>
            <div className="summary-row">
              <span>Phiếu</span>
              <strong>
                {v.type} · {v.sku || "—"}
              </strong>
            </div>
            <div className="summary-row">
              <span>Lô</span>
              <span>
                {v.lot === NEW_LOT_VALUE
                  ? "Lô mới theo chứng từ"
                  : lot
                    ? `${lot.id} · tồn ${formatViNumber(lot.qty)} ${lot.unit} · ${lot.status}`
                    : "—"}
              </span>
            </div>
            <div className="summary-row">
              <span>Số lượng</span>
              <span className={over ? "summary-error" : undefined}>
                {qty !== null ? `${formatViNumber(qty)} kg` : "—"}
                {isIssue && lot ? ` / tồn lô ${formatViNumber(lot.qty)} ${lot.unit}` : ""}
              </span>
            </div>
            {over ? <div className="summary-error">Số lượng vượt tồn lô — không thể xuất/chuyển quá số đang có.</div> : null}
          </>
        );
      }}
      nextStep="Phiếu cập nhật tồn theo lô; hàng khách trả về và phế phẩm tách riêng khỏi tồn dùng sản xuất."
    />
  );
}

export function NoticesPage() {
  return (
    <>
      <Head
        title="Thông báo"
        desc="Công đoạn trước hoàn thành hoặc phát sinh vấn đề."
        actions={
          <ActionButton
            label="Tạo thông báo"
            fields={[
              { name: "title", label: "Tiêu đề" },
              {
                name: "dept",
                label: "Bộ phận",
                type: "select",
                options: ["Kinh doanh", "Thiết kế", "Nhập liệu", "Kế hoạch", "Sản xuất", "QC", "Kho", "Mua hàng"],
              },
              { name: "tone", label: "Mức", type: "select", options: ["info", "warning", "danger"] },
              { name: "body", label: "Nội dung", type: "textarea" },
            ]}
          />
        }
      />
      <div className="panel">
        <ul className="timeline">
          {notices.map((n) => (
            <li key={n.id}>
              <span className={`dot ${n.tone}`} />
              <div>
                <b>{n.title}</b>
                <div style={{ color: "var(--erp-muted)" }}>{n.dept}</div>
              </div>
              <span>{n.time}</span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function TasksTable() {
  return (
    <DataTable
      rows={tasks as unknown as Record<string, unknown>[]}
      searchKeys={["id", "title", "owner", "due"]}
      filters={[
        {
          key: "owner",
          label: "Phụ trách",
          options: [...new Set(tasks.map((t) => t.owner))],
        },
        {
          key: "tone",
          label: "Mức ưu tiên",
          options: ["danger", "warning", "info", "neutral"].map((v) => ({ value: v, label: TASK_LEVEL[v] })),
        },
      ]}
      columns={[
        { key: "id", label: "Mã" },
        { key: "title", label: "Việc", priority: "secondary" },
        { key: "owner", label: "Phụ trách", priority: "secondary" },
        { key: "due", label: "Hạn", priority: "secondary" },
        {
          key: "tone",
          label: "Mức",
          priority: "primary",
          render: (r) => <Badge tone={r.tone as Tone}>{TASK_LEVEL[String(r.tone)] ?? String(r.tone)}</Badge>,
        },
      ]}
      storageKey="tasks"
      exportName="cong-viec"
      onRow={(r) => go(String(r.href))}
    />
  );
}

export function TasksPage() {
  return (
    <>
      <Head
        title="Công việc cần xử lý"
        desc="Việc gắn trách nhiệm bộ phận — bấm để mở đúng màn hình."
        actions={
          <ActionButton
            label="Giao việc mới"
            nextStep="Việc hiển thị trên bảng công việc và có thể bấm để mở màn hình liên quan."
            fields={[
              { name: "title", label: "Việc cần làm", section: "Nội dung công việc" },
              { name: "owner", label: "Phụ trách", section: "Nội dung công việc" },
              { name: "due", label: "Hạn", section: "Phân loại", placeholder: "VD: Hôm nay, Ca 1, 22/12" },
              { name: "tone", label: "Mức ưu tiên", type: "select", section: "Phân loại", options: [
                { value: "danger", label: "Khẩn" },
                { value: "warning", label: "Ưu tiên" },
                { value: "info", label: "Theo dõi" },
                { value: "neutral", label: "Thường" },
              ] },
            ]}
          />
        }
      />
      <TasksTable />
    </>
  );
}

export function CustomersPage() {
  return (
    <>
      <Head
        title="Khách hàng"
        desc="Hồ sơ tập trung, hạn chế trùng giữa nhân viên kinh doanh. Lịch sử đơn, báo giá, giao hàng và công nợ gắn về hồ sơ."
        actions={
          <ActionButton
            label="Thêm khách hàng"
            fields={[
              { name: "name", label: "Tên khách hàng" },
              { name: "group", label: "Nhóm", type: "select", options: ["Bao bì thực phẩm", "Bán lẻ", "Công nghiệp", "Nông sản"] },
              { name: "contact", label: "Người liên hệ" },
              { name: "phone", label: "Điện thoại" },
              { name: "city", label: "Khu vực" },
            ]}
          />
        }
      />
      <KpiStrip
        items={[
          { label: "Tổng khách", value: customers.length },
          { label: "Nhóm hàng", value: new Set(customers.map((c) => c.group)).size },
          { label: "Khu vực", value: new Set(customers.map((c) => c.city)).size },
          { label: "PO đang mở", value: orders.filter((o) => o.status !== "Đã giao").length, onClick: () => go("#/don-hang") },
        ]}
      />
      <DataTable
        rows={customers as unknown as Record<string, unknown>[]}
        searchKeys={["id", "name", "city", "contact", "phone"]}
        filters={[
          { key: "group", label: "Nhóm khách", options: [...new Set(customers.map((c) => c.group))] },
          { key: "city", label: "Khu vực", options: [...new Set(customers.map((c) => c.city))] },
        ]}
        columns={[
          { key: "id", label: "Mã" },
          { key: "name", label: "Tên" },
          { key: "group", label: "Nhóm" },
          { key: "contact", label: "Liên hệ" },
          { key: "phone", label: "Điện thoại" },
          { key: "city", label: "Khu vực" },
        ]}
        storageKey="customers"
        exportName="khach-hang"
        onRow={(r) => go(`#/khach-hang/${r.id}`)}
      />
    </>
  );
}

export function CustomerDetail({ id }: { id: string }) {
  const c = customers.find((x) => x.id === id);
  if (!c) return <div className="empty">Không thấy khách {id}.</div>;
  const pos = orders.filter((o) => o.customerId === id);
  const paid = pos.filter((o) => o.status === "Đã giao").length;
  const open = pos.filter((o) => o.status !== "Đã giao").length;
  const poIds = new Set(pos.map((o) => o.id));
  const cQuotes = quotes.filter((q) => q.customerId === id);
  const cDebts = debts.filter((d) => d.customerId === id);
  const cDesigns = designs.filter((d) => poIds.has(d.po));
  const credit = customerCredit(id);
  const productCounts = new Map<string, number>();
  for (const o of pos) for (const it of orderItemsList(o)) productCounts.set(it.productId, (productCounts.get(it.productId) ?? 0) + 1);
  const frequentProducts = [...productCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([pid]) => productName(pid))
    .join(", ");

  return (
    <>
      <div className="panel vantus-card record-card">
        <div className="record-top">
          <div className="record-main">
            <span className="record-eyebrow">Hồ sơ khách hàng</span>
            <div className="record-title">
              <span>{c.name}</span>
              <Badge tone="neutral">{c.group}</Badge>
            </div>
            <p className="record-sub">
              {c.id} · {c.city} · Liên hệ {c.contact}
            </p>
          </div>
          <div className="record-actions">
            <ActionButton
              label="Tạo báo giá"
              variant="default"
              title="Tạo báo giá cho khách"
              desc="Báo giá chuyển thành PO sau khi khách xác nhận. Đơn giá theo bảng giá hiện hành."
              fields={[
                { name: "product", label: "Mặt hàng", type: "select", options: products.map((p) => `${p.id} · ${p.name}`) },
                { name: "qty", label: "Sản lượng dự kiến (kg)" },
                { name: "due", label: "Hiệu lực đến", type: "date" },
                { name: "note", label: "Ghi chú", type: "textarea" },
              ]}
            />
            <ActionButton
              label="Cập nhật hồ sơ"
              title="Cập nhật hồ sơ khách hàng"
              fields={[
                { name: "contact", label: "Người liên hệ", defaultValue: c.contact },
                { name: "phone", label: "Điện thoại", defaultValue: c.phone },
                { name: "email", label: "Email", defaultValue: c.email },
                { name: "taxCode", label: "Mã số thuế", defaultValue: c.taxCode },
                { name: "address", label: "Địa chỉ giao hàng", defaultValue: c.address },
                { name: "city", label: "Khu vực", defaultValue: c.city },
                { name: "note", label: "Ghi chú", type: "textarea" },
              ]}
            />
          </div>
        </div>
        <dl className="record-meta">
          <div>
            <dt>Liên hệ</dt>
            <dd>{c.contact}</dd>
          </div>
          <div>
            <dt>Điện thoại</dt>
            <dd className="tabular">{c.phone}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{c.email}</dd>
          </div>
          <div>
            <dt>Mã số thuế</dt>
            <dd className="tabular">{c.taxCode}</dd>
          </div>
          <div>
            <dt>Khu vực</dt>
            <dd>{c.city}</dd>
          </div>
          <div>
            <dt>Nhóm khách</dt>
            <dd>{c.group}</dd>
          </div>
          <div>
            <dt>PO đang mở</dt>
            <dd className="tabular">{open}</dd>
          </div>
          <div>
            <dt>Báo giá</dt>
            <dd className="tabular">{cQuotes.length}</dd>
          </div>
        </dl>
      </div>
      <KpiStrip
        items={[
          { label: "Tổng PO", value: pos.length },
          { label: "Đang mở", value: open, tone: "warning" },
          { label: "Đã giao", value: paid, tone: "success" },
          {
            label: "Tổng sản lượng",
            value: `${pos.reduce((s, o) => s + o.qtyKg, 0)} kg`,
            hint: "Theo PO minh họa",
          },
        ]}
      />
      <div className="panel vantus-card detail-tabs-card">
        <Tabs.Root defaultValue="overview">
          <Tabs.List className="tabs" aria-label="Thông tin khách hàng">
            <Tabs.Trigger className="tab" value="overview">
              Tổng quan
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="orders">
              Đơn hàng ({pos.length})
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="quotes">
              Báo giá ({cQuotes.length})
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="debts">
              Công nợ ({cDebts.length})
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="designs">
              Thiết kế &amp; mẫu ({cDesigns.length})
            </Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="overview" className="tab-panel detail-body">
            <div className="detail-grid-2">
              <div className="detail-sub">
                <SectionHeader title="Thông tin khách hàng" action={<Badge tone="neutral">{c.id}</Badge>} />
                <dl className="attr-grid">
                  <div>
                    <dt>Tên khách hàng</dt>
                    <dd>{c.name}</dd>
                  </div>
                  <div>
                    <dt>Nhóm</dt>
                    <dd>{c.group}</dd>
                  </div>
                  <div>
                    <dt>Người liên hệ</dt>
                    <dd>{c.contact}</dd>
                  </div>
                  <div>
                    <dt>Điện thoại</dt>
                    <dd className="tabular">{c.phone}</dd>
                  </div>
                  <div>
                    <dt>Email</dt>
                    <dd>{c.email}</dd>
                  </div>
                  <div>
                    <dt>Mã số thuế</dt>
                    <dd className="tabular">{c.taxCode}</dd>
                  </div>
                  <div>
                    <dt>Khu vực</dt>
                    <dd>{c.city}</dd>
                  </div>
                  <div>
                    <dt>Địa chỉ giao hàng</dt>
                    <dd>{c.address}</dd>
                  </div>
                  <div>
                    <dt>Mặt hàng thường đặt</dt>
                    <dd>{frequentProducts || "—"}</dd>
                  </div>
                </dl>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Tóm tắt giao dịch" />
                <dl className="attr-grid">
                  <div>
                    <dt>Tổng PO</dt>
                    <dd className="tabular">{pos.length}</dd>
                  </div>
                  <div>
                    <dt>PO đang mở</dt>
                    <dd className="tabular">{open}</dd>
                  </div>
                  <div>
                    <dt>PO đã giao</dt>
                    <dd className="tabular">{paid}</dd>
                  </div>
                  <div>
                    <dt>Tổng sản lượng</dt>
                    <dd className="tabular">{pos.reduce((s, o) => s + o.qtyKg, 0)} kg</dd>
                  </div>
                  <div>
                    <dt>Báo giá</dt>
                    <dd className="tabular">{cQuotes.length}</dd>
                  </div>
                  <div>
                    <dt>Công nợ</dt>
                    <dd className="tabular">{cDebts.length} dòng</dd>
                  </div>
                  <div>
                    <dt>Hạn mức công nợ</dt>
                    <dd className="tabular">{credit.limit}</dd>
                  </div>
                  <div>
                    <dt>Điều khoản thanh toán</dt>
                    <dd>{credit.term}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </Tabs.Content>

          <Tabs.Content value="orders" className="tab-panel detail-body">
            <div className="detail-sub">
              <SectionHeader title="Đơn hàng của khách" action={<span className="chip">{pos.length} PO</span>} />
              <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                <MiniTable
                  cols={["PO", "Mặt hàng", "SL kg", "Hạn giao", "Công đoạn", "Trạng thái"]}
                  align={["left", "left", "right", "left", "left", "left"]}
                  rows={pos.map((o) => [
                    <button key="id" type="button" className="btn-ghost" onClick={() => go(`#/don-hang/${o.id}`)}>
                      {o.id}
                    </button>,
                    <div key="product">
                      <span>{orderProductsLabel(o)}</span>
                      {orderItemsList(o).length > 1 ? (
                        <small className="ceo-cell-sub">{orderItemsList(o).length} dòng hàng</small>
                      ) : null}
                    </div>,
                    <span key="qty" className="tabular">
                      {o.qtyKg}
                    </span>,
                    <span key="due" className="tabular">
                      {fmtDate(o.due)}
                    </span>,
                    o.stage,
                    <Badge key="status" tone={o.statusTone}>
                      {o.status}
                    </Badge>,
                  ])}
                  empty="Khách chưa có đơn hàng trong dữ liệu minh họa."
                />
              </div>
            </div>
          </Tabs.Content>

          <Tabs.Content value="quotes" className="tab-panel detail-body">
            <div className="detail-sub">
              <SectionHeader title="Báo giá &amp; hợp đồng" action={<span className="chip">{cQuotes.length} báo giá</span>} />
              <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                <MiniTable
                  cols={["Số BG", "Mặt hàng", "Trạng thái", "Đơn giá"]}
                  align={["left", "left", "left", "right"]}
                  rows={cQuotes.map((q) => [
                    <span key="id" className="tabular">
                      {q.id}
                    </span>,
                    productName(q.productId),
                    <Badge key="tone" tone={q.tone}>
                      {q.status}
                    </Badge>,
                    <span key="price" className="tabular">
                      {formatVnd(productUnitPrice(q.productId))}/kg
                    </span>,
                  ])}
                  empty="Khách chưa có báo giá."
                />
              </div>
            </div>
            <p className="note">Báo giá chuyển thành PO sau khi khách xác nhận. Đơn giá theo mặt hàng và hiệu lực báo giá.</p>
          </Tabs.Content>

          <Tabs.Content value="debts" className="tab-panel detail-body">
            <div className="detail-sub">
              <SectionHeader title="Công nợ &amp; phản hồi" action={<span className="chip">{cDebts.length} dòng</span>} />
              <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                <MiniTable
                  cols={["Mã CN", "PO", "Số tiền", "Trạng thái", "Phản hồi KH"]}
                  align={["left", "left", "right", "left", "left"]}
                  rows={cDebts.map((d) => [
                    <span key="id" className="tabular">
                      {d.id}
                    </span>,
                    <button key="po" type="button" className="btn-ghost" onClick={() => go(`#/don-hang/${d.po}`)}>
                      {d.po}
                    </button>,
                    d.amount,
                    <Badge key="tone" tone={d.tone}>
                      {d.status}
                    </Badge>,
                    d.feedback,
                  ])}
                  empty="Khách chưa có dòng công nợ trong seed."
                />
              </div>
            </div>
            <p className="note">
              Công nợ theo dõi nội bộ, gắn PO giao hàng. Hạn mức {credit.limit} · điều khoản thanh toán {credit.term}.
            </p>
          </Tabs.Content>

          <Tabs.Content value="designs" className="tab-panel detail-body">
            <div className="detail-sub">
              <SectionHeader title="Hồ sơ thiết kế theo PO của khách" action={<span className="chip">{cDesigns.length} hồ sơ</span>} />
              <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                <MiniTable
                  cols={["Mã TK", "PO", "Mặt hàng", "Phiên bản", "Trạng thái"]}
                  rows={cDesigns.map((d) => [
                    <button key="id" type="button" className="btn-ghost" onClick={() => go(`#/thiet-ke/${d.id}`)}>
                      {d.id}
                    </button>,
                    <span key="po" className="tabular">
                      {d.po}
                    </span>,
                    productName(d.productId),
                    d.version,
                    <Badge key="tone" tone={d.tone}>
                      {d.status}
                    </Badge>,
                  ])}
                  empty="Khách chưa có hồ sơ thiết kế gắn PO trong seed."
                />
              </div>
            </div>
            <p className="note">Thiết kế &amp; duyệt mẫu chạy trước khi lập lệnh sản xuất. Ký duyệt điện tử áp dụng cho mẫu khách duyệt.</p>
          </Tabs.Content>
        </Tabs.Root>
      </div>
    </>
  );
}

export function OrdersPage() {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  const overdue = orders.filter((o) => orderDueState(o).label === "Quá hạn").length;
  const tableRows = orders.map((o) => {
    const h = handoffForPo(o.id);
    const items = orderItemsList(o);
    return {
      ...o,
      handoffOwner: h?.owner ?? "—",
      nextAction: h?.nextAction ?? "—",
      blocker: h?.blocker ?? "",
      productLabel: orderProductsFull(o),
      productExport: orderProductsExport(o),
      itemCount: items.length,
    };
  });
  return (
    <>
      <Head
        title="Hồ sơ đơn hàng"
        desc="Đơn hàng nhiều mặt hàng: mỗi PO gồm một hay nhiều dòng hàng với khối lượng, đơn giá, lô và tiến độ giao riêng. Cảnh báo hạn: sắp đến, quá hạn, chưa đến."
        actions={
          <ActionButton
            label="Tạo đơn hàng"
            title="Tạo đơn hàng mới"
            fields={[
              { name: "customer", label: "Khách hàng", type: "select", section: "Khách hàng & mặt hàng", options: customers.map((c) => `${c.id} · ${c.name}`) },
              { name: "product", label: "Mặt hàng", type: "select", section: "Khách hàng & mặt hàng", options: products.map((p) => `${p.id} · ${p.name}`) },
              {
                name: "qty",
                label: "Sản lượng",
                unit: "kg",
                section: "Khách hàng & mặt hàng",
                placeholder: "VD 1.200",
                hint: "Khối lượng dòng hàng thứ nhất, đơn vị kg.",
              },
              {
                name: "product2",
                label: "Mặt hàng 2 (nếu có)",
                type: "select",
                section: "Khách hàng & mặt hàng",
                optional: true,
                defaultValue: "",
                options: [
                  { value: "", label: "— Không thêm mặt hàng —" },
                  ...products.map((p) => ({ value: p.id, label: `${p.id} · ${p.name}` })),
                ],
                hint: "Chọn mặt hàng thứ hai để tạo đơn nhiều mặt hàng; để trống nếu đơn 1 mặt hàng.",
              },
              {
                name: "qty2",
                label: "Sản lượng mặt hàng 2",
                unit: "kg",
                section: "Khách hàng & mặt hàng",
                conditional: true,
                placeholder: "VD 300",
                hint: "Bắt buộc khi chọn mặt hàng 2; bỏ trống nếu đơn 1 mặt hàng.",
              },
              { name: "due", label: "Hạn giao", type: "date", section: "Giao hàng", hint: `Ngày demo: ${fmtDate(DEMO_TODAY)}.` },
              { name: "note", label: "Ghi chú", type: "textarea", section: "Ghi chú" },
            ]}
            validate={(v) => {
              const errs: Record<string, string> = {};
              const pid = String(v.product ?? "").split(" · ")[0];
              const pid2 = String(v.product2 ?? "").split(" · ")[0];
              const qty = parseViNumber(v.qty);
              const qty2 = parseViNumber(v.qty2);
              if (v.qty && (qty === null || qty <= 0)) errs.qty = "Sản lượng phải là số lớn hơn 0 kg.";
              if (!v.qty.trim()) errs.qty = "Nhập sản lượng dòng hàng thứ nhất (kg).";
              if (v.due && v.due < DEMO_TODAY) errs.due = `Hạn giao không được trước ngày demo ${fmtDate(DEMO_TODAY)}.`;
              if (pid2) {
                if (pid && pid2 === pid) errs.product2 = "Mặt hàng 2 phải khác mặt hàng 1 (gộp số lượng vào một dòng nếu cùng mã).";
                if (!v.qty2.trim()) errs.qty2 = "Nhập sản lượng cho mặt hàng 2 (kg).";
                else if (qty2 === null || qty2 <= 0) errs.qty2 = "Sản lượng mặt hàng 2 phải là số lớn hơn 0 kg.";
              } else if (v.qty2.trim()) {
                errs.product2 = "Chọn mặt hàng 2 tương ứng hoặc xóa sản lượng mặt hàng 2.";
              }
              return errs;
            }}
            summary={(v) => {
              const pid = String(v.product ?? "").split(" · ")[0];
              const pid2 = String(v.product2 ?? "").split(" · ")[0];
              const qty = parseViNumber(v.qty);
              const qty2 = parseViNumber(v.qty2);
              if (!pid || qty === null || qty <= 0) return null;
              const lines: { pid: string; qty: number }[] = [{ pid, qty }];
              if (pid2 && qty2 !== null && qty2 > 0) lines.push({ pid: pid2, qty: qty2 });
              const totalQty = lines.reduce((sum, line) => sum + line.qty, 0);
              const totalValue = lines.reduce((sum, line) => sum + line.qty * productUnitPrice(line.pid), 0);
              return (
                <>
                  <div className="summary-row">
                    <span>Dòng hàng</span>
                    <span>
                      {lines.map((line) => `${line.pid} · ${formatViNumber(line.qty)} kg`).join(" + ")}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span>Tổng sản lượng</span>
                    <span>{formatViNumber(totalQty)} kg</span>
                  </div>
                  <div className="summary-row">
                    <span>Giá trị đơn dự kiến (giá demo)</span>
                    <strong>{formatVnd(totalValue)}</strong>
                  </div>
                  <div className="summary-row">
                    <span>Sau khi lưu</span>
                    <span>Thiết kế / duyệt mẫu → Nhập liệu → Kế hoạch → Xưởng</span>
                  </div>
                </>
              );
            }}
            nextStep="Đơn mới đi qua Thiết kế (nếu có in/mẫu), Nhập liệu, Kế hoạch rồi mới vào xưởng."
          />
        }
      />
      <KpiStrip
        items={[
          { label: "Tổng PO", value: orders.length, hint: "Bấm để bỏ lọc trạng thái", onClick: () => setPreset({ key: "status", value: "" }) },
          {
            label: "Đang sản xuất",
            value: orders.filter((o) => o.status === "Đang sản xuất").length,
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Đang sản xuất" }),
          },
          {
            label: "Trễ hạn",
            value: overdue,
            tone: "danger",
            hint: "Bấm để lọc đơn quá hạn",
            onClick: () => setPreset({ key: "dueTone", value: "danger" }),
          },
          {
            label: "Đã giao",
            value: orders.filter((o) => o.status === "Đã giao").length,
            tone: "success",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Đã giao" }),
          },
        ]}
      />
      <DataTable
        rows={tableRows as unknown as Record<string, unknown>[]}
        searchKeys={["id", "productId", "productLabel", "productExport", "customerId", "stage", "status", "due", "sales", "nextAction", "handoffOwner"]}
        searchText={(r) =>
          `${customerName(String(r.customerId))} ${String(r.productExport ?? productName(String(r.productId)))} ${String(r.id)} ${String(r.nextAction)}`
        }
        presetFilter={preset}
        filters={[
          { key: "status", label: "Trạng thái", options: [...new Set(orders.map((o) => o.status))] },
          {
            key: "dueTone",
            label: "Hạn giao",
            options: [
              { value: "danger", label: "Quá hạn" },
              { value: "warning", label: "Sắp đến hạn" },
              { value: "neutral", label: "Còn hạn" },
              { value: "success", label: "Đã giao" },
            ],
          },
          { key: "stage", label: "Công đoạn", options: [...new Set(orders.map((o) => o.stage))] },
        ]}
        columns={[
          { key: "id", label: "PO" },
          {
            key: "customerId",
            label: "Khách",
            priority: "secondary",
            render: (r) => customerName(String(r.customerId)),
            exportValue: (r) => `${String(r.customerId)} · ${customerName(String(r.customerId))}`,
          },
          {
            key: "productId",
            label: "Mặt hàng",
            priority: "secondary",
            render: (r) => (
              <>
                <span>{String(r.productLabel ?? productName(String(r.productId)))}</span>
                {Number(r.itemCount ?? 1) > 1 ? <small className="ceo-cell-sub">{String(r.itemCount)} dòng hàng</small> : null}
              </>
            ),
            exportValue: (r) => String(r.productExport ?? `${String(r.productId)} · ${productName(String(r.productId))}`),
          },
          { key: "qtyKg", label: "SL (kg)", align: "right", priority: "secondary" },
          {
            key: "due",
            label: "Hạn giao",
            priority: "secondary",
            render: (r) => {
              const state = orderDueState({ status: String(r.status), dueTone: String(r.dueTone) });
              return (
                <>
                  <span className="tabular">{fmtDate(String(r.due))}</span>
                  <small className="ceo-cell-sub">
                    <Badge tone={state.tone}>{state.label}</Badge>
                  </small>
                </>
              );
            },
            exportValue: (r) => {
              const state = orderDueState({ status: String(r.status), dueTone: String(r.dueTone) });
              return `${String(r.due)} (${state.label})`;
            },
          },
          { key: "stage", label: "Công đoạn" },
          {
            key: "nextAction",
            label: "Bước tiếp",
            render: (r) => (
              <>
                <span>{String(r.nextAction ?? "—")}</span>
                <small className="ceo-cell-sub">{String(r.handoffOwner ?? "—")}</small>
              </>
            ),
            exportValue: (r) => `${String(r.nextAction ?? "")} (${String(r.handoffOwner ?? "")})`,
          },
          { key: "status", label: "TT", priority: "primary", render: (r) => <Badge tone={r.statusTone as never}>{String(r.status)}</Badge> },
        ]}
        storageKey="orders"
        exportName="don-hang"
        onRow={(r) => go(`#/don-hang/${r.id}`)}
      />
    </>
  );
}

export function QuotesPage() {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  const statuses = [...new Set(quotes.map((q) => q.status))];
  return (
    <>
      <Head
        title="Báo giá & hợp đồng"
        desc="Theo dõi báo giá trước khi thành PO. Đơn giá theo bảng giá hiện hành."
        actions={
          <ActionButton
            label="Tạo báo giá"
            fields={[
              { name: "customer", label: "Khách hàng", type: "select", section: "Khách hàng & mặt hàng", options: customers.map((c) => `${c.id} · ${c.name}`) },
              { name: "product", label: "Mặt hàng", type: "select", section: "Khách hàng & mặt hàng", options: products.map((p) => `${p.id} · ${p.name}`) },
              { name: "qty", label: "Sản lượng dự kiến", unit: "kg", section: "Hiệu lực & ghi chú" },
              { name: "valid", label: "Hiệu lực đến", type: "date", section: "Hiệu lực & ghi chú" },
              { name: "note", label: "Ghi chú", type: "textarea", section: "Hiệu lực & ghi chú" },
            ]}
          />
        }
      />
      <KpiStrip
        items={[
          {
            label: "Tổng báo giá",
            value: quotes.length,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "status", value: "" }),
          },
          ...statuses.slice(0, 3).map((status) => ({
            label: status,
            value: quotes.filter((q) => q.status === status).length,
            tone: status.includes("Chờ") ? ("warning" as Tone) : ("success" as Tone),
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: status }),
          })),
        ]}
      />
      <DataTable
        rows={quotes as unknown as Record<string, unknown>[]}
        searchKeys={["id", "customerId", "productId", "status"]}
        searchText={(r) => `${customerName(String(r.customerId))} ${productName(String(r.productId))}`}
        presetFilter={preset}
        filters={[{ key: "status", label: "Trạng thái", options: statuses }]}
        columns={[
          { key: "id", label: "Số BG" },
          { key: "customerId", label: "Khách", render: (r) => customerName(String(r.customerId)) },
          { key: "productId", label: "Mặt hàng", render: (r) => productName(String(r.productId)) },
          {
            key: "price",
            label: "Đơn giá",
            align: "right",
            render: (r) => `${formatVnd(productUnitPrice(String(r.productId)))}/kg`,
          },
          { key: "status", label: "TT", render: (r) => <Badge tone={r.tone as never}>{String(r.status)}</Badge> },
        ]}
        storageKey="quotes"
        exportName="bao-gia"
      />
    </>
  );
}

export function DeliveryPage() {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  const overdueCount = orders.filter((o) => orderDueState(o).label === "Quá hạn").length;
  const upcomingCount = orders.filter((o) => orderDueState(o).label === "Sắp đến hạn").length;
  const normalCount = orders.filter((o) => orderDueState(o).label === "Còn hạn").length;
  const deliveredCount = orders.filter((o) => o.status === "Đã giao").length;
  const tableRows = orders.map((o) => ({
    ...o,
    productLabel: orderProductsFull(o),
    productExport: orderProductsExport(o),
    itemCount: orderItemsList(o).length,
  }));
  return (
    <>
      <Head
        title="Tiến độ giao hàng"
        desc="Gắn hạn PO với công đoạn hiện tại; đơn nhiều mặt hàng ghi nhận giao theo từng dòng hàng và lô TP. Cảnh báo: chưa đến hạn, sắp đến hạn, đã quá hạn."
        actions={
          <ActionButton
            label="Ghi nhận giao hàng"
            title="Ghi nhận giao hàng"
            fields={[
              {
                name: "po",
                label: "PO",
                type: "select",
                section: "Đơn hàng & chuyến giao",
                options: orders
                  .filter((o) => o.status !== "Đã giao")
                  .map((o) => ({
                    value: o.id,
                    label: `${o.id} · ${customerName(o.customerId)} · ${orderProductsLabel(o)}`,
                  })),
              },
              {
                name: "item",
                label: "Dòng hàng",
                type: "select",
                section: "Đơn hàng & chuyến giao",
                dependsOn: ["po"],
                options: (v) => {
                  const o = orders.find((x) => x.id === v.po);
                  if (!o) return [];
                  return orderItemsList(o).map((item) => ({
                    value: item.id,
                    label: `${item.id} · ${productName(item.productId)} · ${fmtNum(item.qtyKg)} kg`,
                  }));
                },
                placeholder: "Chọn dòng hàng…",
                hint: (v) => {
                  const o = orders.find((x) => x.id === v.po);
                  return o && orderItemsList(o).length > 1
                    ? "Đơn nhiều mặt hàng: chọn dòng hàng để lọc lô TP và kiểm sản lượng theo dòng."
                    : "Đơn một mặt hàng: dòng hàng mặc định theo PO.";
                },
              },
              {
                name: "lot",
                label: "Lô TP",
                type: "select",
                section: "Đơn hàng & chuyến giao",
                defaultValue: "",
                placeholder: (v) => {
                  const o = orders.find((x) => x.id === v.po);
                  if (!o) return "Chọn lô thành phẩm…";
                  const items = orderItemsList(o);
                  const item = items.find((it) => it.id === v.item) ?? items[0];
                  return tpLotsForOrderItem(o.id, item.productId).length > 0
                    ? "Chọn lô thành phẩm…"
                    : `Chưa có lô thành phẩm cho ${productName(item.productId)}`;
                },
                options: (v) => {
                  const o = orders.find((x) => x.id === v.po);
                  if (!o) return [];
                  const items = orderItemsList(o);
                  const item = items.find((it) => it.id === v.item) ?? items[0];
                  return tpLotsForOrderItem(o.id, item.productId).map((l) => ({
                    value: l.id,
                    label: `${l.id} · ${formatViNumber(l.qty)} ${l.unit} · ${l.status}`,
                  }));
                },
                dependsOn: ["po", "item"],
                hint: "Chỉ lô thành phẩm Đã QC đạt của dòng hàng mới được ghi nhận giao hàng.",
              },
              { name: "date", label: "Ngày giao", type: "date", section: "Đơn hàng & chuyến giao", defaultValue: DEMO_TODAY },
              {
                name: "qty",
                label: "Số lượng giao",
                unit: "kg",
                section: "Đơn hàng & chuyến giao",
                placeholder: (v) => {
                  const o = orders.find((x) => x.id === v.po);
                  if (!o) return "Nhập số lượng giao";
                  const items = orderItemsList(o);
                  const item = items.find((it) => it.id === v.item) ?? items[0];
                  return `VD ${fmtNum(item.qtyKg)} kg`;
                },
                hint: (v) => {
                  const o = orders.find((x) => x.id === v.po);
                  if (!o) return "Đơn vị kg.";
                  const items = orderItemsList(o);
                  const item = items.find((it) => it.id === v.item) ?? items[0];
                  if (items.length > 1) {
                    const delivered = deliveryRecords
                      .filter((d) => d.po === o.id && d.itemId === item.id)
                      .reduce((sum, d) => sum + d.qtyKg, 0);
                    return `Dòng ${productName(item.productId)}: ${fmtNum(item.qtyKg)} kg · đã giao ${fmtNum(delivered)} kg · còn ${fmtNum(Math.max(0, item.qtyKg - delivered))} kg · Hạn giao ${fmtDate(o.due)}.`;
                  }
                  return `Sản lượng PO: ${fmtNum(o.qtyKg)} kg · Hạn giao ${fmtDate(o.due)}.`;
                },
              },
              { name: "receiver", label: "Người nhận / xe", section: "Đơn hàng & chuyến giao", required: true, hint: "Ghi tên người nhận và biển số xe / chuyến." },
              { name: "note", label: "Ghi chú", type: "textarea", section: "Ghi chú" },
            ]}
            validate={(v) => {
              const errs: Record<string, string> = {};
              const order = orders.find((o) => o.id === v.po);
              const qty = parseViNumber(v.qty);
              if (v.qty && (qty === null || qty <= 0)) errs.qty = "Số lượng giao phải là số lớn hơn 0 kg.";
              if (!order) return errs;
              const items = orderItemsList(order);
              const multi = items.length > 1;
              const item = items.find((it) => it.id === v.item) ?? items[0];
              const delivered = deliveryRecords
                .filter((d) => d.po === order.id && d.itemId === item.id)
                .reduce((sum, d) => sum + d.qtyKg, 0);
              const remaining = Math.max(0, item.qtyKg - delivered);
              if (remaining <= 0) {
                errs.qty = multi
                  ? `Dòng ${item.productId} đã giao đủ ${fmtNum(item.qtyKg)} kg.`
                  : `PO đã giao đủ ${fmtNum(order.qtyKg)} kg.`;
              } else if (qty !== null && qty > remaining) {
                errs.qty = multi
                  ? `Vượt sản lượng còn lại của dòng ${item.productId} (${fmtNum(remaining)} kg).`
                  : `Vượt sản lượng PO (${fmtNum(order.qtyKg)} kg).`;
              }
              const itemLots = tpLotsForOrderItem(order.id, item.productId);
              const lot = itemLots.find((l) => l.id === v.lot);
              if (v.po && v.lot && !lot) {
                errs.lot = multi
                  ? `Lô TP không thuộc dòng hàng ${item.productId}.`
                  : "Lô TP không thuộc mặt hàng của PO.";
              } else if (v.po && v.lot && lot && lot.status !== "Đã QC đạt") {
                errs.lot = `Lô ${lot.id} chưa đạt QC (${lot.status}) — cần QC đạt và nhập kho TP trước khi giao.`;
              }
              return errs;
            }}
            summary={(v) => {
              const order = orders.find((o) => o.id === v.po);
              if (!order) return null;
              const items = orderItemsList(order);
              const multi = items.length > 1;
              const item = items.find((it) => it.id === v.item) ?? items[0];
              const itemLots = tpLotsForOrderItem(order.id, item.productId);
              const lot = itemLots.find((l) => l.id === v.lot);
              const qty = parseViNumber(v.qty);
              const itemDelivered = deliveryRecords
                .filter((d) => d.po === order.id && d.itemId === item.id)
                .reduce((sum, d) => sum + d.qtyKg, 0);
              const remaining = Math.max(0, item.qtyKg - itemDelivered);
              if (!lot) {
                if (itemLots.length === 0) {
                  return (
                    <div className="summary-row summary-error">
                      <span>{multi ? `Dòng ${productName(item.productId)}` : "Mặt hàng"}</span>
                      <span>Chưa có lô thành phẩm cho mặt hàng này trong dữ liệu demo.</span>
                    </div>
                  );
                }
                if (itemLots.every((l) => l.status !== "Đã QC đạt")) {
                  return (
                    <div className="summary-row summary-error">
                      <span>Điều kiện giao</span>
                      <span>Chưa có lô TP đạt QC — hiện có: {itemLots.map((l) => `${l.id} (${l.status})`).join("; ")}.</span>
                    </div>
                  );
                }
                return null;
              }
              return (
                <>
                  {multi ? (
                    <div className="summary-row">
                      <span>Dòng hàng</span>
                      <span>
                        {item.id} · {productName(item.productId)}
                      </span>
                    </div>
                  ) : null}
                  <div className="summary-row">
                    <span>Lô TP</span>
                    <span>
                      {lot.id} · {formatViNumber(lot.qty)} {lot.unit}
                    </span>
                  </div>
                  <div className={`summary-row${lot.status !== "Đã QC đạt" ? " summary-error" : ""}`}>
                    <span>Điều kiện giao</span>
                    <strong>{lot.status === "Đã QC đạt" ? "Đạt QC — đủ điều kiện giao" : `Chưa đạt: ${lot.status}`}</strong>
                  </div>
                  {qty !== null && qty > 0 ? (
                    <div className={`summary-row${qty > remaining || qty > lot.qty ? " summary-warn" : ""}`}>
                      <span>Số lượng giao</span>
                      <span>
                        {formatViNumber(qty)} / {formatViNumber(item.qtyKg)} kg ({item.qtyKg > 0 ? Math.round((qty / item.qtyKg) * 100) : 0}%)
                        {multi ? ` · đã giao ${formatViNumber(itemDelivered)} kg · còn ${formatViNumber(remaining)} kg` : ""} · tồn
                        lô {formatViNumber(lot.qty)} {lot.unit}
                      </span>
                    </div>
                  ) : null}
                </>
              );
            }}
            nextStep="Ghi nhận trạng thái đơn sang Đã giao và cập nhật công nợ khi có backend."
          />
        }
      />
      <KpiStrip
        items={[
          {
            label: "Quá hạn",
            value: overdueCount,
            tone: "danger",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "dueTone", value: "danger" }),
          },
          {
            label: "Sắp đến hạn",
            value: upcomingCount,
            tone: "warning",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "dueTone", value: "warning" }),
          },
          {
            label: "Còn hạn",
            value: normalCount,
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "dueTone", value: "neutral" }),
          },
          {
            label: "Đã giao",
            value: deliveredCount,
            tone: "success",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Đã giao" }),
          },
        ]}
      />
      <DataTable
        rows={tableRows as unknown as Record<string, unknown>[]}
        searchKeys={["id", "customerId", "productId", "productLabel", "productExport", "stage", "status", "due"]}
        searchText={(r) =>
          `${customerName(String(r.customerId))} ${String(r.productExport ?? productName(String(r.productId)))} ${String(r.id)}`
        }
        presetFilter={preset}
        filters={[
          {
            key: "dueTone",
            label: "Cảnh báo",
            options: [
              { value: "danger", label: "Đã quá hạn" },
              { value: "warning", label: "Sắp đến hạn" },
              { value: "neutral", label: "Chưa đến hạn" },
              { value: "success", label: "Đã giao" },
            ],
          },
          { key: "status", label: "Trạng thái", options: [...new Set(orders.map((o) => o.status))] },
          { key: "stage", label: "Công đoạn", options: [...new Set(orders.map((o) => o.stage))] },
        ]}
        columns={[
          { key: "id", label: "PO" },
          {
            key: "customerId",
            label: "Khách",
            priority: "secondary",
            render: (r) => customerName(String(r.customerId)),
            exportValue: (r) => `${String(r.customerId)} · ${customerName(String(r.customerId))}`,
          },
          {
            key: "productId",
            label: "Mặt hàng",
            priority: "secondary",
            render: (r) => (
              <>
                <span>{String(r.productLabel ?? productName(String(r.productId)))}</span>
                {Number(r.itemCount ?? 1) > 1 ? <small className="ceo-cell-sub">{String(r.itemCount)} dòng hàng</small> : null}
              </>
            ),
            exportValue: (r) => String(r.productExport ?? `${String(r.productId)} · ${productName(String(r.productId))}`),
          },
          { key: "qtyKg", label: "SL (kg)", align: "right", priority: "secondary" },
          {
            key: "due",
            label: "Hạn",
            priority: "secondary",
            render: (r) => {
              const state = orderDueState({ status: String(r.status), dueTone: String(r.dueTone) });
              return (
                <>
                  <span className="tabular">{fmtDate(String(r.due))}</span>
                  <small className="ceo-cell-sub">
                    <Badge tone={state.tone}>{state.label}</Badge>
                  </small>
                </>
              );
            },
          },
          { key: "stage", label: "Đang ở" },
          { key: "status", label: "TT đơn", priority: "primary", render: (r) => <Badge tone={r.statusTone as never}>{String(r.status)}</Badge> },
        ]}
        storageKey="delivery"
        exportName="giao-hang"
        onRow={(r) => go(`#/don-hang/${r.id}`)}
      />
    </>
  );
}

export function DebtsPage() {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  const debtStatuses = [...new Set(debts.map((d) => d.status))];
  const totalDebtValue = debts.reduce((sum, d) => sum + Number(String(d.amount).replace(/\D/g, "")), 0);
  const pendingStatus = debtStatuses.find((s) => s.startsWith("Chưa giao"));
  return (
    <>
      <Head
        title="Công nợ & phản hồi"
        desc="Kế toán quản trị nội bộ; hạch toán tài chính ngoài phạm vi. Phản hồi sau giao gắn PO."
        actions={
          <>
            <ActionButton
              label="Ghi phản hồi"
              variant="default"
              title="Ghi phản hồi khách hàng"
              fields={[
                { name: "po", label: "PO", type: "select", options: debts.map((d) => d.po) },
                { name: "feedback", label: "Nội dung phản hồi", type: "textarea", required: true, placeholder: "VD: Khiếu nại kích thước, yêu cầu đổi lô…" },
              ]}
            />
            <ActionButton
              label="Ghi nhận thanh toán"
              title="Ghi nhận thanh toán (demo)"
              desc="Ghi nhận thanh toán theo PO; số tiền nhập theo giá trị công nợ còn lại."
              fields={[
                { name: "po", label: "PO", type: "select", section: "Thanh toán", options: debts.map((d) => d.po) },
                { name: "amount", label: "Số tiền", unit: "đ", section: "Thanh toán", placeholder: "VD: 25.000.000", hint: "Nhập theo đồng, có thể dùng dấu chấm phân cách." },
                { name: "date", label: "Ngày thanh toán", type: "date", section: "Thanh toán" },
                { name: "note", label: "Ghi chú", type: "textarea", section: "Ghi chú" },
              ]}
            />
          </>
        }
      />
      <KpiStrip
        items={[
          {
            label: "Dòng công nợ",
            value: debts.length,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "status", value: "" }),
          },
          {
            label: "Tổng giá trị công nợ",
            value: formatVnd(totalDebtValue),
            hint: "Tổng theo dòng công nợ",
            onClick: () => setPreset({ key: "status", value: "" }),
          },
          ...(pendingStatus
            ? [
                {
                  label: "Chưa giao / chưa xuất HĐ",
                  value: debts.filter((d) => d.status === pendingStatus).length,
                  tone: "warning" as Tone,
                  hint: "Bấm để lọc bảng",
                  onClick: () => setPreset({ key: "status", value: pendingStatus }),
                },
              ]
            : []),
          {
            label: "Trong hạn",
            value: debts.filter((d) => d.status === "Trong hạn").length,
            tone: "success",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Trong hạn" }),
          },
        ]}
      />
      <DataTable
        rows={debts as unknown as Record<string, unknown>[]}
        searchKeys={["id", "po", "customerId", "amount", "status", "feedback"]}
        searchText={(r) => customerName(String(r.customerId))}
        presetFilter={preset}
        filters={[{ key: "status", label: "Trạng thái", options: debtStatuses }]}
        columns={[
          { key: "id", label: "Mã" },
          { key: "customerId", label: "Khách", render: (r) => customerName(String(r.customerId)) },
          { key: "po", label: "PO" },
          { key: "amount", label: "Công nợ", align: "right" },
          { key: "status", label: "TT", render: (r) => <Badge tone={r.tone as never}>{String(r.status)}</Badge> },
          { key: "feedback", label: "Phản hồi" },
        ]}
        storageKey="debts"
        exportName="cong-no"
        onRow={(r) => go(`#/don-hang/${r.po}`)}
      />
    </>
  );
}

export function DesignPage({ id }: { id?: string }) {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  if (id) {
    const d = designs.find((x) => x.id === id);
    if (!d) return <div className="empty">Không thấy hồ sơ {id}.</div>;
    const order = orders.find((o) => o.id === d.po);
    const product = products.find((p) => p.id === d.productId);
    const samePoDesigns = designs.filter((x) => x.po === d.po);
    const poLsx = workOrders.filter((w) => w.po === d.po);
    const entry =
      dataEntries.find(
        (e) => e.po === d.po && (d.itemId ? e.itemId === d.itemId : e.productId === d.productId),
      ) ?? dataEntries.find((e) => e.po === d.po);
    const orderLine = order
      ? orderItemsList(order).find((it) => (d.itemId ? it.id === d.itemId : it.productId === d.productId))
      : undefined;
    const designDocs = documents.filter(
      (doc) =>
        doc.group.includes("Thiết kế") ||
        doc.group.includes("Hình ảnh") ||
        doc.group.includes("Biểu mẫu") ||
        doc.name.toLowerCase().includes("thiết kế"),
    );
    const history = auditLogs.filter(
      (a) => a.target === d.id || a.target === d.po || a.action.includes(d.id) || a.action.includes(d.po),
    );
    return (
      <>
        <div className="panel vantus-card record-card">
          <div className="record-top">
            <div className="record-main">
              <span className="record-eyebrow">Hồ sơ thiết kế</span>
              <div className="record-title">
                <span className="tabular">{d.id}</span>
                <Badge tone={d.tone}>{d.status}</Badge>
              </div>
              <p className="record-sub">
                {d.po} · {product ? `${product.id} · ${product.name}` : d.productId} · Phiên bản {d.version}
              </p>
            </div>
            <div className="record-actions">
              <ActionButton
                label="Tạo phiên bản mới"
                variant="default"
                title="Tạo phiên bản thiết kế mới"
                fields={[
                  {
                    name: "version",
                    label: "Phiên bản mới",
                    section: "Phiên bản & hồ sơ",
                    defaultValue: `v${(Number(d.version.replace(/\D/g, "")) || 0) + 1}`,
                    hint: `Phiên bản hiện tại: ${d.version}. Tự động tăng; sửa nếu cần.`,
                  },
                  { name: "doc", label: "Loại hồ sơ", type: "select", section: "Phiên bản & hồ sơ", options: ["Biểu mẫu kỹ thuật", "Thông số sản phẩm", "Thông số trục in", "Mẫu thiết kế"] },
                  {
                    name: "note",
                    label: "Nội dung thay đổi",
                    type: "textarea",
                    section: "Nội dung thay đổi",
                    required: true,
                    placeholder: "VD: Chỉnh kích thước quai, đổi màu mực theo phản hồi khách…",
                  },
                ]}
                validate={(v) => {
                  const errs: Record<string, string> = {};
                  if (v.version.trim() === d.version) errs.version = `Phiên bản mới phải khác ${d.version}.`;
                  if (v.version.trim() && !/^v\d+(\.\d+)?$/i.test(v.version.trim())) {
                    errs.version = "Phiên bản theo dạng v2, v3…";
                  }
                  return errs;
                }}
                summary={(v) => (
                  <>
                    <div className="summary-row">
                      <span>Hồ sơ</span>
                      <strong>
                        {d.id} · {d.po}
                      </strong>
                    </div>
                    <div className="summary-row">
                      <span>Phiên bản</span>
                      <span>
                        {d.version} → {v.version || "—"}
                      </span>
                    </div>
                  </>
                )}
                nextStep={`Hồ sơ ${d.id} sang phiên bản mới — trình khách duyệt lại nếu có thay đổi mẫu.`}
              />
              <ActionButton
                label="Cập nhật trạng thái"
                title="Cập nhật trạng thái hồ sơ thiết kế"
                fields={[
                  {
                    name: "status",
                    label: "Trạng thái mới",
                    type: "select",
                    section: "Trạng thái hồ sơ",
                    options: ["Tiếp nhận", "Đang thực hiện", "Chờ khách hàng duyệt", "Đã duyệt", "Cần chỉnh sửa"],
                    defaultValue: d.status,
                    hint: "Luồng: Tiếp nhận → Đang thực hiện → Chờ khách hàng duyệt → Đã duyệt / Cần chỉnh sửa.",
                  },
                  {
                    name: "note",
                    label: "Lý do / ghi chú thay đổi",
                    type: "textarea",
                    section: "Lý do & ghi chú",
                    conditional: true,
                    hint: "Bắt buộc khi đổi trạng thái.",
                    placeholder: "Bắt buộc khi đổi trạng thái — VD: Khách đồng ý mẫu qua email ngày 21/12…",
                  },
                ]}
                validate={(v) => {
                  const errs: Record<string, string> = {};
                  if (v.status !== d.status && !v.note.trim()) {
                    errs.note = "Vui lòng nhập lý do / ghi chú khi đổi trạng thái.";
                  }
                  return errs;
                }}
                summary={(v) => (
                  <>
                    <div className="summary-row">
                      <span>Trạng thái</span>
                      <span>
                        {d.status} → <strong>{v.status}</strong>
                      </span>
                    </div>
                    {d.status === "Đã duyệt" && v.status !== "Đã duyệt" ? (
                      <div className="summary-warn">Hồ sơ đã duyệt — đổi trạng thái có thể ảnh hưởng luồng Nhập liệu / Kế hoạch.</div>
                    ) : null}
                    {v.status === "Đã duyệt" && d.status !== "Đã duyệt" ? (
                      <div className="summary-warn">Chỉ chuyển Đã duyệt khi khách đã đồng ý mẫu.</div>
                    ) : null}
                  </>
                )}
                nextStep="Trạng thái hồ sơ cập nhật luồng bàn giao Thiết kế → Nhập liệu và cảnh báo duyệt mẫu."
              />
            </div>
          </div>
          <dl className="record-meta">
            <div>
              <dt>PO</dt>
              <dd>
                <button type="button" className="btn-ghost" onClick={() => go(`#/don-hang/${d.po}`)}>
                  {d.po}
                </button>
              </dd>
            </div>
            <div>
              <dt>Mặt hàng</dt>
              <dd>
                <button type="button" className="btn-ghost" onClick={() => go(`#/mat-hang/${d.productId}`)}>
                  {d.productId}
                </button>
              </dd>
            </div>
            <div>
              <dt>Phiên bản</dt>
              <dd>{d.version}</dd>
            </div>
            <div>
              <dt>Trạng thái</dt>
              <dd>
                <Badge tone={d.tone}>{d.status}</Badge>
              </dd>
            </div>
            <div>
              <dt>Khách hàng</dt>
              <dd>{order ? customerName(order.customerId) : "—"}</dd>
            </div>
            <div>
              <dt>Lệnh SX gắn PO</dt>
              <dd className="tabular">{poLsx.length}</dd>
            </div>
          </dl>
        </div>

        <div className="panel vantus-card detail-tabs-card">
          <Tabs.Root defaultValue="overview">
            <Tabs.List className="tabs" aria-label="Thông tin hồ sơ thiết kế">
              <Tabs.Trigger className="tab" value="overview">
                Tổng quan
              </Tabs.Trigger>
              <Tabs.Trigger className="tab" value="order">
                Đơn hàng
              </Tabs.Trigger>
              <Tabs.Trigger className="tab" value="product">
                Mặt hàng
              </Tabs.Trigger>
              <Tabs.Trigger className="tab" value="docs">
                Tài liệu ({designDocs.length})
              </Tabs.Trigger>
              <Tabs.Trigger className="tab" value="history">
                Lịch sử ({history.length})
              </Tabs.Trigger>
            </Tabs.List>

            <Tabs.Content value="overview" className="tab-panel detail-body">
              <div className="detail-grid-2">
                <div className="detail-sub">
                  <SectionHeader title="Thông tin hồ sơ" action={<Badge tone={d.tone}>{d.status}</Badge>} />
                  <dl className="attr-grid">
                    <div>
                      <dt>Mã thiết kế</dt>
                      <dd className="tabular">{d.id}</dd>
                    </div>
                    <div>
                      <dt>PO</dt>
                      <dd className="tabular">{d.po}</dd>
                    </div>
                    <div>
                      <dt>Mặt hàng</dt>
                      <dd>{product ? `${product.id} · ${product.name}` : d.productId}</dd>
                    </div>
                    <div>
                      <dt>Phiên bản</dt>
                      <dd>{d.version}</dd>
                    </div>
                    <div>
                      <dt>Trạng thái</dt>
                      <dd>
                        <Badge tone={d.tone}>{d.status}</Badge>
                      </dd>
                    </div>
                    <div>
                      <dt>Hồ sơ cùng PO</dt>
                      <dd className="tabular">{samePoDesigns.length}</dd>
                    </div>
                  </dl>
                </div>
                <div className="detail-sub">
                  <SectionHeader title="Bước tiếp theo" action={<span className="chip">Luồng thiết kế</span>} />
                  <dl className="attr-grid">
                    <div>
                      <dt>Phiếu nhập liệu</dt>
                      <dd>{entry ? `${entry.id} · ${entry.status}` : "—"}</dd>
                    </div>
                    <div>
                      <dt>Lệnh sản xuất theo PO</dt>
                      <dd className="tabular">{poLsx.length} lệnh</dd>
                    </div>
                    <div>
                      <dt>Khách duyệt mẫu</dt>
                      <dd>Duyệt online / offline linh hoạt</dd>
                    </div>
                    <div>
                      <dt>Ký duyệt điện tử</dt>
                      <dd>Duyệt online / offline, lưu lịch sử theo phiên bản</dd>
                    </div>
                  </dl>
                  <p className="note" style={{ margin: "0 0.75rem 0.75rem" }}>
                    Luồng: Tiếp nhận → Đang thực hiện → Chờ khách hàng duyệt → Đã duyệt / Cần chỉnh sửa. Hồ sơ gồm biểu mẫu kỹ thuật, thông số sản phẩm và thông số trục in.
                  </p>
                </div>
              </div>
            </Tabs.Content>

            <Tabs.Content value="order" className="tab-panel detail-body">
              <div className="detail-sub">
                <SectionHeader
                  title="Đơn hàng gắn hồ sơ"
                  action={
                    <button type="button" className="btn" onClick={() => go(`#/don-hang/${d.po}`)}>
                      Mở hồ sơ PO
                    </button>
                  }
                />
                {order ? (
                  <dl className="attr-grid" style={{ padding: "0 0.75rem 0.75rem" }}>
                    <div>
                      <dt>PO</dt>
                      <dd className="tabular">{order.id}</dd>
                    </div>
                    <div>
                      <dt>Khách hàng</dt>
                      <dd>{customerName(order.customerId)}</dd>
                    </div>
                    <div>
                      <dt>Mặt hàng trong PO</dt>
                      <dd>{orderProductsLabel(order)}</dd>
                    </div>
                    <div>
                      <dt>Sản lượng PO</dt>
                      <dd className="tabular">
                        {order.qtyKg} kg
                        {orderItemsList(order).length > 1 ? (
                          <span className="ceo-cell-sub" style={{ display: "block" }}>
                            {orderItemsList(order).length} dòng hàng
                          </span>
                        ) : null}
                      </dd>
                    </div>
                    {orderLine ? (
                      <div>
                        <dt>Sản lượng dòng thiết kế</dt>
                        <dd className="tabular">
                          {orderLine.qtyKg} kg
                          <span className="ceo-cell-sub" style={{ display: "block" }}>
                            {orderLine.id}
                          </span>
                        </dd>
                      </div>
                    ) : null}
                    <div>
                      <dt>Hạn giao</dt>
                      <dd className="tabular">{fmtDate(order.due)}</dd>
                    </div>
                    <div>
                      <dt>Công đoạn hiện tại</dt>
                      <dd>{order.stage}</dd>
                    </div>
                    <div>
                      <dt>Trạng thái</dt>
                      <dd>
                        <Badge tone={order.statusTone}>{order.status}</Badge>
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <div className="detail-empty" style={{ margin: "0 0.75rem 0.75rem" }}>
                    Không thấy đơn hàng {d.po} trong seed.
                  </div>
                )}
              </div>
              <div className="detail-sub">
                <SectionHeader title="Lệnh sản xuất cùng PO" action={<span className="chip">{poLsx.length} lệnh</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["LSX", "Công đoạn", "Máy", "KH kg", "TT kg", "Trạng thái"]}
                    rows={poLsx.map((w) => [
                      <button key="id" type="button" className="btn-ghost" onClick={() => go(`#/lenh-san-xuat/${w.id}`)}>
                        {w.id}
                      </button>,
                      STAGE_LABEL[w.stage],
                      machineName(w.machine),
                      <span key="plan" className="tabular">
                        {w.planKg}
                      </span>,
                      <span key="actual" className="tabular">
                        {w.actualKg}
                      </span>,
                      <Badge key="status" tone={w.statusTone}>
                        {w.status}
                      </Badge>,
                    ])}
                    empty="PO chưa có lệnh sản xuất (minh họa)."
                  />
                </div>
              </div>
            </Tabs.Content>

            <Tabs.Content value="product" className="tab-panel detail-body">
              <div className="detail-grid-2">
                <div className="detail-sub">
                  <SectionHeader
                    title="Mặt hàng"
                    action={
                      <button type="button" className="btn" onClick={() => go(`#/mat-hang/${d.productId}`)}>
                        Mở hồ sơ mặt hàng
                      </button>
                    }
                  />
                  {product ? (
                    <dl className="attr-grid">
                      <div>
                        <dt>Mã hàng</dt>
                        <dd className="tabular">{product.id}</dd>
                      </div>
                      <div>
                        <dt>Tên</dt>
                        <dd>{product.name}</dd>
                      </div>
                      <div>
                        <dt>Nhóm</dt>
                        <dd>{product.group}</dd>
                      </div>
                      <div>
                        <dt>Chất liệu</dt>
                        <dd>{product.material}</dd>
                      </div>
                      <div>
                        <dt>Quy cách</dt>
                        <dd>{product.size}</dd>
                      </div>
                      <div>
                        <dt>Độ dày</dt>
                        <dd>{product.thickness}</dd>
                      </div>
                      <div>
                        <dt>Màu</dt>
                        <dd>{product.color}</dd>
                      </div>
                      <div>
                        <dt>Đóng gói</dt>
                        <dd>{product.pack}</dd>
                      </div>
                      <div>
                        <dt>In</dt>
                        <dd>{product.print ? "Có in" : "Không in"}</dd>
                      </div>
                    </dl>
                  ) : (
                    <div className="detail-empty">Không thấy mặt hàng {d.productId}.</div>
                  )}
                </div>
                <div className="detail-sub">
                  <SectionHeader title="Thông số phục vụ thiết kế" action={<span className="chip">Theo cấu hình</span>} />
                  <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                    <MiniTable
                      cols={["Thông số", "Phạm vi", "Giá trị"]}
                      rows={machineParamPlaceholders.map((p) => [p.key, p.source, <b key="v">{p.value}</b>])}
                    />
                  </div>
                </div>
              </div>
            </Tabs.Content>

            <Tabs.Content value="docs" className="tab-panel detail-body">
              <div className="detail-sub">
                <SectionHeader title="Tài liệu thiết kế &amp; mẫu dùng chung" action={<span className="chip">{designDocs.length} tệp</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã TL", "Tên tài liệu", "Nhóm", "Phụ trách", "Cập nhật", "Quyền", "Trạng thái"]}
                    rows={designDocs.map((doc) => [
                      <span key="id" className="tabular">
                        {doc.id}
                      </span>,
                      doc.name,
                      doc.group,
                      doc.owner,
                      <span key="u" className="tabular">
                        {doc.updated}
                      </span>,
                      doc.permission,
                      <Badge key="tone" tone={doc.statusTone}>
                        {doc.status}
                      </Badge>,
                    ])}
                    empty="Chưa có tài liệu nhóm thiết kế / biểu mẫu trong seed."
                  />
                </div>
              </div>
              <p className="note">Tài liệu dùng chung: 1 nguồn, 1 bản — không gửi file rời. Ký duyệt điện tử &amp; quản lý phiên bản theo từng hồ sơ.</p>
            </Tabs.Content>

            <Tabs.Content value="history" className="tab-panel detail-body">
              <div className="detail-sub">
                <SectionHeader title="Phiên bản hồ sơ cùng PO" action={<span className="chip">{samePoDesigns.length} phiên bản</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã TK", "Phiên bản", "Mặt hàng", "Trạng thái"]}
                    rows={samePoDesigns.map((x) => [
                      <button key="id" type="button" className="btn-ghost" onClick={() => go(`#/thiet-ke/${x.id}`)}>
                        {x.id}
                      </button>,
                      x.version,
                      productName(x.productId),
                      <Badge key="tone" tone={x.tone}>
                        {x.status}
                      </Badge>,
                    ])}
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Nhật ký hệ thống liên quan" action={<span className="chip">{history.length} dòng</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Thời điểm", "Người", "Thao tác", "Đối tượng"]}
                    rows={history.map((a) => [
                      <span key="t" className="tabular">
                        {a.time}
                      </span>,
                      a.user,
                      a.action,
                      <span key="target" className="tabular">
                        {a.target}
                      </span>,
                    ])}
                    empty="Chưa có dòng nhật ký gắn hồ sơ / PO này (demo)."
                  />
                </div>
              </div>
            </Tabs.Content>
          </Tabs.Root>
        </div>
      </>
    );
  }
  return (
    <>
      <Head
        title="Hồ sơ thiết kế"
        desc="Tiếp nhận → Đang thực hiện → Chờ khách hàng duyệt → Đã duyệt / Cần chỉnh sửa. Quản lý hồ sơ và phiên bản."
        actions={
          <ActionButton
            label="Tạo hồ sơ thiết kế"
            fields={[
              {
                name: "po",
                label: "PO",
                type: "select",
                section: "Hồ sơ & PO",
                options: orders.map((o) => ({
                  value: o.id,
                  label: `${o.id} · ${customerName(o.customerId)} · ${orderProductsLabel(o)}`,
                })),
              },
              {
                name: "product",
                label: "Mặt hàng",
                type: "select",
                section: "Hồ sơ & PO",
                options: (v) => {
                  const o = orders.find((x) => x.id === v.po);
                  return o
                    ? orderProductIds(o).map((id) => ({ value: id, label: `${id} · ${productName(id)}` }))
                    : products.map((p) => ({ value: p.id, label: `${p.id} · ${p.name}` }));
                },
                dependsOn: ["po"],
                hint: "Lấy theo các mặt hàng của PO đã chọn.",
              },
              { name: "version", label: "Phiên bản", defaultValue: "v1", section: "Phiên bản & tài liệu", hint: "Tăng dần khi sửa thiết kế, VD v1 → v2." },
              { name: "doc", label: "Loại hồ sơ", type: "select", section: "Phiên bản & tài liệu", options: ["Mẫu thiết kế", "Biểu mẫu kỹ thuật", "Thông số trục in"] },
              { name: "note", label: "Ghi chú", type: "textarea", section: "Ghi chú" },
            ]}
            nextStep="Hồ sơ ở trạng thái Tiếp nhận, gắn PO/mặt hàng và chờ khách duyệt mẫu."
          />
        }
      />
      <KpiStrip
        items={[
          {
            label: "Tổng hồ sơ",
            value: designs.length,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "status", value: "" }),
          },
          {
            label: "Chờ khách duyệt",
            value: designs.filter((d) => d.status === "Chờ khách hàng duyệt").length,
            tone: "warning",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Chờ khách hàng duyệt" }),
          },
          {
            label: "Cần chỉnh sửa",
            value: designs.filter((d) => d.status === "Cần chỉnh sửa").length,
            tone: "danger",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Cần chỉnh sửa" }),
          },
          {
            label: "Đã duyệt",
            value: designs.filter((d) => d.status === "Đã duyệt").length,
            tone: "success",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Đã duyệt" }),
          },
        ]}
      />
      <DataTable
        rows={designs as unknown as Record<string, unknown>[]}
        searchKeys={["id", "po", "productId", "status", "version"]}
        searchText={(r) => `${orderCustomerName(String(r.po))} ${productName(String(r.productId))}`}
        presetFilter={preset}
        filters={[{ key: "status", label: "Trạng thái", options: [...new Set(designs.map((d) => d.status))] }]}
        columns={[
          { key: "id", label: "Mã TK" },
          {
            key: "po",
            label: "PO / Khách",
            render: (r) => (
              <>
                <span className="tabular">{String(r.po)}</span>
                <small className="ceo-cell-sub">{orderCustomerName(String(r.po))}</small>
              </>
            ),
          },
          { key: "productId", label: "Mặt hàng", render: (r) => productName(String(r.productId)) },
          { key: "version", label: "Bản" },
          { key: "status", label: "TT", render: (r) => <Badge tone={r.tone as never}>{String(r.status)}</Badge> },
        ]}
        storageKey="designs"
        exportName="thiet-ke"
        onRow={(r) => go(`#/thiet-ke/${r.id}`)}
      />
    </>
  );
}

export function SampleApprovePage() {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  return (
    <>
      <Head
        title="Duyệt mẫu khách hàng"
        desc="Sau khi duyệt, chuyển thông tin thống nhất sang Nhập liệu."
        actions={
          <ActionButton
            label="Xác nhận duyệt mẫu"
            title="Ghi nhận kết quả duyệt mẫu"
            desc="Chỉ ghi nhận cho hồ sơ đang Chờ khách hàng duyệt; kết quả được lưu theo hồ sơ mẫu."
            fields={[
              {
                name: "design",
                label: "Hồ sơ mẫu chờ duyệt",
                type: "select",
                section: "Hồ sơ & kết quả",
                options: designs
                  .filter((d) => d.status === "Chờ khách hàng duyệt")
                  .map((d) => ({
                    value: d.id,
                    label: `${d.po} · ${d.id} · ${d.version} · ${orderCustomerName(d.po)} · ${productName(d.productId)}`,
                  })),
                hint: "Chỉ hiện hồ sơ đang chờ khách hàng duyệt.",
              },
              {
                name: "result",
                label: "Kết quả",
                type: "select",
                section: "Hồ sơ & kết quả",
                defaultValue: "",
                placeholder: "Chọn kết quả duyệt…",
                options: ["Khách đồng ý", "Khách yêu cầu chỉnh sửa", "Chưa phản hồi"],
              },
              {
                name: "note",
                label: "Ghi chú / kênh xác nhận",
                type: "textarea",
                section: "Ghi chú",
                conditional: true,
                hint: "Bắt buộc khi khách yêu cầu chỉnh sửa.",
                placeholder: "VD: KH đồng ý qua email/Zalo ngày 21/12; hoặc điểm cần chỉnh sửa…",
              },
            ]}
            validate={(v) => {
              const errs: Record<string, string> = {};
              if (!designs.some((d) => d.id === v.design)) {
                errs.design = "Không còn hồ sơ mẫu nào ở trạng thái Chờ khách hàng duyệt.";
              }
              if (v.result === "Khách yêu cầu chỉnh sửa" && !v.note.trim()) {
                errs.note = "Vui lòng ghi rõ nội dung khách yêu cầu chỉnh sửa để Thiết kế làm phiên bản mới.";
              }
              return errs;
            }}
            summary={(v) => {
              const d = designs.find((x) => x.id === v.design);
              if (!d) {
                return (
                  <div className="summary-row summary-error">
                    <span>Hồ sơ khả dụng</span>
                    <span>Không còn hồ sơ mẫu nào ở trạng thái Chờ khách hàng duyệt trong dữ liệu demo.</span>
                  </div>
                );
              }
              const next =
                v.result === "Khách đồng ý"
                  ? "Hồ sơ Đã duyệt — chuyển thông tin sang Nhập liệu."
                  : v.result === "Khách yêu cầu chỉnh sửa"
                    ? "Hồ sơ Cần chỉnh sửa — Thiết kế tạo phiên bản mới rồi duyệt lại."
                    : v.result === "Chưa phản hồi"
                      ? "Giữ trạng thái Chờ khách hàng duyệt — chưa chuyển Nhập liệu."
                      : "Chọn kết quả để xem bước tiếp theo.";
              return (
                <>
                  <div className="summary-row">
                    <span>Hồ sơ</span>
                    <strong>
                      {d.id} · {d.po} · {d.version}
                    </strong>
                  </div>
                  <div className="summary-row">
                    <span>Bước tiếp theo</span>
                    <span>{next}</span>
                  </div>
                </>
              );
            }}
            nextStep="Kết quả duyệt mẫu chuyển sang Nhập liệu khi khách đồng ý; nếu yêu cầu chỉnh sửa thì quay lại Thiết kế."
          />
        }
      />
      <KpiStrip
        items={[
          {
            label: "Tổng hồ sơ mẫu",
            value: designs.length,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "status", value: "" }),
          },
          {
            label: "Chờ khách duyệt",
            value: designs.filter((d) => d.status === "Chờ khách hàng duyệt").length,
            tone: "warning",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Chờ khách hàng duyệt" }),
          },
          {
            label: "Cần chỉnh sửa",
            value: designs.filter((d) => d.status === "Cần chỉnh sửa").length,
            tone: "danger",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Cần chỉnh sửa" }),
          },
          {
            label: "Đã duyệt",
            value: designs.filter((d) => d.status === "Đã duyệt").length,
            tone: "success",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Đã duyệt" }),
          },
        ]}
      />
      <DataTable
        rows={designs as unknown as Record<string, unknown>[]}
        searchKeys={["id", "po", "productId", "status", "version"]}
        searchText={(r) => `${orderCustomerName(String(r.po))} ${productName(String(r.productId))}`}
        presetFilter={preset}
        filters={[{ key: "status", label: "Trạng thái", options: [...new Set(designs.map((d) => d.status))] }]}
        columns={[
          {
            key: "po",
            label: "PO / Khách",
            render: (r) => (
              <>
                <span className="tabular">{String(r.po)}</span>
                <small className="ceo-cell-sub">{orderCustomerName(String(r.po))}</small>
              </>
            ),
          },
          { key: "id", label: "Hồ sơ" },
          { key: "productId", label: "Mặt hàng", render: (r) => productName(String(r.productId)) },
          { key: "version", label: "Bản" },
          { key: "status", label: "TT", render: (r) => <Badge tone={r.tone as never}>{String(r.status)}</Badge> },
        ]}
        storageKey="sample-approve"
        exportName="duyet-mau"
        onRow={(r) => go(`#/thiet-ke/${r.id}`)}
      />
    </>
  );
}

export function DataEntryPage() {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  const entryStatuses = [...new Set(dataEntries.map((d) => d.status))];
  return (
    <>
      <Head
        title="Nhập liệu đầu vào"
        desc="Kế thừa đơn hàng + thiết kế đã duyệt. Nhập liệu / Sản xuất / QC xác nhận thông số đủ trước khi chuyển kế hoạch."
        actions={
          <>
            <ActionButton
              label="Chuyển kế hoạch"
              variant="default"
              title="Chuyển phiếu sang kế hoạch"
              fields={[
                {
                  name: "po",
                  label: "Phiếu / PO",
                  type: "select",
                  section: "Phiếu & kết quả kiểm tra",
                  options: dataEntries.map((d) => ({
                    value: d.po,
                    label: `${d.po} · ${d.id} · ${d.status} · ${productName(d.productId)}`,
                  })),
                },
                {
                  name: "check",
                  label: "Kết quả kiểm tra",
                  type: "select",
                  section: "Phiếu & kết quả kiểm tra",
                  options: ["Đủ thông tin — chuyển kế hoạch", "Thiếu thông tin — trả bộ phận"],
                  hint: "Thiếu thông tin cần ghi rõ nội dung trả lại bộ phận.",
                },
                {
                  name: "note",
                  label: "Ghi chú / nội dung trả bộ phận",
                  type: "textarea",
                  section: "Ghi chú & trả bộ phận",
                  conditional: true,
                  hint: "Bắt buộc khi chọn Thiếu thông tin — trả bộ phận.",
                  placeholder: "Bắt buộc khi trả bộ phận — VD: Thiếu độ dày, màu, thông số trục in…",
                },
              ]}
              validate={(v) => {
                const errs: Record<string, string> = {};
                if (v.check.startsWith("Thiếu") && !v.note.trim()) {
                  errs.note = "Vui lòng ghi rõ thông tin còn thiếu để bộ phận bổ sung.";
                }
                return errs;
              }}
              summary={(v) => {
                const e = dataEntries.find((x) => x.po === v.po);
                if (!e) return null;
                const ret = v.check.startsWith("Thiếu");
                return (
                  <>
                    <div className="summary-row">
                      <span>Phiếu</span>
                      <strong>
                        {e.id} · {e.po} · {e.status}
                      </strong>
                    </div>
                    <div className={`summary-row${ret ? " summary-warn" : ""}`}>
                      <span>Bước tiếp theo</span>
                      <span>{ret ? "Trả bộ phận bổ sung thông tin — chưa lập kế hoạch." : "Chuyển Kế hoạch sản xuất để lập LSX."}</span>
                    </div>
                  </>
                );
              }}
              nextStep="Phiếu đủ thông tin chuyển sang Kế hoạch sản xuất; thiếu thông tin trả lại bộ phận."
            />
            <ActionButton
              label="Tạo phiếu nhập liệu"
              fields={[
                {
                  name: "po",
                  label: "PO",
                  type: "select",
                  section: "Nguồn dữ liệu",
                  options: orders.map((o) => ({
                    value: o.id,
                    label: `${o.id} · ${customerName(o.customerId)} · ${orderProductsLabel(o)}`,
                  })),
                  hint: "Kế thừa PO + thiết kế đã duyệt của cùng đơn.",
                },
                {
                  name: "product",
                  label: "Mặt hàng",
                  type: "select",
                  section: "Nguồn dữ liệu",
                  defaultValue: orders[0]?.productId ?? "",
                  options: (v) => {
                    const o = orders.find((x) => x.id === v.po);
                    return o
                      ? orderProductIds(o).map((id) => ({ value: id, label: `${id} · ${productName(id)}` }))
                      : products.map((p) => ({ value: p.id, label: `${p.id} · ${p.name}` }));
                  },
                  dependsOn: ["po"],
                  hint: "Lấy theo các mặt hàng của PO đã chọn.",
                },
                { name: "spec", label: "Quy cách / thông số chuẩn hóa", type: "textarea", section: "Thông số chuẩn hóa", hint: "Ghi rõ kích thước, độ dày, màu, đơn vị để tránh nhập sai khi sản xuất." },
                { name: "status", label: "Trạng thái", type: "select", section: "Thông số chuẩn hóa", options: ["Chờ thiết kế duyệt", "Đang nhập liệu", "Đủ thông tin"] },
              ]}
              nextStep="Phiếu mới chờ xác nhận thông số trước khi chuyển kế hoạch."
            />
          </>
        }
      />
      <KpiStrip
        items={[
          {
            label: "Tổng phiếu",
            value: dataEntries.length,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "status", value: "" }),
          },
          ...entryStatuses.map((status) => ({
            label: status,
            value: dataEntries.filter((d) => d.status === status).length,
            tone: status.includes("Chờ") ? ("warning" as Tone) : ("success" as Tone),
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: status }),
          })),
          {
            label: "PO có phiếu",
            value: new Set(dataEntries.map((d) => d.po)).size,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "status", value: "" }),
          },
        ]}
      />
      <DataTable
        rows={dataEntries as unknown as Record<string, unknown>[]}
        searchKeys={["id", "po", "productId", "status"]}
        searchText={(r) => `${orderCustomerName(String(r.po))} ${productName(String(r.productId))}`}
        presetFilter={preset}
        filters={[{ key: "status", label: "Trạng thái", options: entryStatuses }]}
        columns={[
          { key: "id", label: "Phiếu" },
          {
            key: "po",
            label: "PO / Khách",
            render: (r) => (
              <>
                <span className="tabular">{String(r.po)}</span>
                <small className="ceo-cell-sub">{orderCustomerName(String(r.po))}</small>
              </>
            ),
          },
          { key: "productId", label: "Mặt hàng", render: (r) => productName(String(r.productId)) },
          { key: "status", label: "TT", render: (r) => <Badge tone={r.tone as never}>{String(r.status)}</Badge> },
        ]}
        storageKey="data-entries"
        exportName="nhap-lieu"
        onRow={(r) => go(`#/don-hang/${r.po}`)}
      />
    </>
  );
}

export function PurchasePage() {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  return (
    <>
      <Head
        title="Mua hàng"
        desc="Phân biệt mua theo PO và mua dự trữ. Yêu cầu / đơn mua liên kết tồn kho + kế hoạch; lịch sử NCC, trả hàng, công nợ NCC bổ sung khi có số liệu."
        actions={
          <>
            <ActionButton
              label="Tạo đơn mua"
              variant="default"
              fields={[
                { name: "type", label: "Loại", type: "select", section: "Loại mua & liên kết", options: ["Theo PO", "Dự trữ"] },
                {
                  name: "po",
                  label: "PO liên kết",
                  type: "select",
                  section: "Loại mua & liên kết",
                  options: (v) =>
                    v.type === "Theo PO"
                      ? orders
                          .filter((o) => o.status !== "Đã giao")
                          .map((o) => ({ value: o.id, label: `${o.id} · ${orderProductsLabel(o)}` }))
                      : [{ value: "—", label: "Không áp dụng (mua dự trữ)" }],
                  dependsOn: ["type"],
                  hint: (v) => (v.type === "Theo PO" ? "Bắt buộc chọn PO khi mua theo PO." : "Mua dự trữ — không gắn PO."),
                },
                { name: "nvl", label: "Nguyên vật liệu", type: "select", section: "Nhu cầu", options: materials.map((m) => ({ value: m.id, label: `${m.id} · ${m.name} (${m.unit})` })) },
                { name: "qty", label: "Số lượng", unit: "kg", section: "Nhu cầu", placeholder: "VD 1.200" },
                { name: "supplier", label: "Nhà cung cấp", type: "select", section: "Nhà cung cấp", options: suppliers.map((s) => s.name) },
              ]}
              validate={(v) => {
                const errs: Record<string, string> = {};
                const qty = parseViNumber(v.qty);
                if (v.qty && (qty === null || qty <= 0)) errs.qty = "Số lượng phải là số lớn hơn 0 kg.";
                if (v.type === "Theo PO" && (!v.po || v.po === "—")) errs.po = "Mua theo PO phải chọn PO liên kết.";
                return errs;
              }}
              summary={(v) => {
                const qty = parseViNumber(v.qty);
                if (!v.nvl || qty === null || qty <= 0) return null;
                return (
                  <>
                    <div className="summary-row">
                      <span>Loại mua</span>
                      <strong>
                        {v.type} · {v.po && v.po !== "—" ? v.po : "không gắn PO"}
                      </strong>
                    </div>
                    <div className="summary-row">
                      <span>Nhu cầu</span>
                      <span>
                        {materialLabel(v.nvl)} · {formatViNumber(qty)} kg
                      </span>
                    </div>
                  </>
                );
              }}
              nextStep="Đơn mua theo dõi trạng thái Chờ duyệt → Đã đặt NCC → Đã nhập; liên kết PO và tồn kho khi nhận hàng."
            />
            <ActionButton
              label="Tạo đề nghị mua"
              fields={[
                { name: "type", label: "Loại", type: "select", section: "Loại mua & liên kết", options: ["Theo PO", "Dự trữ"] },
                {
                  name: "po",
                  label: "PO liên quan",
                  type: "select",
                  section: "Loại mua & liên kết",
                  options: (v) =>
                    v.type === "Theo PO"
                      ? orders
                          .filter((o) => o.status !== "Đã giao")
                          .map((o) => ({ value: o.id, label: `${o.id} · ${orderProductsLabel(o)}` }))
                      : [{ value: "—", label: "Không áp dụng (mua dự trữ)" }],
                  dependsOn: ["type"],
                  hint: (v) => (v.type === "Theo PO" ? "Chọn PO phát sinh nhu cầu mua." : "Mua dự trữ — không gắn PO."),
                },
                { name: "nvl", label: "Nguyên vật liệu", type: "select", section: "Nhu cầu", options: materials.map((m) => `${m.id} · ${m.name} (${m.unit})`) },
                { name: "qty", label: "Số lượng", unit: "kg", section: "Nhu cầu", placeholder: "VD 900" },
                {
                  name: "reason",
                  label: "Lý do đề nghị",
                  type: "textarea",
                  section: "Ghi chú & lý do",
                  required: true,
                  placeholder: "VD: Tồn NVL-PP dưới ngưỡng tối thiểu, cần bù cho PO-1026…",
                },
              ]}
              validate={(v) => {
                const errs: Record<string, string> = {};
                const qty = parseViNumber(v.qty);
                if (v.qty && (qty === null || qty <= 0)) errs.qty = "Số lượng phải là số lớn hơn 0 kg.";
                if (v.type === "Theo PO" && (!v.po || v.po === "—")) errs.po = "Đề nghị mua theo PO phải chọn PO liên quan.";
                return errs;
              }}
              nextStep="Đề nghị mua chờ duyệt để chuyển thành đơn mua hoặc bổ sung kế hoạch mua."
            />
          </>
        }
      />
      <KpiStrip
        items={[
          {
            label: "Tổng yêu cầu / đơn mua",
            value: purchases.length,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "status", value: "" }),
          },
          {
            label: "Theo PO",
            value: purchases.filter((p) => p.type === "Theo PO").length,
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "type", value: "Theo PO" }),
          },
          {
            label: "Dự trữ",
            value: purchases.filter((p) => p.type === "Dự trữ").length,
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "type", value: "Dự trữ" }),
          },
          {
            label: "Chờ duyệt",
            value: purchases.filter((p) => p.status === "Chờ duyệt").length,
            tone: "warning",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Chờ duyệt" }),
          },
        ]}
      />
      <DataTable
        rows={purchases as unknown as Record<string, unknown>[]}
        searchKeys={["id", "type", "sku", "po", "status", "qty"]}
        searchText={(r) => materialLabel(String(r.sku))}
        presetFilter={preset}
        filters={[
          { key: "type", label: "Loại mua", options: [...new Set(purchases.map((p) => p.type))] },
          { key: "status", label: "Trạng thái", options: [...new Set(purchases.map((p) => p.status))] },
        ]}
        columns={[
          { key: "id", label: "Số" },
          { key: "type", label: "Loại" },
          { key: "po", label: "PO" },
          {
            key: "sku",
            label: "NVL",
            render: (r) => (
              <>
                <span className="tabular">{String(r.sku)}</span>
                <small className="ceo-cell-sub">{materialLabel(String(r.sku))}</small>
              </>
            ),
          },
          { key: "qty", label: "SL", align: "right" },
          { key: "status", label: "TT", render: (r) => <Badge tone={r.tone as never}>{String(r.status)}</Badge> },
        ]}
        storageKey="purchases"
        exportName="mua-hang"
        onRow={(r) => go(r.po && r.po !== "—" ? `#/don-hang/${r.po}` : "#/kho/nvl")}
      />
    </>
  );
}

const GANTT_DAYS = ["21/12", "22/12", "23/12", "24/12", "25/12", "26/12", "27/12", "28/12"];

function ganttSpan(po: string, stage: StageId) {
  const order = orders.find((o) => o.id === po);
  const due = order?.due ?? "2026-12-28";
  const dueDay = Number(due.slice(-2));
  const stageShift = { thoi: 0, "chia-cuon": 1, in: 2, cat: 3 }[stage];
  const end = Math.min(7, Math.max(1, dueDay - 21 + 1));
  const start = Math.max(0, end - 2 - (stageShift % 2));
  return { start, span: Math.max(1, end - start) };
}

function PlanTable({ presetFilter }: { presetFilter?: { key: string; value: string } | null }) {
  return (
    <DataTable
      rows={workOrders as unknown as Record<string, unknown>[]}
      searchKeys={["id", "po", "productId", "machine", "stage", "status", "shift"]}
      searchText={(r) =>
        `${orderCustomerName(String(r.po))} ${productName(String(r.productId))} ${machineName(String(r.machine))}`
      }
      presetFilter={presetFilter}
      filters={[
        { key: "status", label: "Trạng thái", options: [...new Set(workOrders.map((w) => w.status))] },
        {
          key: "stage",
          label: "Công đoạn",
          options: (Object.keys(STAGE_LABEL) as StageId[]).map((s) => ({ value: s, label: STAGE_LABEL[s] })),
        },
      ]}
      columns={[
        { key: "id", label: "LSX" },
        { key: "po", label: "PO", priority: "secondary" },
        {
          key: "productId",
          label: "Mặt hàng",
          priority: "secondary",
          render: (r) => productName(String(r.productId)),
          exportValue: (r) => `${String(r.productId)} · ${productName(String(r.productId))}`,
        },
        {
          key: "stage",
          label: "Công đoạn",
          priority: "primary",
          render: (r) => STAGE_LABEL[r.stage as StageId],
          exportValue: (r) => STAGE_LABEL[r.stage as StageId] ?? String(r.stage),
        },
        { key: "planKg", label: "KH (kg)", align: "right", priority: "secondary" },
        { key: "actualKg", label: "TT (kg)", align: "right", priority: "secondary" },
        {
          key: "progress",
          label: "Tiến độ",
          align: "right",
          priority: "secondary",
          render: (r) => {
            const plan = Number(r.planKg) || 0;
            const actual = Number(r.actualKg) || 0;
            const value = plan > 0 ? Math.min(100, Math.round((actual / plan) * 100)) : 0;
            return (
              <div className="dash-progress">
                <span className="dash-progress-track">
                  <span
                    style={{
                      width: `${value}%`,
                      background: value >= 100 ? "#15803d" : value > 0 ? "var(--erp-primary)" : "#c9ced4",
                    }}
                  />
                </span>
                <b className="tabular">{value}%</b>
              </div>
            );
          },
        },
        { key: "status", label: "TT", priority: "primary", render: (r) => <Badge tone={r.statusTone as never}>{String(r.status)}</Badge> },
      ]}
      storageKey="work-orders"
      exportName="lenh-san-xuat"
      onRow={(r) => go(`#/lenh-san-xuat/${r.id}`)}
    />
  );
}

function WorkOrderKpis({ setPreset }: { setPreset: (p: { key: string; value: string }) => void }) {
  return (
    <KpiStrip
      items={[
        {
          label: "Tổng lệnh",
          value: workOrders.length,
          hint: "Bấm để xem tất cả",
          onClick: () => setPreset({ key: "status", value: "" }),
        },
        {
          label: "Đang chạy",
          value: workOrders.filter((w) => w.status === "Đang thực hiện").length,
          hint: "Bấm để lọc bảng",
          onClick: () => setPreset({ key: "status", value: "Đang thực hiện" }),
        },
        {
          label: "Chờ lệnh",
          value: workOrders.filter((w) => w.status === "Chờ").length,
          tone: "warning",
          hint: "Bấm để lọc bảng",
          onClick: () => setPreset({ key: "status", value: "Chờ" }),
        },
        {
          label: "Chờ QC",
          value: workOrders.filter((w) => w.status === "Chờ QC").length,
          tone: "warning",
          hint: "Bấm để lọc bảng",
          onClick: () => setPreset({ key: "status", value: "Chờ QC" }),
        },
        {
          label: "Hoàn thành",
          value: workOrders.filter((w) => w.status === "Hoàn thành").length,
          tone: "success",
          hint: "Bấm để lọc bảng",
          onClick: () => setPreset({ key: "status", value: "Hoàn thành" }),
        },
      ]}
    />
  );
}

export function PlanPage() {
  const preview = workOrders.slice(0, 8);
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  return (
    <>
      <Head
        title="Kế hoạch sản xuất"
        desc="Lập theo từng công đoạn. Lệnh đang chạy / chờ / hoàn thành. Chia nhỏ sản lượng cuốn chiếu và đổi ưu tiên theo điều phối."
        actions={
          <>
            <ActionButton
              label="Điều chỉnh ưu tiên"
              variant="default"
              title="Điều chỉnh ưu tiên lệnh"
              fields={[
                {
                  name: "lsx",
                  label: "Lệnh sản xuất",
                  type: "select",
                  section: "Lệnh & mức ưu tiên",
                  options: workOrders.map((w) => ({
                    value: w.id,
                    label: `${w.id} · ${w.po} · ${STAGE_LABEL[w.stage]} · ${w.status} · ${productName(w.productId)}`,
                  })),
                },
                { name: "priority", label: "Mức ưu tiên", type: "select", section: "Lệnh & mức ưu tiên", options: ["Bình thường", "Ưu tiên", "Gấp — theo PO trễ hạn"] },
                {
                  name: "reason",
                  label: "Lý do điều chỉnh",
                  type: "textarea",
                  section: "Lý do điều phối",
                  required: true,
                  placeholder: "VD: PO-1025 sắp đến hạn, ưu tiên chạy trước ca 2…",
                },
              ]}
              validate={(v) => {
                const errs: Record<string, string> = {};
                if (!v.reason.trim()) errs.reason = "Vui lòng ghi lý do điều chỉnh ưu tiên.";
                return errs;
              }}
              summary={(v) => {
                const w = workOrders.find((x) => x.id === v.lsx);
                if (!w) return null;
                return (
                  <>
                    <div className="summary-row">
                      <span>Lệnh</span>
                      <strong>
                        {w.id} · {w.po} · {STAGE_LABEL[w.stage]}
                      </strong>
                    </div>
                    <div className="summary-row">
                      <span>Ưu tiên mới</span>
                      <span>
                        {v.priority} · KH {w.planKg} kg / TT {w.actualKg} kg
                      </span>
                    </div>
                  </>
                );
              }}
              nextStep="Mức ưu tiên dùng khi điều phối thứ tự lệnh theo công đoạn và hạn PO."
            />
            <CreateLsxAction />
          </>
        }
      />
      <WorkOrderKpis setPreset={setPreset} />
      <div className="panel vantus-card schedule-card">
        <div className="schedule-head">
          <div>
            <h2>Lịch công đoạn</h2>
            <p>21/12 – 28/12/2026 · suy từ hạn PO, không phải lịch máy thật</p>
          </div>
          <div className="schedule-modes">
            <span className="on">Tuần</span>
            <span>Tháng</span>
          </div>
        </div>
        <div className="gantt">
          <div className="gantt-head">
            <span>Lệnh / công đoạn</span>
            {GANTT_DAYS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          {preview.map((w) => {
            const { start, span } = ganttSpan(w.po, w.stage);
            return (
              <div className="gantt-row" key={w.id}>
                <span>
                  {w.id}
                  <div>
                    {STAGE_LABEL[w.stage]} · {w.po}
                  </div>
                </span>
                <div className="gantt-track">
                  <button
                    type="button"
                    className={`gantt-bar${w.status === "Đang thực hiện" ? " run" : w.status === "Chờ" ? " wait" : ""}`}
                    style={{ left: `${(start / 8) * 100}%`, width: `${(span / 8) * 100}%` }}
                    onClick={() => go(`#/lenh-san-xuat/${w.id}`)}
                  >
                    {STAGE_LABEL[w.stage]}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <p className="ceo-footnote" style={{ margin: "0 0.75rem 0.75rem" }}>
          Mỗi lệnh gắn 1 PO và 1 công đoạn; bấm dòng/thanh lịch để mở chi tiết lệnh và quan hệ đơn hàng.
        </p>
      </div>
      <PlanTable presetFilter={preset} />
    </>
  );
}

export function WorkOrdersPage() {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  return (
    <>
      <Head
        title="Lệnh sản xuất"
        desc="Lệnh theo PO và công đoạn. Bấm dòng để xem chi tiết."
        actions={<CreateLsxAction />}
      />
      <WorkOrderKpis setPreset={setPreset} />
      <PlanTable presetFilter={preset} />
    </>
  );
}

export function WorkOrderDetail({ id }: { id: string }) {
  const w = workOrders.find((x) => x.id === id);
  if (!w) return <div className="empty">Không thấy lệnh {id}.</div>;
  const order = orders.find((o) => o.id === w.po);
  const product = products.find((p) => p.id === w.productId);
  const machine = machines.find((m) => m.id === w.machine);
  const samePo = workOrders.filter((x) => x.po === w.po);
  const steps = workflowForPo(w.po);
  const mats = relatedMaterials(product);
  const matIds = mats.map((m) => m.id);
  const nvlLots = lotsForMaterials(matIds);
  const productLots = lotsForProduct(w.productId);
  const qc = qcRecords.filter((q) => q.po === w.po);
  const poDefects = defects.filter((d) => d.po === w.po);
  const sups = relatedSuppliers(product);
  const supplierRows = sups.length > 0 ? sups : suppliers;
  const poPurchases = purchases.filter((p) => p.po === w.po || matIds.includes(p.sku));
  const deliveries = supplierDeliveries.filter((d) => supplierRows.some((s) => s.id === d.supplierId));
  const design = designs.find((d) => d.po === w.po);
  const entry = dataEntries.find((e) => e.po === w.po);
  const history = auditLogs.filter((a) => a.target === w.id || a.target === w.po || a.action.includes(w.id));
  const diff = w.actualKg - w.planKg;
  const progress = Math.min(100, Math.round((w.actualKg / (w.planKg || 1)) * 100));

  return (
    <>
      <div className="panel vantus-card record-card">
        <div className="record-top">
          <div className="record-main">
            <span className="record-eyebrow">Hồ sơ lệnh sản xuất</span>
            <div className="record-title">
              <span className="tabular">{w.id}</span>
              <Badge tone={w.statusTone}>{w.status}</Badge>
            </div>
            <p className="record-sub">
              {w.po} · {product ? `${product.id} · ${product.name}` : w.productId} · Công đoạn {STAGE_LABEL[w.stage]}
            </p>
          </div>
          <div className="record-actions">
            <button type="button" className="btn" onClick={() => go("#/xuong")}>
              Mở báo cáo xưởng
            </button>
            <ActionButton
              label="Cập nhật tiến độ"
              title="Cập nhật tiến độ lệnh sản xuất"
              fields={[
                {
                  name: "actual",
                  label: "Sản lượng thực tế",
                  unit: "kg",
                  section: "Sản lượng & ca",
                  defaultValue: String(w.actualKg),
                  hint: `Kế hoạch ${fmtNum(w.planKg)} kg. Số liệu đầu ra chi tiết (đạt / phế phẩm / trả về / hao hụt) báo tại màn công đoạn hoặc Báo cáo xưởng.`,
                },
                { name: "shift", label: "Ca", type: "select", section: "Sản lượng & ca", options: ["Ca 1", "Ca 2"], defaultValue: w.shift === "—" ? "Ca 1" : w.shift },
                {
                  name: "status",
                  label: "Trạng thái",
                  type: "select",
                  section: "Trạng thái & ghi chú",
                  options: ["Chờ", "Đang thực hiện", "Hoàn thành", "Chờ QC"],
                  defaultValue: w.status,
                },
                { name: "note", label: "Ghi chú", type: "textarea", section: "Trạng thái & ghi chú" },
              ]}
              validate={(v) => {
                const errs: Record<string, string> = {};
                const actual = parseViNumber(v.actual);
                if (v.actual && (actual === null || actual < 0)) errs.actual = "Sản lượng thực tế phải là số không âm (kg).";
                if (v.status === "Hoàn thành" && actual !== null && actual <= 0) {
                  errs.actual = "Không thể chuyển Hoàn thành khi sản lượng thực tế = 0 kg.";
                }
                return errs;
              }}
              summary={(v) => {
                const actual = parseViNumber(v.actual);
                if (actual === null) return null;
                const diff = actual - w.planKg;
                const pctDone = w.planKg > 0 ? Math.round((actual / w.planKg) * 100) : 0;
                return (
                  <>
                    <div className="summary-row">
                      <span>Tiến độ theo kế hoạch</span>
                      <strong>
                        {fmtNum(actual)} / {fmtNum(w.planKg)} kg ({pctDone}%)
                      </strong>
                    </div>
                    <div className={`summary-row${diff < 0 ? " summary-warn" : ""}`}>
                      <span>Chênh lệch</span>
                      <span>
                        {diff > 0 ? "+" : ""}
                        {fmtNum(diff)} kg
                      </span>
                    </div>
                    {v.status === "Hoàn thành" && actual < w.planKg ? (
                      <div className="summary-warn">
                        Thực tế thấp hơn kế hoạch {fmtNum(Math.abs(diff))} kg — kiểm tra cân bằng đầu ra trước khi chốt lệnh.
                      </div>
                    ) : null}
                  </>
                );
              }}
              nextStep="Cân bằng Xuất SX = Đạt + Phế phẩm + Trả về + Hao hụt được kiểm tra tại màn công đoạn / Báo cáo xưởng."
            />
          </div>
        </div>
        <dl className="record-meta">
          <div>
            <dt>Đơn hàng (PO)</dt>
            <dd>
              <button type="button" className="btn-ghost" onClick={() => go(`#/don-hang/${w.po}`)}>
                {w.po}
              </button>
            </dd>
          </div>
          <div>
            <dt>Khách hàng</dt>
            <dd>
              {order ? (
                <button type="button" className="btn-ghost" onClick={() => go(`#/khach-hang/${order.customerId}`)}>
                  {customerName(order.customerId)}
                </button>
              ) : (
                "—"
              )}
            </dd>
          </div>
          <div>
            <dt>Mặt hàng</dt>
            <dd>
              <button type="button" className="btn-ghost" onClick={() => go(`#/mat-hang/${w.productId}`)}>
                {w.productId}
              </button>
            </dd>
          </div>
          <div>
            <dt>Máy</dt>
            <dd>{machineName(w.machine)}</dd>
          </div>
          <div>
            <dt>Công đoạn</dt>
            <dd>{STAGE_LABEL[w.stage]}</dd>
          </div>
          <div>
            <dt>Ca làm việc</dt>
            <dd>{w.shift}</dd>
          </div>
          <div>
            <dt>Kế hoạch</dt>
            <dd className="tabular">{w.planKg} kg</dd>
          </div>
          <div>
            <dt>Thực tế</dt>
            <dd className="tabular">{w.actualKg} kg</dd>
          </div>
          <div>
            <dt>Chênh lệch</dt>
            <dd className="tabular">{diff > 0 ? `+${diff}` : diff} kg</dd>
          </div>
        </dl>
      </div>

      <HandoffCard po={w.po} />

      <div className="panel vantus-card detail-tabs-card">
        <Tabs.Root defaultValue="overview">
          <Tabs.List className="tabs" aria-label="Thông tin lệnh sản xuất">
            <Tabs.Trigger className="tab" value="overview">
              Tổng quan
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="order">
              Đơn hàng
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="materials">
              Nguyên vật liệu ({mats.length})
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="suppliers">
              Nhà cung cấp ({supplierRows.length})
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="stock">
              Kho &amp; lô ({productLots.length + nvlLots.length})
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="qc">
              QC ({qc.length + poDefects.length})
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="machine">
              Máy &amp; thông số
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="history">
              Lịch sử ({history.length})
            </Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="overview" className="tab-panel detail-body">
            <div className="detail-grid-2">
              <div className="detail-sub">
                <SectionHeader title="Thông tin lệnh" action={<Badge tone={w.statusTone}>{w.status}</Badge>} />
                <dl className="attr-grid">
                  <div>
                    <dt>Mã lệnh</dt>
                    <dd className="tabular">{w.id}</dd>
                  </div>
                  <div>
                    <dt>PO</dt>
                    <dd className="tabular">{w.po}</dd>
                  </div>
                  <div>
                    <dt>Mặt hàng</dt>
                    <dd>{product ? `${product.id} · ${product.name}` : w.productId}</dd>
                  </div>
                  <div>
                    <dt>Công đoạn</dt>
                    <dd>{STAGE_LABEL[w.stage]}</dd>
                  </div>
                  <div>
                    <dt>Máy</dt>
                    <dd>
                      {machineName(w.machine)} <span className="tabular">({w.machine})</span>
                    </dd>
                  </div>
                  <div>
                    <dt>Ca</dt>
                    <dd>{w.shift}</dd>
                  </div>
                  <div>
                    <dt>Kế hoạch</dt>
                    <dd className="tabular">{w.planKg} kg</dd>
                  </div>
                  <div>
                    <dt>Thực tế</dt>
                    <dd className="tabular">{w.actualKg} kg</dd>
                  </div>
                  <div>
                    <dt>Trạng thái</dt>
                    <dd>
                      <Badge tone={w.statusTone}>{w.status}</Badge>
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Tiến độ &amp; liên kết" action={<span className="chip">{pct(w.actualKg, w.planKg)} KH</span>} />
                <dl className="attr-grid">
                  <div>
                    <dt>Đơn hàng</dt>
                    <dd>
                      <button type="button" className="btn-ghost" onClick={() => go(`#/don-hang/${w.po}`)}>
                        {w.po}
                      </button>
                    </dd>
                  </div>
                  <div>
                    <dt>Khách hàng</dt>
                    <dd>{order ? customerName(order.customerId) : "—"}</dd>
                  </div>
                  <div>
                    <dt>Hạn giao PO</dt>
                    <dd className="tabular">{order?.due ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>Hồ sơ thiết kế</dt>
                    <dd>
                      {design ? (
                        <button type="button" className="btn-ghost" onClick={() => go(`#/thiet-ke/${design.id}`)}>
                          {design.id} · {design.version}
                        </button>
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Nhập liệu</dt>
                    <dd>{entry?.id ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>Hao hụt / năng suất</dt>
                    <dd>{STAGE_PERFORMANCE[w.stage]}</dd>
                  </div>
                </dl>
                <div className="meter-list">
                  <div className="meter-row">
                    <header>
                      <span>Thực tế / kế hoạch</span>
                      <b className="tabular">
                        {w.actualKg} / {w.planKg} kg
                      </b>
                    </header>
                    <div className="meter-track" role="img" aria-label={`Tiến độ ${progress}%`}>
                      <span style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="detail-sub">
              <SectionHeader title="Lệnh khác cùng PO" action={<span className="chip">{samePo.length} lệnh</span>} />
              <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                <MiniTable
                  cols={["LSX", "Công đoạn", "Máy", "KH kg", "TT kg", "Trạng thái"]}
                  rows={samePo.map((x) => [
                    <button key={x.id} type="button" className="btn-ghost" onClick={() => go(`#/lenh-san-xuat/${x.id}`)}>
                      {x.id}
                    </button>,
                    STAGE_LABEL[x.stage],
                    machineName(x.machine),
                    <span key="plan" className="tabular">
                      {x.planKg}
                    </span>,
                    <span key="actual" className="tabular">
                      {x.actualKg}
                    </span>,
                    <Badge key="status" tone={x.statusTone}>
                      {x.status}
                    </Badge>,
                  ])}
                />
              </div>
            </div>
          </Tabs.Content>

          <Tabs.Content value="order" className="tab-panel detail-body">
            {order ? (
              <>
                <div className="detail-grid-2">
                  <div className="detail-sub">
                    <SectionHeader
                      title="Đơn hàng"
                      action={
                        <button type="button" className="btn" onClick={() => go(`#/don-hang/${order.id}`)}>
                          Mở hồ sơ PO
                        </button>
                      }
                    />
                    <dl className="attr-grid">
                      <div>
                        <dt>PO</dt>
                        <dd className="tabular">{order.id}</dd>
                      </div>
                      <div>
                        <dt>Khách hàng</dt>
                        <dd>{customerName(order.customerId)}</dd>
                      </div>
                      <div>
                        <dt>Mặt hàng</dt>
                        <dd>{orderProductsLabel(order)}</dd>
                      </div>
                      <div>
                        <dt>Sản lượng PO</dt>
                        <dd className="tabular">
                          {order.qtyKg} kg
                          {orderItemsList(order).length > 1 ? (
                            <span className="ceo-cell-sub" style={{ display: "block" }}>
                              {orderItemsList(order).length} dòng hàng
                            </span>
                          ) : null}
                        </dd>
                      </div>
                      <div>
                        <dt>Hạn giao</dt>
                        <dd className="tabular">
                          {fmtDate(order.due)}{" "}
                          <Badge tone={order.dueTone}>
                            {order.dueTone === "danger" ? "Quá hạn" : order.dueTone === "warning" ? "Sắp đến hạn" : order.dueTone === "success" ? "Đã giao" : "Còn hạn"}
                          </Badge>
                        </dd>
                      </div>
                      <div>
                        <dt>Trạng thái</dt>
                        <dd>
                          <Badge tone={order.statusTone}>{order.status}</Badge>
                        </dd>
                      </div>
                      <div>
                        <dt>Công đoạn hiện tại</dt>
                        <dd>{order.stage}</dd>
                      </div>
                      <div>
                        <dt>Kinh doanh</dt>
                        <dd>{order.sales}</dd>
                      </div>
                    </dl>
                  </div>
                  <div className="detail-sub">
                    <SectionHeader
                      title="Luồng xuyên suốt PO"
                      action={
                        <span className="chip">
                          {steps.filter((s) => s.tone === "success").length}/{steps.length} bước
                        </span>
                      }
                    />
                    <ul className="detail-timeline">
                      {steps.map((s) => (
                        <li key={s.name}>
                          <span className={`dot ${s.tone}`} />
                          <div>{s.name}</div>
                          <Badge tone={s.tone}>{s.state}</Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="detail-sub">
                  <SectionHeader title="Thiết kế &amp; nhập liệu" action={<span className="chip">Trước sản xuất</span>} />
                  <dl className="attr-grid">
                    <div>
                      <dt>Hồ sơ thiết kế</dt>
                      <dd>
                        {design ? (
                          <button type="button" className="btn-ghost" onClick={() => go(`#/thiet-ke/${design.id}`)}>
                            {design.id} · {design.version}
                          </button>
                        ) : (
                          "—"
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Trạng thái thiết kế</dt>
                      <dd>{design ? <Badge tone={design.tone}>{design.status}</Badge> : "—"}</dd>
                    </div>
                    <div>
                      <dt>Phiếu nhập liệu</dt>
                      <dd>{entry ? `${entry.id} · ${entry.status}` : "—"}</dd>
                    </div>
                  </dl>
                </div>
              </>
            ) : (
              <div className="detail-empty">Không tìm thấy đơn hàng {w.po} trong dữ liệu minh họa.</div>
            )}
          </Tabs.Content>

          <Tabs.Content value="materials" className="tab-panel detail-body">
            <div className="detail-stack">
              <div className="detail-sub">
                <SectionHeader
                  title="Nguyên vật liệu cho mặt hàng"
                  action={<span className="chip">{product ? product.material : "—"}</span>}
                />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã NVL", "Tên", "Nhóm", "ĐVT", "Tồn kho NVL", "Định mức", "Hao hụt", "Ghi chú"]}
                    rows={mats.map((m) => [
                      <span key="id" className="tabular">
                        {m.id}
                      </span>,
                      m.name,
                      m.group,
                      m.unit,
                      <span key="stock" className="tabular">
                        {materialStock(m.id)} {m.unit}
                      </span>,
                      <span key="norm" className="tabular">
                        {materialSpec(m.id).norm}
                      </span>,
                      <span key="waste" className="tabular">
                        {materialSpec(m.id).waste}
                      </span>,
                      product && product.print && m.id === "NVL-INK" ? "Vật tư in" : `Dùng cho ${product?.id ?? w.productId}`,
                    ])}
                    empty="Chưa map NVL cho mặt hàng này."
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Đề nghị / đơn mua liên quan" action={<span className="chip">{poPurchases.length} chứng từ</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã", "Loại", "PO", "NVL", "SL", "Trạng thái"]}
                    rows={poPurchases.map((p) => [
                      <span key="id" className="tabular">
                        {p.id}
                      </span>,
                      p.type,
                      <span key="po" className="tabular">
                        {p.po}
                      </span>,
                      <span key="sku" className="tabular">
                        {p.sku}
                      </span>,
                      p.qty,
                      <Badge key="tone" tone={p.tone}>
                        {p.status}
                      </Badge>,
                    ])}
                    empty="Chưa có đề nghị mua gắn PO / NVL của lệnh (minh họa)."
                  />
                </div>
              </div>
              <p className="note">
                Mapping NVL theo chất liệu mặt hàng và vật tư in. Định mức / hao hụt theo quy chuẩn từng NVL.
              </p>
            </div>
          </Tabs.Content>

          <Tabs.Content value="suppliers" className="tab-panel detail-body">
            <div className="detail-stack">
              <div className="detail-sub">
                <SectionHeader
                  title="Nhà cung cấp liên quan"
                  action={<span className="chip">{sups.length > 0 ? `Theo ${product?.material ?? "mặt hàng"}` : "Chưa map"}</span>}
                />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã NCC", "Nhà cung cấp", "Hàng cung cấp", "Trạng thái", "Liên hệ với lệnh"]}
                    rows={supplierRows.map((s) => [
                      <span key="id" className="tabular">
                        {s.id}
                      </span>,
                      s.name,
                      s.item,
                      <Badge key="status" tone={s.status === "Đang giao dịch" ? "success" : "neutral"}>
                        {s.status}
                      </Badge>,
                      s.item.toLowerCase().includes("trục in")
                        ? `Trục in cho công đoạn ${STAGE_LABEL[w.stage]}`
                        : `NVL ${product?.material ?? "chính"}`,
                    ])}
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Giao dịch / trả hàng NCC" action={<span className="chip">{deliveries.length} giao dịch</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã GD", "Nhà cung cấp", "Loại", "Hàng", "SL", "Ngày", "Trạng thái"]}
                    rows={deliveries.map((d) => {
                      const sup = suppliers.find((s) => s.id === d.supplierId);
                      return [
                        <span key="id" className="tabular">
                          {d.id}
                        </span>,
                        sup?.name ?? d.supplierId,
                        d.type,
                        d.item,
                        <span key="qty" className="tabular">
                          {d.qty}
                        </span>,
                        <span key="date" className="tabular">
                          {d.date}
                        </span>,
                        <Badge key="tone" tone={d.tone}>
                          {d.status}
                        </Badge>,
                      ];
                    })}
                    empty="Chưa có giao dịch với nhà cung cấp của mặt hàng này."
                  />
                </div>
              </div>
            </div>
          </Tabs.Content>

          <Tabs.Content value="stock" className="tab-panel detail-body">
            <div className="detail-stack">
              <div className="detail-sub">
                <SectionHeader title="Lô BTP / TP của mặt hàng" action={<span className="chip">{productLots.length} lô</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã lô", "Mã hàng", "Kho", "SL", "ĐVT", "Trạng thái"]}
                    rows={productLots.map((l) => [
                      <span key="id" className="tabular">
                        {l.id}
                      </span>,
                      <span key="sku" className="tabular">
                        {l.sku}
                      </span>,
                      WAREHOUSE_LABEL[l.warehouse],
                      <span key="qty" className="tabular">
                        {l.qty}
                      </span>,
                      l.unit,
                      <Badge key="tone" tone={l.statusTone}>
                        {l.status}
                      </Badge>,
                    ])}
                    empty="Chưa có lô BTP / TP cho mặt hàng này (minh họa)."
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Lô nguyên liệu cấp cho lệnh" action={<span className="chip">{nvlLots.length} lô</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã lô", "Mã NVL", "Kho", "SL", "ĐVT", "Trạng thái"]}
                    rows={nvlLots.map((l) => [
                      <span key="id" className="tabular">
                        {l.id}
                      </span>,
                      <span key="sku" className="tabular">
                        {l.sku}
                      </span>,
                      WAREHOUSE_LABEL[l.warehouse],
                      <span key="qty" className="tabular">
                        {l.qty}
                      </span>,
                      l.unit,
                      <Badge key="tone" tone={l.statusTone}>
                        {l.status}
                      </Badge>,
                    ])}
                    empty="Chưa có lô NVL trong seed cho nhóm nguyên liệu này."
                  />
                </div>
              </div>
              <p className="note">
                Cân bằng kho: Xuất SX = Đạt + Phế phẩm + Trả về + Hao hụt. Hàng khách trả về và phế phẩm tách riêng khỏi tồn dùng sản xuất.
              </p>
            </div>
          </Tabs.Content>

          <Tabs.Content value="qc" className="tab-panel detail-body">
            <div className="detail-stack">
              <div className="detail-sub">
                <SectionHeader title="Phiếu kiểm QC theo PO" action={<span className="chip">{qc.length} phiếu</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Phiếu QC", "Lô", "Công đoạn", "Kết quả", "Người kiểm"]}
                    rows={qc.map((q) => [
                      <span key="id" className="tabular">
                        {q.id}
                      </span>,
                      <span key="lot" className="tabular">
                        {q.lot}
                      </span>,
                      q.stage,
                      <Badge key="tone" tone={q.resultTone}>
                        {q.result}
                      </Badge>,
                      q.inspector,
                    ])}
                    empty="Chưa có phiếu QC cho PO này (minh họa)."
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Lỗi ghi nhận" action={<span className="chip">{poDefects.length} lỗi</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã lỗi", "Công đoạn", "Mô tả", "SL", "Trạng thái"]}
                    rows={poDefects.map((d) => [
                      <span key="id" className="tabular">
                        {d.id}
                      </span>,
                      d.stage,
                      d.desc,
                      d.qty,
                      <Badge key="tone" tone={d.tone}>
                        {d.status}
                      </Badge>,
                    ])}
                    empty="Chưa ghi nhận lỗi cho PO này."
                  />
                </div>
              </div>
              <p className="note">
                Điểm kiểm QC online / offline linh hoạt theo mặt hàng — không mặc định 100%. Checklist gồm ngoại quan, kích thước, độ dày, màu in và độ kín đường hàn.
              </p>
            </div>
          </Tabs.Content>

          <Tabs.Content value="machine" className="tab-panel detail-body">
            <div className="detail-grid-2">
              <div className="detail-sub">
                <SectionHeader title="Máy của lệnh" action={<Badge tone="neutral">{STAGE_LABEL[w.stage]}</Badge>} />
                <dl className="attr-grid">
                  <div>
                    <dt>Mã máy</dt>
                    <dd className="tabular">{w.machine}</dd>
                  </div>
                  <div>
                    <dt>Tên máy</dt>
                    <dd>{machine?.name ?? machineName(w.machine)}</dd>
                  </div>
                  <div>
                    <dt>Công đoạn</dt>
                    <dd>{STAGE_LABEL[w.stage]}</dd>
                  </div>
                  <div>
                    <dt>Trạng thái máy</dt>
                    <dd>{machine?.status ?? "—"}</dd>
                  </div>
                </dl>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Thông số theo cấu hình" action={<span className="chip">Không tự điền</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Thông số", "Phạm vi", "Giá trị"]}
                    rows={machineParamPlaceholders.map((p) => [p.key, p.source, <b key="v">{p.value}</b>])}
                  />
                </div>
              </div>
            </div>
            <div className="detail-sub">
              <SectionHeader title={`Máy cùng công đoạn · ${STAGE_LABEL[w.stage]}`} />
              <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                <MiniTable
                  cols={["Mã máy", "Tên máy", "Trạng thái", "Đang dùng cho lệnh"]}
                  rows={machines
                    .filter((m) => m.stage === w.stage)
                    .map((m) => [
                      <span key="id" className="tabular">
                        {m.id}
                      </span>,
                      m.name,
                      <Badge key="st" tone={m.id === w.machine ? "info" : "neutral"}>
                        {m.status}
                      </Badge>,
                      m.id === w.machine ? "Lệnh này" : "—",
                    ])}
                />
              </div>
            </div>
            <p className="note">Thông số vận hành theo cấu hình mặt hàng – công đoạn – máy.</p>
          </Tabs.Content>

          <Tabs.Content value="history" className="tab-panel detail-body">
            <div className="detail-sub">
              <SectionHeader title="Nhật ký hệ thống liên quan" action={<span className="chip">{history.length} dòng</span>} />
              <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                <MiniTable
                  cols={["Thời điểm", "Người", "Thao tác", "Đối tượng"]}
                  rows={history.map((a) => [
                    <span key="t" className="tabular">
                      {a.time}
                    </span>,
                    a.user,
                    a.action,
                    <span key="target" className="tabular">
                      {a.target}
                    </span>,
                  ])}
                  empty="Chưa có dòng nhật ký gắn lệnh / PO này (demo). Cập nhật sản lượng thật sẽ ghi nhật ký theo phân quyền."
                />
              </div>
            </div>
          </Tabs.Content>
        </Tabs.Root>
      </div>
    </>
  );
}

export function MaterialNeedPage() {
  return (
    <>
      <Head
        title="Nhu cầu nguyên liệu"
        desc="Đối chiếu kế hoạch sản xuất với tồn NVL và định mức tiêu hao theo mặt hàng."
        actions={
          <>
            <ActionButton
              label="Cập nhật định mức"
              variant="default"
              title="Cập nhật định mức NVL"
              fields={[
                {
                  name: "sku",
                  label: "Mặt hàng",
                  type: "select",
                  section: "Phạm vi mặt hàng",
                  options: products.map((p) => ({ value: p.id, label: `${p.id} · ${p.name}` })),
                },
                {
                  name: "material",
                  label: "NVL chính",
                  type: "select",
                  section: "Phạm vi mặt hàng",
                  options: materials.map((m) => ({ value: m.id, label: `${m.id} · ${m.name} (${m.unit})` })),
                },
                {
                  name: "rate",
                  label: "Định mức tiêu hao",
                  unit: "kg NVL / kg SP",
                  section: "Định mức & hao hụt",
                  placeholder: "VD: 1,05",
                  hint: "Lượng NVL chính cần cho 1 kg thành phẩm.",
                },
                {
                  name: "waste",
                  label: "Tỷ lệ hao hụt",
                  unit: "%",
                  section: "Định mức & hao hụt",
                  placeholder: "VD: 2,5",
                  hint: "Tỷ lệ hao hụt bổ sung khi dự phòng NVL.",
                },
                { name: "note", label: "Căn cứ / ghi chú", type: "textarea", section: "Căn cứ & ghi chú", placeholder: "Không bắt buộc — VD: theo kết quả chạy thử ca 1." },
              ]}
              validate={(v) => {
                const errs: Record<string, string> = {};
                const rate = parseViNumber(v.rate);
                if (v.rate.trim() && (rate === null || rate <= 0)) errs.rate = "Định mức phải là số lớn hơn 0 (kg NVL / kg SP).";
                const waste = parseViNumber(v.waste);
                if (v.waste.trim() && (waste === null || waste < 0 || waste > 100)) errs.waste = "Tỷ lệ hao hụt phải nằm trong khoảng 0 – 100%.";
                return errs;
              }}
              summary={(v) => {
                const rate = parseViNumber(v.rate);
                const waste = parseViNumber(v.waste);
                if (!v.sku || !v.material || (rate === null && waste === null)) return null;
                const total = rate !== null && waste !== null ? rate * (1 + waste / 100) : null;
                return (
                  <>
                    <div className="summary-row">
                      <span>Áp dụng cho</span>
                      <strong>
                        {productName(v.sku)} · {v.material}
                      </strong>
                    </div>
                    <div className="summary-row">
                      <span>Định mức / hao hụt</span>
                      <span>
                        {rate !== null ? `${formatViNumber(rate)} kg/kg` : "—"}
                        {waste !== null ? ` · ${formatViNumber(waste)}%` : ""}
                      </span>
                    </div>
                    {total !== null ? (
                      <div className="summary-row">
                        <span>Tiêu hao dự phòng</span>
                        <span>{formatViNumber(total)} kg NVL / kg SP</span>
                      </div>
                    ) : null}
                  </>
                );
              }}
              nextStep="Định mức cập nhật dùng để tính nhu cầu NVL và đề nghị mua cho các PO liên quan."
            />
            <ActionButton
              label="Tạo đề nghị mua"
              title="Tạo đề nghị mua từ nhu cầu NVL"
              fields={[
                { name: "nvl", label: "Nguyên vật liệu", type: "select", section: "Nhu cầu mua", options: materials.map((m) => ({ value: m.id, label: `${m.id} · ${m.name} (${m.unit})` })) },
                { name: "qty", label: "Thiếu hụt cần mua", unit: "kg", section: "Nhu cầu mua", placeholder: "VD 900", hint: "Số lượng còn thiếu so với tồn + định mức." },
                {
                  name: "po",
                  label: "PO / kế hoạch liên quan",
                  type: "select",
                  section: "Liên kết & lý do",
                  defaultValue: "—",
                  options: [
                    { value: "—", label: "Bổ sung dự trữ (không gắn PO)" },
                    ...orders
                      .filter((o) => o.status !== "Đã giao")
                      .map((o) => ({ value: o.id, label: `${o.id} · ${orderProductsLabel(o)}` })),
                  ],
                },
                {
                  name: "reason",
                  label: "Lý do đề nghị",
                  type: "textarea",
                  section: "Liên kết & lý do",
                  required: true,
                  placeholder: "VD: NVL-PP tồn dưới ngưỡng tối thiểu cho các PO tuần này…",
                },
              ]}
              validate={(v) => {
                const errs: Record<string, string> = {};
                const qty = parseViNumber(v.qty);
                if (v.qty && (qty === null || qty <= 0)) errs.qty = "Số lượng cần mua phải là số lớn hơn 0 kg.";
                if (!v.reason.trim()) errs.reason = "Vui lòng ghi lý do đề nghị mua.";
                return errs;
              }}
              summary={(v) => {
                const qty = parseViNumber(v.qty);
                if (!v.nvl || qty === null || qty <= 0) return null;
                return (
                  <div className="summary-row">
                    <span>Đề nghị mua</span>
                    <strong>
                      {materialLabel(v.nvl)} · {formatViNumber(qty)} kg · {v.po && v.po !== "—" ? v.po : "dự trữ"}
                    </strong>
                  </div>
                );
              }}
              nextStep="Đề nghị mua chờ duyệt tại màn Mua hàng trước khi chuyển thành đơn mua."
            />
          </>
        }
      />
      <DataTable
        rows={lots.filter((l) => l.warehouse === "nvl") as unknown as Record<string, unknown>[]}
        searchKeys={["id", "sku"]}
        columns={[
          { key: "sku", label: "NVL" },
          { key: "id", label: "Lô" },
          { key: "qty", label: "Tồn" },
          { key: "unit", label: "ĐVT" },
          { key: "status", label: "TT", render: (r) => <Badge tone={r.statusTone as never}>{String(r.status)}</Badge> },
        ]}
        onRow={() => go("#/kho/nvl")}
      />
    </>
  );
}

export function ProgressPage() {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  return (
    <>
      <Head
        title="Theo dõi tiến độ"
        desc="So sánh sản lượng kế hoạch và thực tế theo lệnh; cập nhật cuốn chiếu theo công đoạn."
        actions={
          <ActionButton
            label="Cập nhật sản lượng"
            title="Cập nhật sản lượng thực tế"
            fields={[
              {
                name: "lsx",
                label: "Lệnh sản xuất",
                type: "select",
                section: "Lệnh & sản lượng",
                options: workOrders.map((w) => ({
                  value: w.id,
                  label: `${w.id} · ${w.po} · ${STAGE_LABEL[w.stage]} · KH ${fmtNum(w.planKg)} kg`,
                })),
              },
              {
                name: "actual",
                label: "Sản lượng thực tế",
                unit: "kg",
                section: "Lệnh & sản lượng",
                hint: "Nhập theo kg; cân bằng sản lượng: Xuất SX = Đạt + Phế phẩm + Trả về + Hao hụt.",
              },
              { name: "note", label: "Ghi chú", type: "textarea", section: "Ghi chú" },
            ]}
            validate={(v) => {
              const errs: Record<string, string> = {};
              const actual = parseViNumber(v.actual);
              if (v.actual && (actual === null || actual <= 0)) errs.actual = "Sản lượng thực tế phải là số lớn hơn 0 kg.";
              return errs;
            }}
            summary={(v) => {
              const w = workOrders.find((x) => x.id === v.lsx);
              const actual = parseViNumber(v.actual);
              if (!w || actual === null || actual <= 0) return null;
              const pctDone = w.planKg > 0 ? Math.round((actual / w.planKg) * 100) : 0;
              return (
                <>
                  <div className="summary-row">
                    <span>Tiến độ theo kế hoạch</span>
                    <strong>
                      {fmtNum(actual)} / {fmtNum(w.planKg)} kg ({pctDone}%)
                    </strong>
                  </div>
                  <div className={`summary-row${actual < w.planKg ? " summary-warn" : ""}`}>
                    <span>Chênh lệch</span>
                    <span>
                      {actual - w.planKg > 0 ? "+" : ""}
                      {fmtNum(actual - w.planKg)} kg
                    </span>
                  </div>
                </>
              );
            }}
            nextStep="Tiến độ lệnh cập nhật theo sản lượng thực tế cuốn chiếu từng công đoạn."
          />
        }
      />
      <WorkOrderKpis setPreset={setPreset} />
      <PlanTable presetFilter={preset} />
    </>
  );
}

export function StagePage({ stage }: { stage: StageId }) {
  const rows = workOrders.filter((w) => w.stage === stage);
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  const stageMachineIds = [...new Set(rows.map((w) => w.machine))];
  return (
    <>
      <Head
        title={STAGE_LABEL[stage]}
        desc={
          stage === "in"
            ? "Lệnh in chỉ áp dụng khi đơn hàng yêu cầu in — không bắt buộc với mọi đơn. Bấm dòng để xem lệnh chi tiết."
            : "Lệnh thuộc công đoạn. Cập nhật sản lượng thực tế và theo dõi cân bằng đầu ra."
        }
        actions={
          <ActionButton
            label="Cập nhật sản lượng"
            title={`Cập nhật sản lượng ${STAGE_LABEL[stage]}`}
            fields={[
              {
                name: "lsx",
                label: "Lệnh sản xuất",
                type: "select",
                section: "Lệnh & máy",
                options: rows.map((w) => ({ value: w.id, label: `${w.id} · ${w.po} · ${productName(w.productId)} · KH ${fmtNum(w.planKg)} kg` })),
              },
              {
                name: "machine",
                label: "Máy",
                type: "select",
                section: "Lệnh & máy",
                options: machines.filter((m) => m.stage === stage).map((m) => ({ value: m.id, label: `${m.id} · ${m.name} · ${m.status}` })),
              },
              { name: "shift", label: "Ca", type: "select", section: "Lệnh & máy", options: ["Ca 1", "Ca 2"] },
              { name: "actual", label: "Sản lượng thực tế (đạt)", unit: "kg", section: "Đầu ra & cân bằng", placeholder: "VD 950", hint: "Cân bằng: Xuất SX = Đạt + Phế phẩm + Trả về + Hao hụt." },
              { name: "scrap", label: "Phế phẩm", unit: "kg", section: "Đầu ra & cân bằng", defaultValue: "0" },
              { name: "returned", label: "Trả về công đoạn trước", unit: "kg", section: "Đầu ra & cân bằng", defaultValue: "0" },
              { name: "waste", label: "Hao hụt", unit: "kg", section: "Đầu ra & cân bằng", defaultValue: "0" },
              { name: "note", label: "Ghi chú", type: "textarea", section: "Ghi chú" },
            ]}
            validate={(v) => {
              const errs: Record<string, string> = {};
              const labels: [string, string][] = [
                ["actual", "Sản lượng đạt"],
                ["scrap", "Phế phẩm"],
                ["returned", "Trả về"],
                ["waste", "Hao hụt"],
              ];
              let total = 0;
              let hasValue = false;
              for (const [key, label] of labels) {
                const raw = v[key]?.trim() ?? "";
                if (!raw) continue;
                const n = parseViNumber(raw);
                if (n === null || n < 0) errs[key] = `${label} phải là số không âm (kg).`;
                else {
                  total += n;
                  hasValue = true;
                }
              }
              if (!errs.actual && !v.actual.trim()) errs.actual = "Nhập sản lượng đạt thực tế (kg).";
              if (!Object.keys(errs).length && hasValue && total <= 0) errs.actual = "Tổng đầu ra phải lớn hơn 0 kg.";
              return errs;
            }}
            summary={(v) => {
              const w = rows.find((x) => x.id === v.lsx);
              const actual = parseViNumber(v.actual);
              if (!w || actual === null || actual < 0) return null;
              const scrap = parseViNumber(v.scrap || "0") ?? 0;
              const returned = parseViNumber(v.returned || "0") ?? 0;
              const waste = parseViNumber(v.waste || "0") ?? 0;
              const total = actual + scrap + returned + waste;
              return (
                <>
                  <div className="summary-row">
                    <span>Tổng xuất SX dự kiến</span>
                    <strong>= {fmtNum(total)} kg</strong>
                  </div>
                  <div className="summary-row">
                    <span>Phân rã đầu ra</span>
                    <span>
                      Đạt {fmtNum(actual)} + Phế {fmtNum(scrap)} + Trả {fmtNum(returned)} + Hao {fmtNum(waste)}
                    </span>
                  </div>
                  <div className={`summary-row${total < w.planKg ? " summary-warn" : ""}`}>
                    <span>So với kế hoạch lệnh ({fmtNum(w.planKg)} kg)</span>
                    <span>
                      {total - w.planKg > 0 ? "+" : ""}
                      {fmtNum(total - w.planKg)} kg ({w.planKg > 0 ? Math.round((total / w.planKg) * 100) : 0}%)
                    </span>
                  </div>
                </>
              );
            }}
            nextStep="Sản lượng cập nhật vào lệnh; xưởng/QC đối chiếu cân bằng đầu ra trước khi chuyển công đoạn kế."
          />
        }
      />
      <KpiStrip
        items={[
          {
            label: "Tổng lệnh",
            value: rows.length,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "status", value: "" }),
          },
          {
            label: "Đang thực hiện",
            value: rows.filter((w) => w.status === "Đang thực hiện").length,
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Đang thực hiện" }),
          },
          {
            label: "Chờ lệnh",
            value: rows.filter((w) => w.status === "Chờ").length,
            tone: "neutral",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Chờ" }),
          },
          {
            label: "Chờ QC",
            value: rows.filter((w) => w.status === "Chờ QC").length,
            tone: "warning",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Chờ QC" }),
          },
          {
            label: "Hoàn thành",
            value: rows.filter((w) => w.status === "Hoàn thành").length,
            tone: "success",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Hoàn thành" }),
          },
        ]}
      />
      <DataTable
        rows={rows as unknown as Record<string, unknown>[]}
        searchKeys={["id", "po", "productId", "machine", "status", "shift"]}
        searchText={(r) =>
          `${orderCustomerName(String(r.po))} ${productName(String(r.productId))} ${machineName(String(r.machine))}`
        }
        presetFilter={preset}
        filters={[
          { key: "status", label: "Trạng thái", options: [...new Set(rows.map((w) => w.status))] },
          {
            key: "machine",
            label: "Máy",
            options: stageMachineIds.map((id) => ({ value: id, label: machineName(id) })),
          },
        ]}
        columns={[
          { key: "id", label: "LSX" },
          { key: "po", label: "PO" },
          { key: "productId", label: "Mặt hàng", render: (r) => productName(String(r.productId)) },
          { key: "machine", label: "Máy", render: (r) => machineName(String(r.machine)) },
          { key: "planKg", label: "KH (kg)", align: "right" },
          { key: "actualKg", label: "TT (kg)", align: "right" },
          { key: "shift", label: "Ca" },
          { key: "status", label: "TT", render: (r) => <Badge tone={r.statusTone as never}>{String(r.status)}</Badge> },
        ]}
        storageKey={`stage-${stage}`}
        exportName={`cong-doan-${stage}`}
        onRow={(r) => go(`#/lenh-san-xuat/${r.id}`)}
      />
      <p className="ceo-footnote">
        Cân bằng sản lượng: Xuất SX = Đạt + Phế phẩm + Trả về + Hao hụt. {stage === "in" ? "Công đoạn In chỉ áp dụng khi đơn hàng yêu cầu in." : "In chỉ áp dụng khi đơn hàng yêu cầu in."}
      </p>
    </>
  );
}

export function WarehousePage({ kind }: { kind: "nvl" | "btp" | "tp" | "phieu" | "lo" }) {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  if (kind === "phieu") {
    const moveRows = warehouseMoves.map((m) => ({
      ...m,
      nextAction:
        m.status === "Hoàn thành"
          ? "Đã ghi nhận tồn kho — không cần thao tác"
          : m.status === "Đang xử lý"
            ? "Kho xác nhận hoàn thành phiếu sau khi cân bằng đầu ra"
            : "Kho xác nhận trạng thái phiếu",
      owner: m.status === "Hoàn thành" ? "Kho" : "Kho / Xưởng",
    }));
    return (
      <>
        <Head
          title="Nhập / Xuất / Chuyển kho"
          desc="BTP chuyển công đoạn kế vẫn ghi nhận chứng từ. Hàng khách trả về và phế phẩm / phế liệu tách riêng khỏi tồn dùng sản xuất."
          actions={
            <>
              <ActionButton
                label="Cập nhật trạng thái phiếu"
                title="Cập nhật trạng thái phiếu kho"
                fields={[
                  {
                    name: "phieu",
                    label: "Phiếu kho",
                    type: "select",
                    section: "Phiếu & trạng thái",
                    options: warehouseMoves.map((m) => ({
                      value: m.id,
                      label: `${m.id} · ${m.type} · ${m.sku} · ${m.lot} · ${m.qty} (${m.status})`,
                    })),
                  },
                  {
                    name: "status",
                    label: "Trạng thái mới",
                    type: "select",
                    section: "Phiếu & trạng thái",
                    defaultValue: "",
                    placeholder: "Chọn trạng thái…",
                    options: ["Hoàn thành", "Đang xử lý", "Hủy"],
                  },
                  {
                    name: "note",
                    label: "Lý do / ghi chú thay đổi",
                    type: "textarea",
                    section: "Lý do thay đổi",
                    conditional: true,
                    hint: "Bắt buộc khi Hủy phiếu để đối soát.",
                    placeholder: "VD: Đã đối chiếu cân bằng đầu ra, đủ điều kiện hoàn thành phiếu…",
                  },
                ]}
                validate={(v) => {
                  const errs: Record<string, string> = {};
                  const cur = warehouseMoves.find((m) => m.id === v.phieu);
                  if (!cur) errs.phieu = "Chọn phiếu kho cần cập nhật.";
                  if (!v.status) errs.status = "Chọn trạng thái mới cho phiếu kho.";
                  else if (cur && cur.status === v.status) errs.status = "Trạng thái mới đang trùng trạng thái hiện tại.";
                  if (v.status === "Hủy" && !v.note.trim()) errs.note = "Hủy phiếu bắt buộc ghi lý do để đối soát.";
                  return errs;
                }}
                summary={(v) => {
                  const cur = warehouseMoves.find((m) => m.id === v.phieu);
                  if (!cur || !v.status) return null;
                  return (
                    <>
                      <div className="summary-row">
                        <span>Phiếu</span>
                        <strong>
                          {cur.id} · {cur.type} · {cur.lot}
                        </strong>
                      </div>
                      <div className="summary-row">
                        <span>Trạng thái</span>
                        <span>
                          {cur.status} → <strong>{v.status}</strong>
                        </span>
                      </div>
                      <div className="summary-row">
                        <span>Số lượng chứng từ</span>
                        <span>{cur.qty}</span>
                      </div>
                    </>
                  );
                }}
                nextStep="Phiếu Hoàn thành được ghi nhận vào tồn kho; phiếu Hủy cần chứng từ thay thế."
              />
              <CreateWarehouseMoveAction />
            </>
          }
        />
        <KpiStrip
          items={[
            {
              label: "Tổng phiếu",
              value: warehouseMoves.length,
              hint: "Bấm để xem tất cả",
              onClick: () => setPreset({ key: "type", value: "" }),
            },
            {
              label: "Nhập NVL",
              value: warehouseMoves.filter((m) => m.type === "Nhập NVL").length,
              hint: "Bấm để lọc bảng",
              onClick: () => setPreset({ key: "type", value: "Nhập NVL" }),
            },
            {
              label: "Xuất sản xuất",
              value: warehouseMoves.filter((m) => m.type === "Xuất SX").length,
              hint: "Bấm để lọc bảng",
              onClick: () => setPreset({ key: "type", value: "Xuất SX" }),
            },
            {
              label: "Đang xử lý",
              value: warehouseMoves.filter((m) => m.status === "Đang xử lý").length,
              tone: "warning",
              hint: "Bấm để lọc bảng",
              onClick: () => setPreset({ key: "status", value: "Đang xử lý" }),
            },
          ]}
        />
        <DataTable
          rows={moveRows as unknown as Record<string, unknown>[]}
          searchKeys={["id", "sku", "lot", "type", "status", "nextAction"]}
          searchText={(r) => materialLabel(String(r.sku))}
          presetFilter={preset}
          filters={[
            { key: "type", label: "Loại phiếu", options: [...new Set(warehouseMoves.map((m) => m.type))] },
            { key: "status", label: "Trạng thái", options: [...new Set(warehouseMoves.map((m) => m.status))] },
          ]}
          columns={[
            { key: "id", label: "Phiếu" },
            { key: "type", label: "Loại" },
            {
              key: "sku",
              label: "Mã",
              render: (r) => (
                <>
                  <span className="tabular">{String(r.sku)}</span>
                  <small className="ceo-cell-sub">{materialLabel(String(r.sku))}</small>
                </>
              ),
              exportValue: (r) => `${String(r.sku)} · ${materialLabel(String(r.sku))}`,
            },
            { key: "lot", label: "Lô" },
            { key: "qty", label: "SL", align: "right" },
            {
              key: "status",
              label: "TT",
              render: (r) => <Badge tone={r.status === "Hoàn thành" ? "success" : "info"}>{String(r.status)}</Badge>,
            },
            {
              key: "nextAction",
              label: "Bước tiếp",
              render: (r) => (
                <>
                  <span>{String(r.nextAction)}</span>
                  <small className="ceo-cell-sub">{String(r.owner)}</small>
                </>
              ),
              exportValue: (r) => `${String(r.nextAction)} (${String(r.owner)})`,
            },
          ]}
          storageKey="warehouse-phieu"
          exportName="phieu-kho"
        />
      </>
    );
  }
  const rows = (kind === "lo" ? lots : lots.filter((l) => l.warehouse === kind)).map((l) => ({
    ...l,
    nextAction:
      l.status === "Chờ QC"
        ? "QC kiểm tra trước khi nhập kho TP / giao hàng"
        : l.status === "Đã QC đạt"
          ? l.warehouse === "tp"
            ? "Sẵn sàng ghi nhận giao hàng cho PO"
            : "Sẵn sàng chuyển bước / nhập kho TP"
          : l.status === "Chờ công đoạn sau"
            ? "Chuyển sang công đoạn kế (In nếu có → Cắt)"
            : "Chờ cấp phát sản xuất",
    owner:
      l.status === "Chờ QC"
        ? "QC · Trần Thị Hoa"
        : l.status === "Đã QC đạt"
          ? l.warehouse === "tp"
            ? "Kho TP / Kinh doanh"
            : "Xưởng / Kho TP"
          : "Kho / Xưởng",
  }));
  const title = kind === "nvl" ? "Kho nguyên liệu" : kind === "btp" ? "Kho bán thành phẩm" : kind === "tp" ? "Kho thành phẩm" : "Quản lý lô";
  const totalQty = rows.reduce((s, l) => s + l.qty, 0);
  const lowCount = rows.filter((l) => l.statusTone === "warning").length;
  const qcPassCount = rows.filter((l) => l.status === "Đã QC đạt").length;
  return (
    <>
      <Head
        title={title}
        desc="Nhập–xuất–tồn theo mã hàng, lô và trạng thái. Cân bằng: Xuất SX = Đạt + Phế phẩm + Trả về + Hao hụt. Hàng khách trả về & phế phẩm/phế liệu theo dõi riêng."
        actions={
          kind === "lo" ? (
            <ActionButton
              label="Tạo lô mới"
              title="Tạo lô kho mới"
              fields={[
                {
                  name: "sku",
                  label: "Mã hàng / NVL",
                  type: "select",
                  section: "Lô & kho",
                  defaultValue: "",
                  placeholder: "Chọn mã hàng hoặc NVL…",
                  options: [
                    ...materials.map((m) => ({ value: m.id, label: `${m.id} · ${m.name} (NVL)` })),
                    ...products.map((p) => ({ value: p.id, label: `${p.id} · ${p.name} (mặt hàng)` })),
                  ],
                },
                {
                  name: "warehouse",
                  label: "Kho",
                  type: "select",
                  section: "Lô & kho",
                  options: (Object.keys(WAREHOUSE_LABEL) as Lot["warehouse"][]).map((w) => ({ value: w, label: WAREHOUSE_LABEL[w] })),
                },
                { name: "qty", label: "Số lượng", unit: "kg", section: "Số lượng & trạng thái", placeholder: "VD 500" },
                {
                  name: "status",
                  label: "Trạng thái",
                  type: "select",
                  section: "Số lượng & trạng thái",
                  defaultValue: "",
                  placeholder: "Chọn trạng thái lô…",
                  options: ["Đạt nhập", "Chờ công đoạn sau", "Chờ QC", "Đã QC đạt"],
                },
              ]}
              validate={(v) => {
                const errs: Record<string, string> = {};
                if (!v.sku) errs.sku = "Chọn mã hàng / NVL cho lô.";
                const qty = parseViNumber(v.qty);
                if (v.qty && (qty === null || qty <= 0)) errs.qty = "Số lượng lô phải là số lớn hơn 0 kg.";
                if (!v.status) errs.status = "Chọn trạng thái lô để theo dõi bước tiếp theo.";
                return errs;
              }}
              summary={(v) => {
                const qty = parseViNumber(v.qty);
                if (!v.sku || qty === null || qty <= 0) return null;
                return (
                  <div className="summary-row">
                    <span>Lô mới</span>
                    <strong>
                      {v.sku} · {fmtNum(qty)} kg · {WAREHOUSE_LABEL[v.warehouse as Lot["warehouse"]] ?? v.warehouse} ·{" "}
                      {v.status || "chưa chọn trạng thái"}
                    </strong>
                  </div>
                );
              }}
              nextStep="Lô mới sẵn sàng cho nhập/xuất/chuyển kho và truy xuất theo PO."
            />
          ) : (
            <CreateWarehouseMoveAction />
          )
        }
      />
      <KpiStrip
        items={[
          {
            label: "Số lô",
            value: rows.length,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "status", value: "" }),
          },
          {
            label: "Tổng SL",
            value: `${fmtNum(totalQty)} kg`,
            hint: "Tổng tồn theo lô",
            onClick: () => setPreset({ key: "status", value: "" }),
          },
          {
            label: "Cảnh báo",
            value: lowCount,
            tone: "warning",
            hint: "Bấm để lọc lô cảnh báo",
            onClick: () => setPreset({ key: "statusTone", value: "warning" }),
          },
          {
            label: "Đã QC đạt",
            value: qcPassCount,
            tone: "success",
            hint: qcPassCount ? "Bấm để lọc bảng" : "Chưa có lô đạt QC",
            onClick: () => setPreset({ key: "status", value: "Đã QC đạt" }),
          },
        ]}
      />
      <DataTable
        rows={rows as unknown as Record<string, unknown>[]}
        searchKeys={["id", "sku", "status", "warehouse", "nextAction"]}
        searchText={(r) => materialLabel(String(r.sku))}
        presetFilter={preset}
        filters={[
          { key: "status", label: "Trạng thái", options: [...new Set(rows.map((l) => l.status))] },
          ...(kind === "lo"
            ? [
                {
                  key: "warehouse" as keyof Lot,
                  label: "Kho",
                  options: (Object.keys(WAREHOUSE_LABEL) as Lot["warehouse"][]).map((w) => ({
                    value: w,
                    label: WAREHOUSE_LABEL[w],
                  })),
                },
              ]
            : []),
        ]}
        columns={[
          { key: "id", label: "Lô" },
          {
            key: "sku",
            label: "Mã",
            priority: "secondary",
            render: (r) => (
              <>
                <span className="tabular">{String(r.sku)}</span>
                <small className="ceo-cell-sub">{materialLabel(String(r.sku))}</small>
              </>
            ),
            exportValue: (r) => `${String(r.sku)} · ${materialLabel(String(r.sku))}`,
          },
          {
            key: "warehouse",
            label: "Kho",
            priority: "secondary",
            render: (r) => WAREHOUSE_LABEL[r.warehouse as Lot["warehouse"]] ?? String(r.warehouse),
            exportValue: (r) => WAREHOUSE_LABEL[r.warehouse as Lot["warehouse"]] ?? String(r.warehouse),
          },
          { key: "qty", label: "SL", align: "right", priority: "secondary" },
          { key: "unit", label: "ĐVT" },
          { key: "status", label: "TT", priority: "primary", render: (r) => <Badge tone={r.statusTone as never}>{String(r.status)}</Badge> },
          {
            key: "nextAction",
            label: "Bước tiếp",
            render: (r) => (
              <>
                <span>{String(r.nextAction)}</span>
                <small className="ceo-cell-sub">{String(r.owner)}</small>
              </>
            ),
            exportValue: (r) => `${String(r.nextAction)} (${String(r.owner)})`,
          },
        ]}
        storageKey={`warehouse-${kind}`}
        exportName={`kho-${kind}`}
      />
    </>
  );
}

export function QcPage({ view }: { view: "list" | "loi" | "xu-ly" | "truy-xuat" }) {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  const qcKpis = (
    <KpiStrip
      items={[
        {
          label: "Tổng phiếu",
          value: qcRecords.length,
          hint: "Bấm để xem tất cả",
          onClick: () => setPreset({ key: "result", value: "" }),
        },
        {
          label: "Đạt",
          value: qcRecords.filter((q) => q.result === "Đạt").length,
          tone: "success",
          hint: "Bấm để lọc bảng",
          onClick: () => setPreset({ key: "result", value: "Đạt" }),
        },
        {
          label: "Không đạt",
          value: qcRecords.filter((q) => q.result === "Không đạt").length,
          tone: "danger",
          hint: "Bấm để lọc bảng",
          onClick: () => setPreset({ key: "result", value: "Không đạt" }),
        },
        {
          label: "Chờ kiểm",
          value: qcRecords.filter((q) => q.result === "Chờ kiểm").length,
          tone: "warning",
          hint: "Bấm để lọc bảng",
          onClick: () => setPreset({ key: "result", value: "Chờ kiểm" }),
        },
      ]}
    />
  );
  if (view === "loi" || view === "xu-ly") {
    const pendingDefects = defects.filter((d) => d.status === "Chờ xử lý").length;
    const defectRows = defects.map((d) => ({
      ...d,
      nextAction:
        d.status === "Chờ xử lý"
          ? "QC lập phương án xử lý · trình người duyệt"
          : d.status === "Theo dõi"
            ? "QC theo dõi và xác nhận lại kết quả"
            : "Đã xử lý — đối chiếu lại lô / PO",
      owner: d.status === "Chờ xử lý" ? "QC / Xưởng · CEO nếu ngoại lệ" : "QC",
    }));
    return (
      <>
        <Head
          title={view === "loi" ? "Ghi nhận lỗi" : "Xử lý hàng lỗi"}
          desc="Liên kết sản xuất và kho. Hướng xử lý: kiểm lại, sửa chữa, tái chế, hạ cấp, tiêu hủy hoặc trả hàng. CEO duyệt ngoại lệ trên PO-1027."
          actions={
            view === "loi" ? (
              <ActionButton
                label="Ghi nhận lỗi"
                title="Ghi nhận lỗi sản xuất"
                fields={[
                  {
                    name: "po",
                    label: "PO",
                    type: "select",
                    section: "Liên kết & công đoạn",
                    defaultValue: "",
                    placeholder: "Chọn PO…",
                    options: orders.map((o) => ({ value: o.id, label: `${o.id} · ${customerName(o.customerId)} · ${orderProductsLabel(o)}` })),
                  },
                  {
                    name: "stage",
                    label: "Công đoạn",
                    type: "select",
                    section: "Liên kết & công đoạn",
                    defaultValue: "",
                    placeholder: "Chọn công đoạn phát hiện…",
                    options: STAGE_OPTIONS,
                  },
                  {
                    name: "desc",
                    label: "Mô tả lỗi",
                    section: "Mô tả & hướng xử lý",
                    required: true,
                    placeholder: "VD: Lệch mép / kích thước, lệch màu…",
                  },
                  { name: "qty", label: "Sản lượng ảnh hưởng", unit: "kg", section: "Mô tả & hướng xử lý", placeholder: "VD 38" },
                  {
                    name: "fix",
                    label: "Hướng xử lý",
                    type: "select",
                    section: "Mô tả & hướng xử lý",
                    defaultValue: "",
                    placeholder: "Chọn hướng xử lý…",
                    options: ["Kiểm lại", "Sửa chữa", "Tái chế", "Hạ cấp", "Tiêu hủy", "Trả về công đoạn trước"],
                  },
                  {
                    name: "note",
                    label: "Ghi chú / vị trí phát hiện",
                    type: "textarea",
                    section: "Ghi chú",
                    placeholder: "Không bắt buộc — VD: phát hiện tại cuối ca 2, lô LO-TP-1027.",
                  },
                ]}
                validate={(v) => {
                  const errs: Record<string, string> = {};
                  if (!v.po) errs.po = "Chọn PO gắn với lỗi.";
                  if (!v.stage) errs.stage = "Chọn công đoạn phát hiện lỗi.";
                  if (!v.desc.trim()) errs.desc = "Mô tả ngắn lỗi để xưởng và QC hiểu đúng vấn đề.";
                  const qty = parseViNumber(v.qty);
                  if (v.qty && (qty === null || qty <= 0)) errs.qty = "Sản lượng ảnh hưởng phải là số lớn hơn 0 kg.";
                  if (!v.fix) errs.fix = "Chọn hướng xử lý đề xuất.";
                  return errs;
                }}
                summary={(v) => {
                  const qty = parseViNumber(v.qty);
                  if (!v.po || !v.desc.trim()) return null;
                  return (
                    <>
                      <div className="summary-row">
                        <span>Lỗi ghi nhận cho</span>
                        <strong>
                          {v.po} · {v.stage || "chưa chọn công đoạn"}
                        </strong>
                      </div>
                      <div className="summary-row">
                        <span>Mô tả</span>
                        <span>
                          {v.desc.trim()}
                          {qty !== null && qty > 0 ? ` · ${formatViNumber(qty)} kg` : ""}
                        </span>
                      </div>
                      {v.fix ? (
                        <div className="summary-row">
                          <span>Hướng xử lý đề xuất</span>
                          <span>{v.fix}</span>
                        </div>
                      ) : null}
                    </>
                  );
                }}
                nextStep="Lỗi gắn PO/công đoạn; QC tạo phương án xử lý (#/qc/xu-ly) và CEO duyệt ngoại lệ khi cần."
              />
            ) : (
              <ActionButton
                label="Tạo phương án xử lý"
                title="Tạo phương án xử lý hàng lỗi"
                fields={[
                  {
                    name: "po",
                    label: "PO",
                    type: "select",
                    section: "Lỗi & hướng xử lý",
                    defaultValue: "",
                    placeholder: "Chọn PO có lỗi…",
                    options: [...new Set(defects.map((d) => d.po))].map((po) => ({
                      value: po,
                      label: `${po} · ${orderCustomerName(po)}`,
                    })),
                  },
                  {
                    name: "defect",
                    label: "Mã lỗi",
                    type: "select",
                    section: "Lỗi & hướng xử lý",
                    defaultValue: "",
                    placeholder: "Chọn PO trước để lọc lỗi",
                    dependsOn: ["po"],
                    options: (v) =>
                      defects
                        .filter((d) => !v.po || d.po === v.po)
                        .map((d) => ({ value: d.id, label: `${d.id} · ${d.desc} · ${d.qty} · ${d.status}` })),
                  },
                  {
                    name: "fix",
                    label: "Hướng xử lý",
                    type: "select",
                    section: "Lỗi & hướng xử lý",
                    defaultValue: "",
                    placeholder: "Chọn hướng xử lý…",
                    options: ["Kiểm lại", "Sửa chữa", "Tái chế", "Hạ cấp", "Tiêu hủy", "Trả hàng khách"],
                  },
                  {
                    name: "approver",
                    label: "Người duyệt",
                    type: "select",
                    section: "Phê duyệt & ghi chú",
                    options: ["CEO", "QC", "Quản trị"],
                  },
                  {
                    name: "note",
                    label: "Phương án & ghi chú",
                    type: "textarea",
                    section: "Phê duyệt & ghi chú",
                    required: true,
                    placeholder: "VD: Kiểm lại 100% lô, tách riêng hàng lỗi; trình CEO duyệt tiêu hủy nếu không đạt…",
                  },
                ]}
                validate={(v) => {
                  const errs: Record<string, string> = {};
                  if (!v.po) errs.po = "Chọn PO cần xử lý hàng lỗi.";
                  const d = defects.find((x) => x.id === v.defect);
                  if (!v.defect) errs.defect = "Chọn mã lỗi cần lập phương án.";
                  else if (!d || d.po !== v.po) errs.defect = "Mã lỗi phải thuộc PO đã chọn.";
                  if (!v.fix) errs.fix = "Chọn hướng xử lý.";
                  if (!v.note.trim()) errs.note = "Ghi rõ phương án xử lý để người duyệt và xưởng thực hiện.";
                  return errs;
                }}
                summary={(v) => {
                  const d = defects.find((x) => x.id === v.defect);
                  if (!d) return null;
                  return (
                    <>
                      <div className="summary-row">
                        <span>Lỗi</span>
                        <strong>
                          {d.id} · {d.desc} · {d.qty}
                        </strong>
                      </div>
                      <div className="summary-row">
                        <span>Hiện trạng</span>
                        <span>
                          {d.status} · công đoạn {d.stage}
                        </span>
                      </div>
                      <div className="summary-row">
                        <span>Phương án</span>
                        <span>
                          {v.fix || "chưa chọn hướng xử lý"} · duyệt bởi {v.approver}
                        </span>
                      </div>
                    </>
                  );
                }}
                nextStep="Phương án chờ duyệt theo thẩm quyền; kết quả xử lý cập nhật lại lô và PO, sau đó QC xác nhận lại."
              />
            )
          }
        />
        <KpiStrip
          items={[
            {
              label: "Tổng lỗi",
              value: defects.length,
              hint: "Bấm để xem tất cả",
              onClick: () => setPreset({ key: "status", value: "" }),
            },
            {
              label: "Chờ xử lý",
              value: pendingDefects,
              tone: "danger",
              hint: "Bấm để lọc bảng",
              onClick: () => setPreset({ key: "status", value: "Chờ xử lý" }),
            },
            {
              label: "Theo dõi",
              value: defects.filter((d) => d.status === "Theo dõi").length,
              tone: "warning",
              hint: "Bấm để lọc bảng",
              onClick: () => setPreset({ key: "status", value: "Theo dõi" }),
            },
          ]}
        />
        <DataTable
          rows={defectRows as unknown as Record<string, unknown>[]}
          searchKeys={["id", "po", "stage", "desc", "status", "nextAction"]}
          searchText={(r) => orderCustomerName(String(r.po))}
          presetFilter={preset}
          filters={[
            { key: "status", label: "Trạng thái", options: [...new Set(defects.map((d) => d.status))] },
            { key: "stage", label: "Công đoạn", options: [...new Set(defects.map((d) => d.stage))] },
          ]}
          columns={[
            { key: "id", label: "Mã" },
            { key: "po", label: "PO" },
            { key: "stage", label: "Công đoạn" },
            { key: "desc", label: "Mô tả" },
            { key: "qty", label: "SL", align: "right" },
            { key: "status", label: "TT", render: (r) => <Badge tone={r.tone as never}>{String(r.status)}</Badge> },
            {
              key: "nextAction",
              label: "Bước tiếp",
              render: (r) => (
                <>
                  <span>{String(r.nextAction)}</span>
                  <small className="ceo-cell-sub">{String(r.owner)}</small>
                </>
              ),
            },
          ]}
          storageKey={`qc-defects-${view}`}
          exportName={view === "loi" ? "ghi-nhan-loi" : "xu-ly-hang-loi"}
          onRow={(r) => go(`#/don-hang/${r.po}`)}
        />
      </>
    );
  }
  if (view === "truy-xuat") {
    const tracePos = [...new Set(qcRecords.map((q) => q.po))];
    const traceLots = [...new Set(qcRecords.map((q) => q.lot))];
    return (
      <>
        <Head
          title="Truy xuất chất lượng"
          desc="Từ PO / lô xem QC đầu vào, trong sản xuất, thành phẩm — phục vụ xử lý lỗi và phản hồi khách."
          actions={
            <ActionButton
              label="Xuất báo cáo truy xuất"
              title="Xuất báo cáo truy xuất"
              confirmLabel="Tạo báo cáo (demo)"
              fields={[
                {
                  name: "po",
                  label: "PO",
                  type: "select",
                  section: "Phạm vi truy xuất",
                  defaultValue: "",
                  placeholder: "Chọn PO cần truy xuất…",
                  options: tracePos.map((po) => ({ value: po, label: `${po} · ${orderCustomerName(po)}` })),
                },
                {
                  name: "lot",
                  label: "Lô",
                  type: "select",
                  section: "Phạm vi truy xuất",
                  defaultValue: "",
                  placeholder: "Chọn lô cần truy xuất…",
                  options: traceLots.map((lot) => ({ value: lot, label: lot })),
                },
                {
                  name: "scope",
                  label: "Phạm vi",
                  type: "select",
                  section: "Phạm vi truy xuất",
                  options: ["Từ PO", "Từ lô NVL", "Từ lô thành phẩm"],
                },
                { name: "note", label: "Ghi chú", type: "textarea", section: "Ghi chú" },
              ]}
              validate={(v) => {
                const errs: Record<string, string> = {};
                if (!v.po) errs.po = "Chọn PO để gom phiếu QC.";
                if (!v.lot) errs.lot = "Chọn lô để gom phiếu QC.";
                return errs;
              }}
              summary={(v) => {
                if (!v.po || !v.lot) return null;
                const matched = qcRecords.filter(
                  (q) => q.po === v.po && (v.lot === "—" || q.lot === v.lot || q.lot === "—" || v.scope === "Từ PO"),
                );
                return (
                  <>
                    <div className="summary-row">
                      <span>Phạm vi</span>
                      <strong>
                        {v.scope} · {v.po} · {v.lot}
                      </strong>
                    </div>
                    <div className={`summary-row${matched.length === 0 ? " summary-warn" : ""}`}>
                      <span>Phiếu QC khớp trong dữ liệu demo</span>
                      <span>{matched.length} phiếu</span>
                    </div>
                    <div className="summary-row">
                      <span>Lưu ý dữ liệu</span>
                      <span>Demo chỉ gom phiếu QC đã ghi nhận; chưa dựng phả hệ NVL → BTP → TP.</span>
                    </div>
                  </>
                );
              }}
              nextStep="Báo cáo gom toàn bộ phiếu QC liên quan PO/lô để xử lý lỗi và phản hồi khách."
            />
          }
        />
        {qcKpis}
        <DataTable
          rows={qcRecords as unknown as Record<string, unknown>[]}
          searchKeys={["id", "po", "lot", "stage", "inspector", "result"]}
          searchText={(r) => orderCustomerName(String(r.po))}
          presetFilter={preset}
          filters={[
            { key: "result", label: "Kết quả", options: [...new Set(qcRecords.map((q) => q.result))] },
            { key: "stage", label: "Điểm kiểm", options: [...new Set(qcRecords.map((q) => q.stage))] },
          ]}
          columns={[
            { key: "id", label: "Phiếu QC" },
            { key: "po", label: "PO" },
            { key: "lot", label: "Lô" },
            { key: "stage", label: "Điểm kiểm" },
            { key: "inspector", label: "Người kiểm" },
            { key: "result", label: "KQ", render: (r) => <Badge tone={r.resultTone as never}>{String(r.result)}</Badge> },
          ]}
          storageKey="qc-trace"
          exportName="truy-xuat-qc"
          onRow={(r) => go(`#/don-hang/${r.po}`)}
        />
        <p className="ceo-footnote">
          Giới hạn demo: báo cáo chỉ tổng hợp các phiếu QC theo PO/lô đã ghi nhận; chưa có bảng phả hệ NVL → BTP → TP theo từng lô.
        </p>
      </>
    );
  }
  const qcRows = qcRecords.map((q) => ({
    ...q,
    nextAction:
      q.result === "Không đạt"
        ? "Mở Ghi nhận lỗi → lập phương án xử lý"
        : q.result === "Chờ kiểm"
          ? "QC nhập kết quả kiểm và người kiểm"
          : "Đạt QC — sẵn sàng chuyển bước / nhập kho TP",
    owner:
      q.result === "Không đạt"
        ? "QC → Xưởng · CEO duyệt ngoại lệ nếu cần"
        : q.result === "Chờ kiểm"
          ? "QC"
          : "QC → Kho / Xưởng",
  }));
  return (
    <>
      <Head
        title="Kiểm tra QC"
        desc="Điểm kiểm: NVL đầu vào, đầu cuộn / mẫu, một số công đoạn, BTP, thành phẩm. Phương pháp linh hoạt online / offline — không mặc định kiểm 100%."
        actions={
          <ActionButton
            label="Tạo phiếu kiểm QC"
            title="Tạo phiếu kiểm QC"
            fields={[
              {
                name: "po",
                label: "PO",
                type: "select",
                section: "Liên kết & điểm kiểm",
                defaultValue: "",
                placeholder: "Chọn PO…",
                options: orders.map((o) => ({ value: o.id, label: `${o.id} · ${customerName(o.customerId)} · ${orderProductsLabel(o)}` })),
              },
              {
                name: "lot",
                label: "Lô",
                type: "select",
                section: "Liên kết & điểm kiểm",
                defaultValue: "",
                placeholder: "Không gắn lô (nếu chưa có)",
                optional: true,
                hint: "Gắn lô NVL/BTP/TP liên quan nếu có để truy xuất.",
                dependsOn: ["po"],
                options: (v) => {
                  const order = orders.find((o) => o.id === v.po);
                  const ids = order ? orderProductIds(order) : [];
                  const list = order
                    ? [...lots].sort((a, b) => Number(ids.includes(b.sku)) - Number(ids.includes(a.sku)))
                    : lots;
                  return [
                    { value: "", label: "— Không gắn lô —" },
                    ...list.map((l) => ({
                      value: l.id,
                      label: `${l.id} · ${l.sku} · ${l.qty} ${l.unit} · ${l.status}`,
                    })),
                  ];
                },
              },
              {
                name: "stage",
                label: "Điểm kiểm",
                type: "select",
                section: "Liên kết & điểm kiểm",
                defaultValue: "",
                placeholder: "Chọn điểm kiểm…",
                options: ["NVL đầu vào", "Thổi (đầu cuộn)", "Chia cuộn / Xếp", "In (nếu có)", "Cắt", "BTP", "Thành phẩm"],
              },
              {
                name: "mode",
                label: "Phương pháp",
                type: "select",
                section: "Phương pháp & kết quả",
                options: ["Online", "Offline", "Theo lô / mẫu"],
              },
              {
                name: "result",
                label: "Kết quả",
                type: "select",
                section: "Phương pháp & kết quả",
                defaultValue: "",
                placeholder: "Chọn kết quả kiểm…",
                options: ["Đạt", "Không đạt", "Chờ kiểm"],
              },
              {
                name: "inspector",
                label: "Người kiểm",
                section: "Phương pháp & kết quả",
                conditional: true,
                placeholder: "VD: QC Hoa",
                hint: "Bắt buộc khi kết quả là Đạt / Không đạt; để trống nếu Chờ kiểm.",
              },
              {
                name: "inote",
                label: "Ghi chú kiểm",
                type: "textarea",
                section: "Phương pháp & kết quả",
                placeholder: "Không bắt buộc — VD: kiểm mẫu 5 kg đầu ca, đạt tiêu chí màu…",
              },
            ]}
            validate={(v) => {
              const errs: Record<string, string> = {};
              if (!v.po) errs.po = "Chọn PO cần kiểm.";
              if (!v.stage) errs.stage = "Chọn điểm kiểm.";
              if (!v.result) errs.result = "Chọn kết quả kiểm — không mặc định trước.";
              if ((v.result === "Đạt" || v.result === "Không đạt") && !v.inspector.trim()) {
                errs.inspector = "Ghi tên người kiểm khi đã có kết quả Đạt / Không đạt.";
              }
              return errs;
            }}
            summary={(v) => {
              if (!v.po) return null;
              const order = orders.find((o) => o.id === v.po);
              const lot = lots.find((l) => l.id === v.lot);
              return (
                <>
                  <div className="summary-row">
                    <span>Phiếu QC cho</span>
                    <strong>
                      {v.po}
                      {order ? ` · ${orderProductsLabel(order)}` : ""}
                    </strong>
                  </div>
                  <div className="summary-row">
                    <span>Điểm kiểm & lô</span>
                    <span>
                      {v.stage || "chưa chọn điểm kiểm"} · {lot ? `${lot.id} (${lot.status})` : "không gắn lô"}
                    </span>
                  </div>
                  <div className={`summary-row${v.result === "Không đạt" ? " summary-warn" : ""}`}>
                    <span>Kết quả & bước tiếp</span>
                    <span>
                      {v.result === "Không đạt"
                        ? "Không đạt → ghi nhận lỗi & lập phương án xử lý"
                        : v.result === "Chờ kiểm"
                          ? "Chờ kiểm → QC cập nhật kết quả sau"
                          : v.result === "Đạt"
                            ? "Đạt → đủ điều kiện chuyển bước / nhập kho TP"
                            : "chưa chọn kết quả"}
                    </span>
                  </div>
                </>
              );
            }}
            note="Tần suất kiểm do QC và nhà máy thống nhất theo từng công đoạn, không mặc định 100%."
            nextStep="Phiếu QC liên kết PO/lô; kết quả Không đạt mở luồng ghi nhận lỗi (#/qc/loi) và xử lý hàng lỗi (#/qc/xu-ly)."
          />
        }
      />
      {qcKpis}
      <DataTable
        rows={qcRows as unknown as Record<string, unknown>[]}
        searchKeys={["id", "po", "lot", "stage", "inspector", "result", "nextAction"]}
        searchText={(r) => orderCustomerName(String(r.po))}
        presetFilter={preset}
        filters={[
          { key: "result", label: "Kết quả", options: [...new Set(qcRecords.map((q) => q.result))] },
          { key: "stage", label: "Điểm kiểm", options: [...new Set(qcRecords.map((q) => q.stage))] },
        ]}
        columns={[
          { key: "id", label: "Phiếu" },
          { key: "po", label: "PO", priority: "secondary" },
          { key: "lot", label: "Lô", priority: "secondary" },
          { key: "stage", label: "Điểm kiểm", priority: "secondary" },
          { key: "inspector", label: "Người kiểm" },
          { key: "result", label: "KQ", priority: "primary", render: (r) => <Badge tone={r.resultTone as never}>{String(r.result)}</Badge> },
          {
            key: "nextAction",
            label: "Bước tiếp",
            render: (r) => (
              <>
                <span>{String(r.nextAction)}</span>
                <small className="ceo-cell-sub">{String(r.owner)}</small>
              </>
            ),
            exportValue: (r) => `${String(r.nextAction)} (${String(r.owner)})`,
          },
        ]}
        storageKey="qc-list"
        exportName="kiem-qc"
        onRow={(r) => go(`#/don-hang/${r.po}`)}
      />
    </>
  );
}

export function ProductsPage() {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  return (
    <>
      <Head
        title="Mặt hàng"
        desc="Bảng ít cột. Thuộc tính sâu nằm trong trang chi tiết theo tab."
        actions={
          <ActionButton
            label="Thêm mặt hàng"
            fields={[
              { name: "id", label: "Mã hàng", section: "Định danh & nhóm", placeholder: "VD: MH-PE-05" },
              { name: "name", label: "Tên mặt hàng", section: "Định danh & nhóm" },
              { name: "group", label: "Nhóm", type: "select", section: "Định danh & nhóm", options: ["Túi", "Màng"] },
              { name: "material", label: "Chất liệu", type: "select", section: "Quy cách & đóng gói", options: ["PE", "PP", "OPP", "HD"] },
              { name: "size", label: "Quy cách", section: "Quy cách & đóng gói", placeholder: "VD: 25 × 35 cm" },
              { name: "thickness", label: "Độ dày", section: "Quy cách & đóng gói", placeholder: "VD: 60 µm" },
              { name: "color", label: "Màu", type: "select", section: "Quy cách & đóng gói", options: ["Trong", "Trắng sữa", "Khác"] },
              { name: "pack", label: "Đóng gói", type: "select", section: "Quy cách & đóng gói", options: ["Kg", "Cuộn"] },
              { name: "print", label: "Có in", type: "select", section: "In ấn", options: ["Có", "Không"], hint: "Chọn Có nếu đơn/mặt hàng cần công đoạn In." },
            ]}
            nextStep="Mặt hàng sẵn sàng để gắn BOM/định mức, thông số kỹ thuật và tạo đơn."
          />
        }
      />
      <KpiStrip
        items={[
          {
            label: "Tổng mã",
            value: products.length,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "group", value: "" }),
          },
          {
            label: "Túi",
            value: products.filter((p) => p.group === "Túi").length,
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "group", value: "Túi" }),
          },
          {
            label: "Màng",
            value: products.filter((p) => p.group === "Màng").length,
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "group", value: "Màng" }),
          },
          {
            label: "Có in",
            value: products.filter((p) => p.print).length,
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "print", value: "true" }),
          },
        ]}
      />
      <DataTable
        rows={products as unknown as Record<string, unknown>[]}
        searchKeys={["id", "name", "material", "size", "status"]}
        presetFilter={preset}
        filters={[
          { key: "group", label: "Nhóm", options: [...new Set(products.map((p) => p.group))] },
          { key: "status", label: "Trạng thái", options: [...new Set(products.map((p) => p.status))] },
          {
            key: "print",
            label: "In ấn",
            options: [
              { value: "true", label: "Có in" },
              { value: "false", label: "Không in" },
            ],
          },
        ]}
        columns={[
          { key: "id", label: "Mã" },
          { key: "name", label: "Tên" },
          { key: "group", label: "Nhóm" },
          { key: "material", label: "Chất liệu" },
          { key: "size", label: "Quy cách" },
          { key: "print", label: "Có in", align: "center", render: (r) => (r.print ? "Có" : "Không") },
          { key: "status", label: "TT" },
        ]}
        storageKey="products"
        exportName="mat-hang"
        onRow={(r) => go(`#/mat-hang/${r.id}`)}
      />
    </>
  );
}

export function MaterialsPage() {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  const rows = materials.map((m) => {
    const stock = materialStock(m.id);
    return { ...m, stock, lowStock: stock < m.minStock ? "Có" : "Không" };
  });
  const lowCount = rows.filter((r) => r.lowStock === "Có").length;
  return (
    <>
      <Head
        title="Nguyên vật liệu"
        desc="PE, PP, OPP, HD và vật tư (mực in…). Tồn kho tính từ các lô NVL hiện có; hạn mức là số minh họa."
        actions={
          <ActionButton
            label="Thêm nguyên vật liệu"
            fields={[
              { name: "id", label: "Mã NVL", section: "Định danh NVL", placeholder: "VD: NVL-PET" },
              { name: "name", label: "Tên NVL", section: "Định danh NVL" },
              { name: "group", label: "Nhóm", type: "select", section: "Định danh NVL", options: ["Hạt nhựa", "Màng", "Vật tư"] },
              { name: "unit", label: "ĐVT", type: "select", section: "Tồn & hạn mức", options: ["kg", "cuộn", "cái"] },
              { name: "minStock", label: "Hạn mức tối thiểu", type: "text", section: "Tồn & hạn mức", placeholder: "VD: 500" },
            ]}
            nextStep="NVL xuất hiện khi tạo phiếu nhập kho, đề nghị mua và định mức BOM."
          />
        }
      />
      <KpiStrip
        items={[
          {
            label: "Tổng NVL",
            value: rows.length,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "group", value: "" }),
          },
          {
            label: "Hạt nhựa",
            value: rows.filter((r) => r.group === "Hạt nhựa").length,
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "group", value: "Hạt nhựa" }),
          },
          {
            label: "Dưới hạn mức",
            value: lowCount,
            tone: lowCount > 0 ? "warning" : "success",
            hint: lowCount ? "Bấm để lọc bảng" : "Không có NVL dưới hạn mức",
            onClick: () => setPreset({ key: "lowStock", value: "Có" }),
          },
        ]}
      />
      <DataTable
        rows={rows as unknown as Record<string, unknown>[]}
        searchKeys={["id", "name", "group", "unit"]}
        presetFilter={preset}
        filters={[
          { key: "group", label: "Nhóm", options: [...new Set(rows.map((r) => r.group))] },
          {
            key: "lowStock",
            label: "Hạn mức",
            options: [
              { value: "Có", label: "Dưới hạn mức" },
              { value: "Không", label: "Đủ hạn mức" },
            ],
          },
        ]}
        columns={[
          { key: "id", label: "Mã" },
          { key: "name", label: "Tên" },
          { key: "group", label: "Nhóm" },
          { key: "unit", label: "ĐVT" },
          { key: "stock", label: "Tồn (lô NVL)", align: "right" },
          { key: "minStock", label: "Hạn mức tối thiểu", align: "right" },
          { key: "reserved", label: "Đã giữ chỗ", align: "right" },
          {
            key: "lowStock",
            label: "Trạng thái",
            render: (r) =>
              r.lowStock === "Có" ? (
                <Badge tone="warning">Dưới hạn mức</Badge>
              ) : (
                <Badge tone="success">Đủ hạn mức</Badge>
              ),
          },
        ]}
        storageKey="materials"
        exportName="nguyen-vat-lieu"
        emptyText="Chưa có nguyên vật liệu."
      />
    </>
  );
}

export function MachinesPage() {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  const rows = machines.map((m) => ({ ...m, oee: MACHINE_OEE[m.id] ?? 0 }));
  return (
    <>
      <Head
        title="Máy móc"
        desc="Danh sách máy theo công đoạn. Thông số vận hành cấu hình theo mặt hàng – công đoạn – máy. OEE là số minh họa từ seed."
        actions={
          <ActionButton
            label="Thêm máy"
            fields={[
              { name: "id", label: "Mã máy", section: "Nhận diện máy", placeholder: "VD: MAY-THOI-03" },
              { name: "name", label: "Tên máy", section: "Nhận diện máy", placeholder: "VD: Máy thổi số 03" },
              { name: "stage", label: "Công đoạn", type: "select", section: "Công đoạn & trạng thái", options: STAGE_OPTIONS },
              { name: "status", label: "Trạng thái", type: "select", section: "Công đoạn & trạng thái", options: ["Sẵn sàng", "Đang chạy", "Chờ lệnh", "Bảo trì"] },
            ]}
            nextStep="Máy xuất hiện khi tạo lệnh sản xuất và cập nhật sản lượng theo công đoạn."
          />
        }
      />
      <KpiStrip
        items={[
          {
            label: "Tổng máy",
            value: rows.length,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "status", value: "" }),
          },
          {
            label: "Đang chạy",
            value: rows.filter((r) => r.status === "Đang chạy").length,
            tone: "success",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Đang chạy" }),
          },
          {
            label: "Sẵn sàng",
            value: rows.filter((r) => r.status === "Sẵn sàng").length,
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Sẵn sàng" }),
          },
          {
            label: "Chờ lệnh",
            value: rows.filter((r) => r.status === "Chờ lệnh").length,
            tone: "warning",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Chờ lệnh" }),
          },
        ]}
      />
      <DataTable
        rows={rows as unknown as Record<string, unknown>[]}
        searchKeys={["id", "name", "stage", "status"]}
        searchText={(r) => STAGE_LABEL[r.stage as StageId] ?? ""}
        presetFilter={preset}
        filters={[
          { key: "status", label: "Trạng thái", options: [...new Set(rows.map((r) => r.status))] },
          {
            key: "stage",
            label: "Công đoạn",
            options: (Object.keys(STAGE_LABEL) as StageId[]).map((s) => ({ value: s, label: STAGE_LABEL[s] })),
          },
        ]}
        columns={[
          { key: "id", label: "Mã" },
          { key: "name", label: "Tên" },
          { key: "stage", label: "Công đoạn", render: (r) => STAGE_LABEL[r.stage as StageId] },
          { key: "status", label: "Trạng thái", render: (r) => <Badge tone={r.status === "Đang chạy" ? "success" : r.status === "Chờ lệnh" ? "warning" : "neutral"}>{String(r.status)}</Badge> },
          { key: "oee", label: "OEE (minh họa)", align: "right", render: (r) => `${r.oee}%` },
        ]}
        storageKey="machines"
        exportName="may-moc"
      />
    </>
  );
}

export function SpecsPage() {
  return (
    <>
      <Head
        title="Thông số kỹ thuật"
        desc="Cấu hình theo tổ hợp mặt hàng + công đoạn + máy."
        actions={
          <ActionButton
            label="Cấu hình thông số"
            title="Cấu hình thông số kỹ thuật"
            desc="Gắn thông số theo mặt hàng – công đoạn – máy."
            fields={[
              { name: "product", label: "Mặt hàng", type: "select", section: "Tổ hợp cấu hình", options: products.map((p) => `${p.id} · ${p.name}`) },
              { name: "stage", label: "Công đoạn", type: "select", section: "Tổ hợp cấu hình", options: STAGE_OPTIONS },
              { name: "machine", label: "Máy", type: "select", section: "Tổ hợp cấu hình", options: machines.map((m) => `${m.id} · ${m.name}`) },
              { name: "thickness", label: "Độ dày chuẩn", section: "Thông số vận hành", placeholder: "VD: 60 µm" },
              { name: "temp", label: "Nhiệt độ", section: "Thông số vận hành", placeholder: "VD: 190 °C" },
              { name: "speed", label: "Tốc độ", section: "Thông số vận hành", placeholder: "VD: 45 m/phút" },
              { name: "note", label: "Ghi chú", type: "textarea", section: "Ghi chú" },
            ]}
            note="Thông số vận hành lưu theo tổ hợp mặt hàng – công đoạn – máy."
            nextStep="Tổ xưởng tra thông số theo tổ hợp khi chạy lệnh; kết quả thực tế ghi nhận theo lệnh."
          />
        }
      />
      <div className="panel">
        <p className="note">Dữ liệu gốc → Cấu hình sản xuất → Thực thi → Kết quả thực tế. Giá trị minh họa theo cấu hình mặt hàng.</p>
        <dl className="attr-grid">
          <div>
            <dt>Độ dày chuẩn</dt>
            <dd>25–60 µm</dd>
          </div>
          <div>
            <dt>Nhiệt độ</dt>
            <dd>80–220 °C</dd>
          </div>
          <div>
            <dt>Tốc độ</dt>
            <dd>35–60 m/phút</dd>
          </div>
        </dl>
      </div>
    </>
  );
}

export function BomPage() {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  return (
    <>
      <Head
        title="BOM / Định mức"
        desc="Liên kết mặt hàng với NVL, định mức và tỷ lệ hao hụt theo quy chuẩn từng mặt hàng."
        actions={
          <ActionButton
            label="Cập nhật định mức"
            fields={[
              { name: "product", label: "Mặt hàng", type: "select", section: "Mặt hàng & NVL", options: products.map((p) => `${p.id} · ${p.name}`) },
              { name: "material", label: "NVL chính", type: "select", section: "Mặt hàng & NVL", options: materials.map((m) => `${m.id} · ${m.name}`) },
              { name: "rate", label: "Định mức", section: "Định mức & hao hụt", placeholder: "VD: 1,05", hint: "kg NVL / kg thành phẩm." },
              { name: "waste", label: "Hao hụt", unit: "%", section: "Định mức & hao hụt", placeholder: "VD: 2,5" },
              { name: "note", label: "Ghi chú", type: "textarea", section: "Ghi chú" },
            ]}
            nextStep="Định mức dùng cho nhu cầu NVL theo PO và đối chiếu hao hụt sản xuất."
          />
        }
      />
      <KpiStrip
        items={[
          {
            label: "Tổng mặt hàng",
            value: products.length,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "group", value: "" }),
          },
          {
            label: "Túi",
            value: products.filter((p) => p.group === "Túi").length,
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "group", value: "Túi" }),
          },
          {
            label: "Màng",
            value: products.filter((p) => p.group === "Màng").length,
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "group", value: "Màng" }),
          },
        ]}
      />
      <DataTable
        rows={products as unknown as Record<string, unknown>[]}
        searchKeys={["id", "name", "material"]}
        presetFilter={preset}
        filters={[{ key: "group", label: "Nhóm", options: [...new Set(products.map((p) => p.group))] }]}
        columns={[
          { key: "id", label: "Mặt hàng" },
          { key: "material", label: "NVL chính" },
          { key: "name", label: "Tên" },
          { key: "status", label: "Định mức", render: (r) => `${materialSpec(String(r.material)).norm} · hao hụt ${materialSpec(String(r.material)).waste}` },
        ]}
        storageKey="bom"
        exportName="dinh-muc"
        onRow={(r) => go(`#/mat-hang/${r.id}`)}
      />
    </>
  );
}

export function SuppliersPage() {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  return (
    <>
      <Head
        title="Nhà cung cấp"
        desc="Hạt nhựa, trục in, màng nền. Lịch sử giao dịch, trả hàng và công nợ NCC bổ sung khi có số liệu."
        actions={
          <>
            <ActionButton
              label="Ghi nhận trả hàng"
              variant="default"
              title="Ghi nhận trả hàng nhà cung cấp"
              fields={[
                { name: "supplier", label: "Nhà cung cấp", type: "select", section: "Nhà cung cấp & hàng trả", options: suppliers.map((s) => s.name) },
                { name: "item", label: "Hàng trả", section: "Nhà cung cấp & hàng trả" },
                { name: "qty", label: "Số lượng", section: "Số lượng & lý do", hint: "Ghi rõ đơn vị theo chứng từ." },
                { name: "reason", label: "Lý do", type: "textarea", section: "Số lượng & lý do" },
              ]}
              nextStep="Phiếu trả hàng liên kết NCC và lô nhập; tồn kho điều chỉnh khi NCC xác nhận."
            />
            <ActionButton
              label="Thêm nhà cung cấp"
              fields={[
                { name: "id", label: "Mã NCC", section: "Thông tin nhà cung cấp", placeholder: "VD: NCC-04" },
                { name: "name", label: "Tên nhà cung cấp", section: "Thông tin nhà cung cấp" },
                { name: "item", label: "Hàng cung cấp", section: "Thông tin nhà cung cấp", placeholder: "PE, HD, PP…" },
                { name: "status", label: "Trạng thái", type: "select", section: "Thông tin nhà cung cấp", options: ["Đang giao dịch", "Tạm ngưng"] },
              ]}
              nextStep="Nhà cung cấp sẵn sàng để chọn khi tạo đề nghị/đơn mua."
            />
          </>
        }
      />
      <KpiStrip
        items={[
          {
            label: "Tổng NCC",
            value: suppliers.length,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "status", value: "" }),
          },
          {
            label: "Đang giao dịch",
            value: suppliers.filter((s) => s.status === "Đang giao dịch").length,
            tone: "success",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Đang giao dịch" }),
          },
          {
            label: "Tạm ngưng",
            value: suppliers.filter((s) => s.status === "Tạm ngưng").length,
            tone: "warning",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "status", value: "Tạm ngưng" }),
          },
        ]}
      />
      <DataTable
        rows={suppliers as unknown as Record<string, unknown>[]}
        searchKeys={["id", "name", "item", "status"]}
        presetFilter={preset}
        filters={[{ key: "status", label: "Trạng thái", options: [...new Set(suppliers.map((s) => s.status))] }]}
        columns={[
          { key: "id", label: "Mã" },
          { key: "name", label: "Tên" },
          { key: "item", label: "Hàng" },
          { key: "status", label: "TT", render: (r) => <Badge tone={r.status === "Đang giao dịch" ? "success" : "neutral"}>{String(r.status)}</Badge> },
        ]}
        storageKey="suppliers"
        exportName="nha-cung-cap"
      />
    </>
  );
}

export function StaffPage() {
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  return (
    <>
      <Head
        title="Nhân sự & tài khoản"
        desc="Mỗi tài khoản gắn bộ phận và vai trò. Chấm công / lương: ngoài phạm vi đến khi xác nhận."
        actions={
          <ActionButton
            label="Thêm tài khoản"
            fields={[
              { name: "name", label: "Họ tên", section: "Thông tin nhân sự" },
              {
                name: "dept",
                label: "Bộ phận",
                type: "select",
                section: "Thông tin nhân sự",
                options: ["Kinh doanh", "Thiết kế", "Nhập liệu", "Kế hoạch", "Xưởng Thổi", "Xưởng In", "QC", "Kho", "Mua hàng", "Quản trị"],
              },
              { name: "role", label: "Vai trò", type: "select", section: "Thông tin nhân sự", options: ["Nhân viên", "Tổ trưởng", "Trưởng bộ phận"] },
              {
                name: "account",
                label: "Tài khoản đăng nhập",
                section: "Tài khoản",
                placeholder: "ten@daiaau.vn",
                hint: "Phân quyền menu theo vai trò đăng nhập, không theo tài khoản riêng.",
              },
            ]}
            nextStep="Tài khoản đăng nhập theo bộ phận/vai trò; quản trị cấu hình quyền chi tiết khi cần."
          />
        }
      />
      <KpiStrip
        items={[
          {
            label: "Tổng nhân sự",
            value: staff.length,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "dept", value: "" }),
          },
          {
            label: "Tổ trưởng",
            value: staff.filter((s) => s.role === "Tổ trưởng").length,
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "role", value: "Tổ trưởng" }),
          },
          {
            label: "Trưởng bộ phận",
            value: staff.filter((s) => s.role === "Trưởng bộ phận").length,
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "role", value: "Trưởng bộ phận" }),
          },
        ]}
      />
      <DataTable
        rows={staff as unknown as Record<string, unknown>[]}
        searchKeys={["id", "name", "dept", "role"]}
        presetFilter={preset}
        filters={[
          { key: "dept", label: "Bộ phận", options: [...new Set(staff.map((s) => s.dept))] },
          { key: "role", label: "Vai trò", options: [...new Set(staff.map((s) => s.role))] },
        ]}
        columns={[
          { key: "id", label: "Mã" },
          { key: "name", label: "Họ tên" },
          { key: "dept", label: "Bộ phận" },
          { key: "role", label: "Vai trò" },
        ]}
        storageKey="staff"
        exportName="nhan-su"
      />
    </>
  );
}

export function AclPage() {
  return (
    <>
      <Head
        title="Phân quyền"
        desc="Mỗi bộ phận chỉ thấy thông tin và thao tác cần thiết. Bộ phận được phép cập nhật tài liệu dùng chung do quản trị cấu hình."
        actions={
          <ActionButton
            label="Cập nhật phân quyền"
            title="Cập nhật phân quyền"
            fields={[
              { name: "role", label: "Vai trò", type: "select", section: "Phạm vi & quyền", options: ROLES.map((r) => r.label) },
              { name: "group", label: "Nhóm chức năng", type: "select", section: "Phạm vi & quyền", options: NAV.map((g) => g.label) },
              { name: "action", label: "Quyền", type: "select", section: "Phạm vi & quyền", options: ["Xem", "Tạo / sửa", "Xóa", "Duyệt"] },
              { name: "note", label: "Ghi chú", type: "textarea", section: "Ghi chú" },
            ]}
            note="Ma trận hiện lấy trực tiếp từ menu theo vai trò; quyền chi tiết theo thao tác."
            nextStep="Thay đổi phân quyền cần quản trị xác nhận; ma trận bên dưới phản ánh menu theo vai trò."
          />
        }
      />
      <div className="panel vantus-card">
        <div className="table-wrap">
          <table className="data acl-table">
            <thead>
              <tr>
                <th>Nhóm chức năng</th>
                {ROLES.map((r) => (
                  <th key={r.id}>{r.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {NAV.map((g) => (
                <tr key={g.id}>
                  <td>
                    {g.label}
                    <span className="acl-count">{g.items.length}</span>
                  </td>
                  {ROLES.map((r) => {
                    const allowed = navForRole(r.id).some((x) => x.id === g.id);
                    return (
                      <td key={r.id} className="acl-cell">
                        {allowed ? (
                          <Check size={15} className="acl-yes" aria-label="Được xem" />
                        ) : (
                          <Minus size={15} className="acl-no" aria-label="Không thấy" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">Công nhân xưởng không thấy quản trị / công nợ. Danh sách người dùng, biểu mẫu, quy tắc mã máy và bộ phận cập nhật tài liệu do quản trị cấu hình.</p>
      </div>
    </>
  );
}

export function ApprovalPage() {
  return (
    <>
      <Head
        title="Quy trình phê duyệt"
        desc="Ngoại lệ QC, ưu tiên lệnh, đề nghị mua — người duyệt theo phân quyền."
        actions={
          <ActionButton
            label="Tạo yêu cầu duyệt"
            fields={[
              { name: "type", label: "Loại yêu cầu", type: "select", section: "Loại yêu cầu & chứng từ", options: ["Ngoại lệ QC", "Ưu tiên lệnh sản xuất", "Đề nghị mua", "Điều chỉnh kế hoạch"] },
              { name: "ref", label: "PO / LSX / Phiếu liên quan", section: "Loại yêu cầu & chứng từ", placeholder: "VD: PO-1027" },
              { name: "reason", label: "Lý do", type: "textarea", section: "Lý do" },
            ]}
            nextStep="Yêu cầu vào danh sách công việc chờ người duyệt theo phân quyền."
          />
        }
      />
      <TasksTable />
    </>
  );
}

export function AuditPage() {
  return (
    <>
      <Head
        title="Nhật ký hệ thống"
        desc="Ai làm gì, trên chứng từ nào. Bấm xuất CSV trong bảng để tải dữ liệu đang lọc."
        actions={
          <ActionButton
            label="Xuất nhật ký"
            variant="default"
            title="Xuất nhật ký hệ thống"
            confirmLabel="Tạo bản xuất (demo)"
            fields={[
              { name: "range", label: "Khoảng thời gian", type: "select", section: "Phạm vi xuất", options: ["Hôm nay", "7 ngày", "Tháng này"] },
              { name: "user", label: "Người dùng", type: "select", section: "Phạm vi xuất", options: ["Tất cả", "Hà", "Hoa", "Hùng", "Minh"] },
              { name: "action", label: "Hành động", type: "select", section: "Phạm vi xuất", options: ["Tất cả", "Phát hành LSX", "Ghi QC", "Báo cáo sản lượng", "Nhập kho"] },
            ]}
            nextStep="Tệp xuất theo bộ lọc hiện tại; dùng cho đối soát thao tác trên chứng từ."
          />
        }
      />
      <DataTable
        rows={auditLogs as unknown as Record<string, unknown>[]}
        searchKeys={["id", "time", "user", "action", "target"]}
        filters={[
          { key: "user", label: "Người dùng", options: [...new Set(auditLogs.map((a) => a.user))] },
          { key: "action", label: "Thao tác", options: [...new Set(auditLogs.map((a) => a.action))] },
        ]}
        columns={[
          { key: "time", label: "Thời điểm" },
          { key: "user", label: "Người" },
          { key: "action", label: "Thao tác" },
          { key: "target", label: "Đối tượng" },
        ]}
        storageKey="audit"
        exportName="nhat-ky"
      />
    </>
  );
}

export function ConfigPage() {
  return (
    <>
      <Head
        title="Cấu hình"
        desc="Quy tắc mã hóa PO / mã hàng / lô. Hạ tầng máy chủ tại nhà máy (on-premise)."
        actions={
          <ActionButton
            label="Lưu cấu hình"
            title="Lưu cấu hình hệ thống"
            fields={[
              { name: "poPrefix", label: "Tiền tố mã PO", section: "Quy tắc mã hóa", placeholder: "PO-", defaultValue: "PO-" },
              { name: "lotRule", label: "Quy tắc mã lô", section: "Quy tắc mã hóa", placeholder: "VD: LO-{KHO}-{YYMMDD}-{STT}", defaultValue: "LO-{KHO}-{YYMMDD}-{STT}", hint: "Giữ nguyên biến trong ngoặc nhọn để sinh mã tự động." },
              { name: "backup", label: "Sao lưu", type: "select", section: "Sao lưu & ghi chú", options: ["Chưa cấu hình", "Đề xuất: hằng ngày", "Khác"], defaultValue: "Đề xuất: hằng ngày" },
              { name: "note", label: "Ghi chú", type: "textarea", section: "Sao lưu & ghi chú" },
            ]}
            nextStep="Quy tắc mã áp dụng cho chứng từ mới; mã đã phát hành giữ nguyên."
          />
        }
      />
      <div className="grid-2">
        <section className="panel vantus-card">
          <SectionHeader title="Quy tắc mã hóa" action={<span className="chip">Đang áp dụng</span>} />
          <p className="note">Quy tắc đang áp dụng cho toàn hệ thống.</p>
          <dl className="attr-grid">
            <div>
              <dt>Tiền tố mã PO</dt>
              <dd className="tabular">PO-</dd>
            </div>
            <div>
              <dt>Mã hàng</dt>
              <dd className="tabular">{"MH-{CHẤT LIỆU}-{STT}"}</dd>
            </div>
            <div>
              <dt>Mã lô</dt>
              <dd className="tabular">{"LO-{KHO}-{YYMMDD}-{STT}"}</dd>
            </div>
            <div>
              <dt>Sao lưu</dt>
              <dd>Hằng ngày</dd>
            </div>
          </dl>
          <ul className="config-list">
            <li>Danh sách người dùng &amp; phân quyền chi tiết</li>
            <li>Biểu mẫu chứng từ / phiếu sản xuất</li>
            <li>Danh sách máy &amp; quy tắc mã máy</li>
            <li>Công thức hao hụt / năng suất / phế phẩm</li>
            <li>Tích hợp hệ thống &amp; phương án sao lưu</li>
          </ul>
        </section>
        <section className="panel vantus-card">
          <SectionHeader title="Hạ tầng & triển khai" action={<span className="chip">On-premise</span>} />
          <p className="note">Máy chủ đặt tại nhà máy. Lộ trình đề xuất theo 03 giai đoạn: khởi tạo dữ liệu nền, vận hành xưởng – kho – QC, báo cáo quản trị và tích hợp.</p>
        </section>
      </div>
    </>
  );
}
