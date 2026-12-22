"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { useState, type ReactNode } from "react";
import { ActionButton, formatViNumber, parseViNumber, type ActionValues } from "./ActionDialog";
import { Badge } from "./Badge";
import { HandoffCard } from "./Handoff";
import { historyForPo } from "@/lib/handoff";
import { EmptyState, KpiStrip, MiniTable, SectionHeader } from "./ui";
import { go } from "@/lib/hash";
import {
  WAREHOUSE_LABEL,
  lotsForMaterials,
  materialStock,
  pct,
  relatedMaterials,
  relatedSuppliers,
  tpLotsForOrderItem,
} from "@/lib/relations";
import {
  DEMO_TODAY,
  STAGE_LABEL,
  customerCredit,
  customerName,
  customers,
  debts,
  defects,
  deliveryRecords,
  designs,
  dataEntries,
  formatVnd,
  lots,
  machineName,
  materialSpec,
  orderItemValue,
  orderItemsList,
  orderProductIds,
  orderProductsFull,
  orderProductsLabel,
  orderRemaining,
  orderTotal,
  orderValue,
  orderVatAmount,
  orders,
  productName,
  products,
  purchases,
  qcRecords,
  suppliers,
  warehouseMoves,
  workOrders,
  workflowForPo,
} from "@/lib/seed";

function dueLabel(tone: string) {
  if (tone === "danger") return "Quá hạn";
  if (tone === "warning") return "Sắp đến hạn";
  if (tone === "success") return "Đã giao";
  return "Còn hạn";
}

function fmtDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

export function OrderDetail({ id }: { id: string }) {
  const [tab, setTab] = useState("overview");
  const order = orders.find((o) => o.id === id);
  if (!order) {
    return (
      <div className="panel">
        <EmptyState>
          Không thấy đơn {id}.{" "}
          <button type="button" className="btn" onClick={() => go("#/don-hang")}>
            Về danh sách
          </button>
        </EmptyState>
      </div>
    );
  }
  const steps = workflowForPo(order.id);
  const lsx = workOrders.filter((w) => w.po === order.id);
  const done = steps.filter((s) => s.tone === "success").length;
  const items = orderItemsList(order);
  const multiItem = items.length > 1;
  const product = products.find((p) => p.id === order.productId);
  const productIds = orderProductIds(order);
  const itemProducts = items
    .map((item) => products.find((p) => p.id === item.productId))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const designRows = designs.filter((d) => d.po === order.id);
  const entryRows = dataEntries.filter((e) => e.po === order.id);
  const mats = Array.from(
    new Map(itemProducts.flatMap((p) => relatedMaterials(p)).map((m) => [m.id, m])).values(),
  );
  const matIds = mats.map((m) => m.id);
  const sups = Array.from(
    new Map(itemProducts.flatMap((p) => relatedSuppliers(p)).map((s) => [s.id, s])).values(),
  );
  const supplierRows = sups.length > 0 ? sups : suppliers;
  const poPurchases = purchases.filter(
    (p) => p.po === order.id || (p.po === "—" && matIds.includes(p.sku)),
  );
  const productLots = lots.filter(
    (l) => productIds.includes(l.sku) && (!l.po || l.po === order.id),
  );
  const nvlLots = lotsForMaterials(matIds);
  const lotIds = new Set([...productLots.map((l) => l.id), ...nvlLots.map((l) => l.id)]);
  const moves = warehouseMoves.filter((m) => lotIds.has(m.lot));
  const qc = qcRecords.filter((q) => q.po === order.id);
  const poDefects = defects.filter((d) => d.po === order.id);
  const poDeliveries = deliveryRecords.filter((d) => d.po === order.id);
  const poDebts = debts.filter((d) => d.po === order.id);
  const customerDebts = debts.filter((d) => d.customerId === order.customerId);
  const credit = customerCredit(order.customerId);
  const customer = customers.find((c) => c.id === order.customerId);
  const history = historyForPo(order.id);
  const itemById = new Map(items.map((item) => [item.id, item]));
  const deliveredQty = (itemId: string) =>
    poDeliveries.filter((d) => d.itemId === itemId).reduce((sum, d) => sum + d.qtyKg, 0);
  const firstItem = items[0];
  const itemFromValues = (v: ActionValues) => items.find((item) => item.id === v.item) ?? firstItem;
  const deliveryLotsFor = (v: ActionValues) => tpLotsForOrderItem(order.id, itemFromValues(v).productId);
  const baseStatuses = ["Chờ duyệt mẫu", "Đang sản xuất", "Trễ hạn"];
  const statusOptions =
    order.status === "Đã giao"
      ? [...baseStatuses, "Đã giao"]
      : baseStatuses.includes(order.status)
        ? baseStatuses
        : [order.status, ...baseStatuses];

  return (
    <>
      <div className="panel vantus-card record-card">
        <div className="record-top">
          <div className="record-main">
            <span className="record-eyebrow">Hồ sơ đơn hàng</span>
            <div className="record-title">
              <span className="tabular">{order.id}</span>
              <Badge tone={order.statusTone}>{order.status}</Badge>
            </div>
            <p className="record-sub">
              {customerName(order.customerId)} · {orderProductsLabel(order)} ·{" "}
              <span className="tabular">{formatViNumber(order.qtyKg)} kg</span>
            </p>
          </div>
          <div className="record-actions">
            <ActionButton
              label="Ghi nhận giao hàng"
              variant="default"
              title={`Ghi nhận giao hàng · ${order.id}`}
              fields={[
                ...(multiItem
                  ? [
                      {
                        name: "item",
                        label: "Dòng hàng",
                        type: "select" as const,
                        section: "Thông tin giao hàng",
                        defaultValue: firstItem.id,
                        options: items.map((item) => ({
                          value: item.id,
                          label: `${item.productId} · ${productName(item.productId)} · ${formatViNumber(item.qtyKg)} kg`,
                        })),
                        hint: "Chọn đúng dòng hàng cần giao; lô TP và sản lượng được kiểm theo dòng đó.",
                      },
                    ]
                  : []),
                {
                  name: "date",
                  label: "Ngày giao",
                  type: "date",
                  section: "Thông tin giao hàng",
                  defaultValue: DEMO_TODAY,
                },
                {
                  name: "lot",
                  label: "Lô TP",
                  type: "select",
                  section: "Thông tin giao hàng",
                  defaultValue: "",
                  dependsOn: multiItem ? ["item"] : undefined,
                  placeholder: (v: ActionValues) =>
                    deliveryLotsFor(v).length > 0
                      ? "Chọn lô thành phẩm đã QC đạt…"
                      : `Chưa có lô thành phẩm cho ${productName(itemFromValues(v).productId)}`,
                  options: (v: ActionValues) =>
                    deliveryLotsFor(v).map((l) => ({
                      value: l.id,
                      label: `${l.id} · ${formatViNumber(l.qty)} ${l.unit} · ${l.status}`,
                    })),
                  hint: "Chỉ lô thành phẩm Đã QC đạt của dòng hàng mới đủ điều kiện ghi nhận giao hàng.",
                },
                {
                  name: "qty",
                  label: "Số lượng giao",
                  unit: "kg",
                  section: "Thông tin giao hàng",
                  defaultValue: String(firstItem.qtyKg),
                  hint: (v: ActionValues) => {
                    const item = itemFromValues(v);
                    const delivered = deliveredQty(item.id);
                    return `Dòng ${productName(item.productId)}: ${formatViNumber(item.qtyKg)} kg, đã giao ${formatViNumber(delivered)} kg, còn ${formatViNumber(Math.max(0, item.qtyKg - delivered))} kg. Có thể giao một phần không vượt sản lượng còn lại.`;
                  },
                },
                {
                  name: "receiver",
                  label: "Người nhận / xe",
                  section: "Xác nhận & ghi chú",
                  required: true,
                  placeholder: "VD: Anh Tuấn — xe 51C-123.45",
                },
                { name: "note", label: "Ghi chú", type: "textarea", section: "Xác nhận & ghi chú" },
              ]}
              validate={(v) => {
                const errs: Record<string, string> = {};
                const item = itemFromValues(v);
                const lotsForSelected = deliveryLotsFor(v);
                const lot = lotsForSelected.find((l) => l.id === v.lot);
                const qty = parseViNumber(v.qty);
                const delivered = deliveredQty(item.id);
                const remaining = Math.max(0, item.qtyKg - delivered);
                if (order.status === "Đã giao") {
                  errs.lot = "Đơn đã ở trạng thái Đã giao — không ghi nhận thêm phiếu giao hàng.";
                  return errs;
                }
                if (!v.date) errs.date = "Chọn ngày giao thực tế.";
                if (!v.lot) {
                  errs.lot =
                    lotsForSelected.length === 0
                      ? `Chưa có lô thành phẩm nào cho ${productName(item.productId)} — cần QC đạt và nhập kho TP trước.`
                      : "Chọn lô thành phẩm đã QC đạt để giao.";
                } else if (!lot) {
                  errs.lot = multiItem
                    ? `Lô thành phẩm không hợp lệ với dòng hàng ${item.productId}.`
                    : "Lô thành phẩm không hợp lệ với mặt hàng của PO.";
                } else if (lot.status !== "Đã QC đạt") {
                  errs.lot = `Lô ${lot.id} đang "${lot.status}" — chưa đạt QC nên không thể ghi nhận giao hàng.`;
                }
                if (remaining <= 0) {
                  errs.qty = multiItem
                    ? `Dòng ${item.productId} đã giao đủ ${formatViNumber(item.qtyKg)} kg.`
                    : `PO đã giao đủ ${formatViNumber(item.qtyKg)} kg.`;
                } else if (!v.qty.trim()) errs.qty = "Nhập số lượng giao (kg).";
                else if (qty === null || qty <= 0) errs.qty = "Số lượng giao phải là số lớn hơn 0 kg.";
                else if (qty > remaining) {
                  errs.qty = multiItem
                    ? `Vượt sản lượng còn lại của dòng ${item.productId} (${formatViNumber(remaining)} kg).`
                    : `Không vượt sản lượng PO (${formatViNumber(item.qtyKg)} kg).`;
                } else if (lot && qty > lot.qty) errs.qty = `Vượt tồn lô ${lot.id} (${formatViNumber(lot.qty)} ${lot.unit}).`;
                if (!v.receiver.trim()) errs.receiver = "Ghi người nhận / xe để đối chiếu công nợ và chứng từ.";
                return errs;
              }}
              summary={(v) => {
                const item = itemFromValues(v);
                const lotsForSelected = deliveryLotsFor(v);
                const lot = lotsForSelected.find((l) => l.id === v.lot);
                const qty = parseViNumber(v.qty);
                const delivered = deliveredQty(item.id);
                const remaining = Math.max(0, item.qtyKg - delivered);
                if (order.status === "Đã giao") {
                  return (
                    <div className="summary-row summary-warn">
                      <span>Trạng thái đơn</span>
                      <span>Đơn đã giao — không thể ghi nhận giao hàng lần nữa.</span>
                    </div>
                  );
                }
                return (
                  <>
                    {multiItem ? (
                      <div className="summary-row">
                        <span>Dòng hàng</span>
                        <span>
                          {item.id} · {productName(item.productId)} — {formatViNumber(item.qtyKg)} kg
                          {delivered > 0 ? ` (đã giao ${formatViNumber(delivered)} kg)` : ""}
                        </span>
                      </div>
                    ) : null}
                    <div className="summary-row">
                      <span>Lô TP &amp; điều kiện QC</span>
                      {lot ? (
                        <span className={lot.status === "Đã QC đạt" ? undefined : "summary-error"}>
                          {lot.id} · {lot.status}
                          {lot.status !== "Đã QC đạt" ? " — chưa đủ điều kiện giao" : ""}
                        </span>
                      ) : (
                        <span className={lotsForSelected.every((l) => l.status !== "Đã QC đạt") ? "summary-error" : undefined}>
                          {lotsForSelected.length === 0
                            ? "Chưa có lô TP nào của mặt hàng"
                            : lotsForSelected.every((l) => l.status !== "Đã QC đạt")
                              ? `Chưa có lô TP đạt QC (hiện có: ${lotsForSelected.map((l) => `${l.id} — ${l.status}`).join("; ")})`
                              : "Chưa chọn lô thành phẩm"}
                        </span>
                      )}
                    </div>
                    {qty !== null && qty > 0 ? (
                      <div
                        className={`summary-row${
                          qty > remaining || (lot && qty > lot.qty) ? " summary-warn" : ""
                        }`}
                      >
                        <span>Số lượng giao</span>
                        <span>
                          {formatViNumber(qty)} / {formatViNumber(item.qtyKg)} kg PO (
                          {item.qtyKg > 0 ? Math.round((qty / item.qtyKg) * 100) : 0}%)
                          {multiItem ? ` · còn lại ${formatViNumber(remaining)} kg` : ""}
                          {lot ? ` · tồn lô ${formatViNumber(lot.qty)} ${lot.unit}` : ""}
                        </span>
                      </div>
                    ) : null}
                    {poDefects.some((d) => d.status === "Chờ xử lý") ? (
                      <div className="summary-row summary-warn">
                        <span>Lưu ý chất lượng</span>
                        <span>PO còn lỗi hàng chờ xử lý — xác nhận lại QC trước khi giao.</span>
                      </div>
                    ) : null}
                  </>
                );
              }}
              nextStep="Bước Giao hàng hoàn tất; đối chiếu công nợ PO tại Công nợ (#/cong-no)."
            />
            <ActionButton
              label="Cập nhật đơn hàng"
              title={`Cập nhật đơn hàng · ${order.id}`}
              fields={[
                { name: "qty", label: "Sản lượng", unit: "kg", section: "Thông tin điều chỉnh", defaultValue: String(order.qtyKg) },
                { name: "due", label: "Hạn giao", type: "date", section: "Thông tin điều chỉnh", defaultValue: order.due, hint: `Ngày demo cố định: ${fmtDate(DEMO_TODAY)}.` },
                {
                  name: "status",
                  label: "Trạng thái",
                  type: "select",
                  section: "Thông tin điều chỉnh",
                  options: statusOptions,
                  defaultValue: order.status,
                  hint:
                    order.status === "Đã giao"
                      ? "Đơn đã giao — chỉ điều chỉnh thông tin khác nếu có."
                      : "Chuyển sang Đã giao được ghi nhận qua nút Ghi nhận giao hàng.",
                },
                {
                  name: "note",
                  label: "Lý do thay đổi",
                  type: "textarea",
                  section: "Lý do thay đổi",
                  required: true,
                  placeholder: "Bắt buộc khi thay đổi — VD: khách xin dời hạn giao 2 ngày…",
                  hint: "Bắt buộc khi thay đổi sản lượng, hạn giao hoặc trạng thái.",
                },
              ]}
              validate={(v) => {
                const errs: Record<string, string> = {};
                const qty = parseViNumber(v.qty);
                const changed = qty !== order.qtyKg || v.due !== order.due || v.status !== order.status;
                if (!v.qty.trim()) errs.qty = "Nhập sản lượng đơn hàng (kg).";
                else if (qty === null || qty <= 0) errs.qty = "Sản lượng phải là số lớn hơn 0 kg.";
                if (!v.due) errs.due = "Chọn hạn giao.";
                else if (v.due !== order.due && v.due < DEMO_TODAY) {
                  errs.due = `Hạn giao mới không được trước ngày demo ${fmtDate(DEMO_TODAY)}.`;
                }
                if (v.status === "Đã giao" && order.status !== "Đã giao") {
                  errs.status = "Không đặt Đã giao thủ công — dùng nút Ghi nhận giao hàng để xác nhận lô TP đạt QC.";
                }
                if (!changed) errs.qty = "Chưa có thay đổi nào so với đơn hiện tại.";
                if (changed && !v.note.trim()) errs.note = "Ghi lý do khi thay đổi sản lượng / hạn giao / trạng thái.";
                return errs;
              }}
              summary={(v) => {
                const qty = parseViNumber(v.qty);
                const rows: ReactNode[] = [];
                if (qty !== null && qty !== order.qtyKg) {
                  rows.push(
                    <div key="qty" className={`summary-row${qty > order.qtyKg ? " summary-warn" : ""}`}>
                      <span>Sản lượng</span>
                      <span>
                        {formatViNumber(order.qtyKg)} → <strong>{formatViNumber(qty)} kg</strong>
                        {qty > order.qtyKg ? " (tăng — cập nhật kế hoạch SX liên quan)" : ""}
                      </span>
                    </div>,
                  );
                }
                if (v.due !== order.due) {
                  const invalidDue = Boolean(v.due && v.due < DEMO_TODAY);
                  rows.push(
                    <div key="due" className={`summary-row${invalidDue ? " summary-error" : ""}`}>
                      <span>Hạn giao</span>
                      <span>
                        {fmtDate(order.due)} → <strong>{v.due ? fmtDate(v.due) : "—"}</strong>
                        {invalidDue ? " — trước ngày demo, không hợp lệ" : ""}
                      </span>
                    </div>,
                  );
                }
                if (v.status !== order.status) {
                  rows.push(
                    <div key="status" className="summary-row">
                      <span>Trạng thái</span>
                      <span>
                        {order.status} → <strong>{v.status}</strong>
                      </span>
                    </div>,
                  );
                }
                if (rows.length === 0) {
                  return (
                    <div className="summary-row">
                      <span>Thay đổi</span>
                      <span>Chưa có thay đổi so với đơn hiện tại.</span>
                    </div>
                  );
                }
                return <>{rows}</>;
              }}
              note="Dữ liệu đã qua công đoạn không mở sửa tự do — thay đổi cần ghi nhận lý do."
              nextStep="Thay đổi hạn giao/trạng thái cập nhật cảnh báo đơn và kế hoạch sản xuất liên quan; Đã giao chỉ ghi qua phiếu giao hàng."
            />
          </div>
        </div>
        <dl className="record-meta">
          <div>
            <dt>Khách hàng</dt>
            <dd>
              <button type="button" className="btn-ghost" onClick={() => go(`#/khach-hang/${order.customerId}`)}>
                {customerName(order.customerId)}
              </button>
            </dd>
          </div>
          <div>
            <dt>Mặt hàng</dt>
            <dd>
              {multiItem ? (
                <button type="button" className="btn-ghost" onClick={() => setTab("overview")}>
                  {items.length} mặt hàng · {orderProductsFull(order)}
                </button>
              ) : (
                <button type="button" className="btn-ghost" onClick={() => go(`#/mat-hang/${order.productId}`)}>
                  {order.productId}
                </button>
              )}
            </dd>
          </div>
          <div>
            <dt>Sản lượng</dt>
            <dd className="tabular">{formatViNumber(order.qtyKg)} kg</dd>
          </div>
          <div>
            <dt>Hạn giao</dt>
            <dd className="tabular">{fmtDate(order.due)}</dd>
          </div>
          <div>
            <dt>Công đoạn</dt>
            <dd>{order.stage}</dd>
          </div>
          <div>
            <dt>Kinh doanh</dt>
            <dd>{order.sales}</dd>
          </div>
          <div>
            <dt>Ngày đặt</dt>
            <dd className="tabular">{fmtDate(order.poDate)}</dd>
          </div>
          <div>
            <dt>Hợp đồng</dt>
            <dd className="tabular">{order.contractNo}</dd>
          </div>
          <div>
            <dt>Ưu tiên</dt>
            <dd>{order.priority}</dd>
          </div>
          <div>
            <dt>Phương thức giao</dt>
            <dd>{order.deliveryMethod}</dd>
          </div>
          <div>
            <dt>Địa chỉ giao</dt>
            <dd>{order.deliveryAddress}</dd>
          </div>
          <div>
            <dt>Liên hệ</dt>
            <dd>
              {customer ? `${customer.contact} · ${customer.phone}` : "—"}
            </dd>
          </div>
        </dl>
      </div>
      <HandoffCard po={order.id} />
      <KpiStrip
        items={[
          {
            label: "Sản lượng",
            value: `${formatViNumber(order.qtyKg)} kg`,
            hint: multiItem ? `Theo PO · ${items.length} mặt hàng · bấm xem tổng quan` : "Theo PO · bấm xem tổng quan",
            onClick: () => setTab("overview"),
          },
          { label: "Bước hoàn thành", value: `${done}/${steps.length}`, hint: "Bấm để xem luồng", pill: `${done} bước`, tone: "success", onClick: () => setTab("overview") },
          { label: "Lệnh SX", value: lsx.length, hint: "Bấm để mở tab lệnh", onClick: () => setTab("lsx") },
          {
            label: "Cảnh báo hạn",
            value: dueLabel(order.dueTone),
            hint: `${fmtDate(order.due)} · bấm để xem giao hàng`,
            tone: order.dueTone,
            pill: order.dueTone === "danger" ? "Trễ" : order.dueTone === "warning" ? "Gần hạn" : "Đúng hạn",
            onClick: () => setTab("delivery"),
          },
        ]}
      />

      <div className="panel vantus-card detail-tabs-card">
        <Tabs.Root value={tab} onValueChange={setTab}>
          <Tabs.List className="tabs" aria-label="Thông tin đơn hàng">
            <Tabs.Trigger className="tab" value="overview">
              Tổng quan
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="lsx">
              Lệnh sản xuất ({lsx.length})
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="design">
              Thiết kế &amp; nhập liệu
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="purchase">
              NVL &amp; mua hàng ({mats.length + poPurchases.length})
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="stock">
              Kho &amp; lô ({productLots.length + nvlLots.length})
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="qc">
              Chất lượng ({qc.length + poDefects.length})
            </Tabs.Trigger>
            <Tabs.Trigger className="tab" value="delivery">
              Giao hàng &amp; công nợ ({poDebts.length})
            </Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="overview" className="tab-panel detail-body">
            <div className="detail-grid-2">
              <div className="detail-sub">
                <SectionHeader title="Thông tin đơn hàng" action={<Badge tone={order.statusTone}>{order.status}</Badge>} />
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
                    <dd>{multiItem ? `${items.length} mặt hàng · ${orderProductsFull(order)}` : product ? `${product.id} · ${product.name}` : order.productId}</dd>
                  </div>
                  <div>
                    <dt>Nhóm / chất liệu</dt>
                    <dd>{itemProducts.length > 0 ? [...new Set(itemProducts.map((p) => `${p.group} · ${p.material}`))].join("; ") : "—"}</dd>
                  </div>
                  <div>
                    <dt>Sản lượng</dt>
                    <dd className="tabular">
                      {formatViNumber(order.qtyKg)} kg{multiItem ? ` · ${items.length} dòng hàng` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt>Hạn giao</dt>
                    <dd className="tabular">
                      {fmtDate(order.due)}{" "}
                      <Badge tone={order.dueTone}>{dueLabel(order.dueTone)}</Badge>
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
                  <div>
                    <dt>Ngày đặt</dt>
                    <dd className="tabular">{fmtDate(order.poDate)}</dd>
                  </div>
                  <div>
                    <dt>Hợp đồng</dt>
                    <dd className="tabular">{order.contractNo}</dd>
                  </div>
                  <div>
                    <dt>Ưu tiên</dt>
                    <dd>{order.priority}</dd>
                  </div>
                  <div>
                    <dt>Phương thức giao</dt>
                    <dd>{order.deliveryMethod}</dd>
                  </div>
                  <div>
                    <dt>Địa chỉ giao</dt>
                    <dd>{order.deliveryAddress}</dd>
                  </div>
                  <div>
                    <dt>Liên hệ</dt>
                    <dd>{customer ? `${customer.contact} · ${customer.phone} · ${customer.email}` : "—"}</dd>
                  </div>
                  <div>
                    <dt>Ghi chú</dt>
                    <dd>{order.note || "—"}</dd>
                  </div>
                </dl>
              </div>
              <div className="detail-sub">
                <SectionHeader
                  title="Luồng xuyên suốt"
                  action={
                    <span className="chip">
                      {done}/{steps.length} bước · {pct(done, steps.length)}
                    </span>
                  }
                />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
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
                <p className="note" style={{ margin: "0 0.75rem 0.75rem" }}>
                  Dữ liệu đã qua công đoạn không mở sửa tự do trên demo — chỉ xem và truy vết. Công đoạn In chỉ áp dụng khi có ít nhất một mặt hàng cần in.
                </p>
              </div>
            </div>
            <div className="detail-stack" style={{ marginTop: "0.75rem" }}>
              <div className="detail-sub">
                <SectionHeader
                  title="Mặt hàng trong đơn"
                  action={
                    <span className="chip">
                      {items.length} dòng · {formatViNumber(order.qtyKg)} kg
                    </span>
                  }
                />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Dòng", "Mặt hàng", "Quy cách", "SL (kg)", "Đơn giá", "Thành tiền", "Đã giao", "Ghi chú"]}
                    rows={items.map((item, index) => {
                      const p = products.find((x) => x.id === item.productId);
                      const delivered = deliveredQty(item.id);
                      return [
                        <span key="line" className="tabular">
                          Dòng {index + 1}
                        </span>,
                        <button key="product" type="button" className="btn-ghost" onClick={() => go(`#/mat-hang/${item.productId}`)}>
                          {item.productId} · {productName(item.productId)}
                        </button>,
                        p ? `${p.size} · ${p.thickness} · ${p.material}` : "—",
                        <span key="qty" className="tabular">
                          {formatViNumber(item.qtyKg)}
                        </span>,
                        <span key="price" className="tabular">
                          {formatVnd(item.unitPrice)}/kg
                        </span>,
                        <span key="amount" className="tabular">
                          {formatVnd(orderItemValue(item))}
                        </span>,
                        <span key="delivered" className="tabular">
                          {formatViNumber(delivered)} kg
                        </span>,
                        item.note ?? "—",
                      ];
                    })}
                    align={["left", "left", "left", "right", "right", "right", "right", "left"]}
                    empty="Chưa có dòng hàng nào."
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader
                  title="Thông tin thương mại & thanh toán"
                  action={<span className="chip">{formatVnd(orderTotal(order))}</span>}
                />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <dl className="attr-grid">
                    <div>
                      <dt>Tạm tính (chưa VAT)</dt>
                      <dd className="tabular">{formatVnd(orderValue(order.id))}</dd>
                    </div>
                    <div>
                      <dt>VAT {Math.round(order.vatRate * 100)}%</dt>
                      <dd className="tabular">{formatVnd(orderVatAmount(order))}</dd>
                    </div>
                    <div>
                      <dt>Phí giao hàng</dt>
                      <dd className="tabular">{formatVnd(order.shippingFee)}</dd>
                    </div>
                    <div>
                      <dt>Tổng thanh toán</dt>
                      <dd className="tabular">{formatVnd(orderTotal(order))}</dd>
                    </div>
                    <div>
                      <dt>Đã cọc / thanh toán</dt>
                      <dd className="tabular">{formatVnd(order.depositPaid)}</dd>
                    </div>
                    <div>
                      <dt>Còn lại</dt>
                      <dd className="tabular">{formatVnd(orderRemaining(order))}</dd>
                    </div>
                    <div>
                      <dt>Điều khoản thanh toán</dt>
                      <dd>{order.paymentTerms}</dd>
                    </div>
                    <div>
                      <dt>Hạn mức công nợ khách</dt>
                      <dd>
                        {credit.limit} · {credit.term}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader
                  title="Lịch sử thay đổi gần nhất"
                  action={<span className="chip">{history.length} bản ghi</span>}
                />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Thời gian", "Người thực hiện", "Hành động", "Đối tượng"]}
                    rows={history.slice(0, 8).map((log) => [
                      <span key="time" className="tabular">
                        {log.time}
                      </span>,
                      log.user,
                      log.action,
                      <span key="target" className="tabular">
                        {log.target}
                      </span>,
                    ])}
                    align={["left", "left", "left", "left"]}
                    empty="Chưa có bản ghi thay đổi cho PO này."
                  />
                </div>
              </div>
            </div>
          </Tabs.Content>

          <Tabs.Content value="lsx" className="tab-panel detail-body">
            <div className="detail-sub">
              <SectionHeader title="Lệnh sản xuất theo PO" action={<span className="chip">{lsx.length} lệnh</span>} />
              <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                <MiniTable
                  cols={["LSX", "Mặt hàng", "Công đoạn", "Máy", "Ca", "KH kg", "TT kg", "Trạng thái"]}
                  rows={lsx.map((w) => [
                    <button key="id" type="button" className="btn-ghost" onClick={() => go(`#/lenh-san-xuat/${w.id}`)}>
                      {w.id}
                    </button>,
                    w.itemId ? `${w.itemId} · ${productName(w.productId)}` : productName(w.productId),
                    STAGE_LABEL[w.stage],
                    machineName(w.machine),
                    w.shift,
                    <span key="plan" className="tabular">
                      {formatViNumber(w.planKg)}
                    </span>,
                    <span key="actual" className="tabular">
                      {formatViNumber(w.actualKg)}
                    </span>,
                    <Badge key="status" tone={w.statusTone}>
                      {w.status}
                    </Badge>,
                  ])}
                  align={["left", "left", "left", "left", "left", "right", "right", "left"]}
                  empty="PO chưa có lệnh sản xuất (minh họa)."
                />
              </div>
            </div>
            <p className="note">
              Thứ tự xưởng: Thổi → Chia cuộn / Xếp → In (nếu có) → Cắt. Lệnh được tạo từ kế hoạch sản xuất.
            </p>
          </Tabs.Content>

          <Tabs.Content value="design" className="tab-panel detail-body">
            <div className="detail-grid-2">
              <div className="detail-sub">
                <SectionHeader
                  title="Hồ sơ thiết kế"
                  action={<span className="chip">{designRows.length} hồ sơ</span>}
                />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã thiết kế", "Mặt hàng", "Phiên bản", "Trạng thái", ""]}
                    rows={designRows.map((design) => [
                      <span key="id" className="tabular">
                        {design.id}
                      </span>,
                      <span key="product">
                        {productName(design.productId)}
                        {design.itemId ? ` · ${design.itemId}` : ""}
                      </span>,
                      design.version,
                      <Badge key="tone" tone={design.tone}>
                        {design.status}
                      </Badge>,
                      <button key="open" type="button" className="btn-ghost" onClick={() => go(`#/thiet-ke/${design.id}`)}>
                        Mở thiết kế
                      </button>,
                    ])}
                    align={["left", "left", "left", "left", "right"]}
                    empty="PO chưa có hồ sơ thiết kế."
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Phiếu nhập liệu" action={<span className="chip">{entryRows.length} phiếu</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã phiếu", "Mặt hàng", "Trạng thái", "Thiết kế & duyệt"]}
                    rows={entryRows.map((entry) => [
                      <span key="id" className="tabular">
                        {entry.id}
                      </span>,
                      <span key="product">
                        {productName(entry.productId)}
                        {entry.itemId ? ` · ${entry.itemId}` : ""}
                      </span>,
                      <Badge key="tone" tone={entry.tone}>
                        {entry.status}
                      </Badge>,
                      "Xem tab thiết kế / checklist duyệt mẫu",
                    ])}
                    align={["left", "left", "left", "left"]}
                    empty="PO chưa có phiếu nhập liệu."
                  />
                </div>
              </div>
            </div>
            <p className="note">Quy tắc: mỗi dòng hàng có hồ sơ thiết kế / phiếu nhập liệu riêng và phải xong trước khi lên lệnh sản xuất (theo luồng xuyên suốt).</p>
          </Tabs.Content>

          <Tabs.Content value="purchase" className="tab-panel detail-body">
            <div className="detail-stack">
              <div className="detail-sub">
                <SectionHeader
                  title="Nguyên vật liệu sử dụng"
                  action={
                    <span className="chip">
                      {itemProducts.length > 0 ? [...new Set(itemProducts.map((p) => p.material))].join(" / ") : "—"}
                    </span>
                  }
                />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã NVL", "Tên", "Nhóm", "ĐVT", "Tồn kho NVL", "Định mức", "Hao hụt", "Giá"]}
                    rows={mats.map((m) => {
                      const spec = materialSpec(m.id);
                      return [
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
                          {spec.norm}
                        </span>,
                        <span key="waste" className="tabular">
                          {spec.waste}
                        </span>,
                        <span key="price" className="tabular">
                          {spec.price}
                        </span>,
                      ];
                    })}
                    align={["left", "left", "left", "left", "right", "right", "right", "right"]}
                    empty="Chưa map NVL cho mặt hàng này."
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Đề nghị / đơn mua hàng" action={<span className="chip">{poPurchases.length} chứng từ</span>} />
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
                    align={["left", "left", "left", "left", "right", "left"]}
                    empty="PO chưa có đề nghị mua hàng liên quan (minh họa)."
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Nhà cung cấp liên quan" action={<span className="chip">{sups.length > 0 ? "Theo chất liệu" : "Chưa map"}</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã NCC", "Nhà cung cấp", "Hàng cung cấp", "Trạng thái"]}
                    rows={supplierRows.map((s) => [
                      <span key="id" className="tabular">
                        {s.id}
                      </span>,
                      s.name,
                      s.item,
                      <Badge key="st" tone={s.status === "Đang giao dịch" ? "success" : "neutral"}>
                        {s.status}
                      </Badge>,
                    ])}
                  />
                </div>
              </div>
              <p className="note">Định mức NVL, giá mua và tỷ lệ hao hụt theo quy chuẩn từng NVL của mặt hàng.</p>
            </div>
          </Tabs.Content>

          <Tabs.Content value="stock" className="tab-panel detail-body">
            <div className="detail-stack">
              <div className="detail-sub">
                <SectionHeader title="Lô thành phẩm / bán thành phẩm" action={<span className="chip">{productLots.length} lô</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã lô", "Mã hàng", "Kho", "SL", "ĐVT", "Trạng thái"]}
                    rows={(productLots.length > 0 ? productLots : lots.filter((l) => l.sku === order.productId)).map((l) => [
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
                    align={["left", "left", "left", "right", "left", "left"]}
                    empty="Chưa có lô TP / BTP cho mặt hàng này (minh họa)."
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Lô nguyên liệu liên quan" action={<span className="chip">{nvlLots.length} lô</span>} />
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
                    align={["left", "left", "left", "right", "left", "left"]}
                    empty="Chưa có lô NVL trong seed cho nhóm nguyên liệu này."
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Phiếu nhập / xuất / chuyển kho" action={<span className="chip">{moves.length} phiếu</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã phiếu", "Loại", "Mã hàng", "Lô", "SL", "Trạng thái"]}
                    rows={moves.slice(0, 12).map((m) => [
                      <span key="id" className="tabular">
                        {m.id}
                      </span>,
                      m.type,
                      <span key="sku" className="tabular">
                        {m.sku}
                      </span>,
                      <span key="lot" className="tabular">
                        {m.lot}
                      </span>,
                      m.qty,
                      m.status,
                    ])}
                    align={["left", "left", "left", "left", "right", "left"]}
                    empty="Chưa có phiếu kho gắn mặt hàng / NVL này."
                  />
                </div>
              </div>
              <p className="note">Cân bằng kho: Xuất SX = Đạt + Phế phẩm + Trả về + Hao hụt.</p>
            </div>
          </Tabs.Content>

          <Tabs.Content value="qc" className="tab-panel detail-body">
            <div className="detail-stack">
              <div className="detail-sub">
                <SectionHeader title="Phiếu kiểm QC theo PO" action={<span className="chip">{qc.length} phiếu</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Phiếu QC", "Mặt hàng", "Lô", "Công đoạn", "Kết quả", "Người kiểm"]}
                    rows={qc.map((q) => {
                      const item = q.itemId ? itemById.get(q.itemId) : undefined;
                      return [
                        <span key="id" className="tabular">
                          {q.id}
                        </span>,
                        item ? `${item.productId} · ${productName(item.productId)}` : "—",
                        <span key="lot" className="tabular">
                          {q.lot}
                        </span>,
                        q.stage,
                        <Badge key="tone" tone={q.resultTone}>
                          {q.result}
                        </Badge>,
                        q.inspector,
                      ];
                    })}
                    align={["left", "left", "left", "left", "left", "left"]}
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
                    align={["left", "left", "left", "right", "left"]}
                    empty="Chưa ghi nhận lỗi cho PO này."
                  />
                </div>
              </div>
              <p className="note">Điểm kiểm QC online / offline linh hoạt theo mặt hàng — không mặc định 100%.</p>
            </div>
          </Tabs.Content>

          <Tabs.Content value="delivery" className="tab-panel detail-body">
            <div className="detail-stack">
              <div className="detail-sub">
                <SectionHeader
                  title="Tổng hợp giao hàng theo dòng"
                  action={
                    <span className="chip">
                      {poDeliveries.length} phiếu · {formatViNumber(poDeliveries.reduce((s, d) => s + d.qtyKg, 0))} kg
                    </span>
                  }
                />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Dòng hàng", "SL PO (kg)", "Đã giao (kg)", "Còn lại (kg)", "Trạng thái giao"]}
                    rows={items.map((item) => {
                      const delivered = deliveredQty(item.id);
                      const remaining = Math.max(0, item.qtyKg - delivered);
                      return [
                        `${item.id} · ${productName(item.productId)}`,
                        <span key="ordered" className="tabular">
                          {formatViNumber(item.qtyKg)}
                        </span>,
                        <span key="delivered" className="tabular">
                          {formatViNumber(delivered)}
                        </span>,
                        <span key="remaining" className="tabular">
                          {formatViNumber(remaining)}
                        </span>,
                        <Badge key="state" tone={remaining === 0 ? "success" : delivered > 0 ? "info" : "neutral"}>
                          {remaining === 0 ? "Đã giao đủ" : delivered > 0 ? "Giao một phần" : "Chưa giao"}
                        </Badge>,
                      ];
                    })}
                    align={["left", "right", "right", "right", "left"]}
                    empty="Chưa có dòng hàng."
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Lịch sử giao hàng" action={<span className="chip">{poDeliveries.length} phiếu</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã phiếu", "Ngày giao", "Dòng hàng", "Lô TP", "SL (kg)", "Người nhận", "Xe", "Ghi chú"]}
                    rows={poDeliveries.map((d) => [
                      <span key="id" className="tabular">
                        {d.id}
                      </span>,
                      <span key="date" className="tabular">
                        {fmtDate(d.date)}
                      </span>,
                      `${d.productId} · ${productName(d.productId)}`,
                      <span key="lot" className="tabular">
                        {d.lot}
                      </span>,
                      <span key="qty" className="tabular">
                        {formatViNumber(d.qtyKg)}
                      </span>,
                      d.receiver,
                      d.vehicle,
                      d.note ?? "—",
                    ])}
                    align={["left", "left", "left", "left", "right", "left", "left", "left"]}
                    empty="PO chưa có phiếu giao hàng."
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Công nợ theo PO" action={<span className="chip">{poDebts.length} dòng</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã CN", "PO", "Số tiền", "Trạng thái", "Phản hồi KH"]}
                    rows={poDebts.map((d) => [
                      <span key="id" className="tabular">
                        {d.id}
                      </span>,
                      <span key="po" className="tabular">
                        {d.po}
                      </span>,
                      d.amount,
                      <Badge key="tone" tone={d.tone}>
                        {d.status}
                      </Badge>,
                      d.feedback,
                    ])}
                    align={["left", "left", "right", "left", "left"]}
                    empty="Chưa phát sinh công nợ / hóa đơn cho PO này."
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader title={`Công nợ khách ${customerName(order.customerId)}`} action={<span className="chip">{customerDebts.length} dòng</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã CN", "PO", "Số tiền", "Trạng thái", "Phản hồi KH"]}
                    rows={customerDebts.slice(0, 10).map((d) => [
                      <span key="id" className="tabular">
                        {d.id}
                      </span>,
                      <span key="po" className="tabular">
                        {d.po}
                      </span>,
                      d.amount,
                      <Badge key="tone" tone={d.tone}>
                        {d.status}
                      </Badge>,
                      d.feedback,
                    ])}
                    align={["left", "left", "right", "left", "left"]}
                    empty="Khách chưa có dòng công nợ trong seed."
                  />
                </div>
              </div>
              <p className="note">
                Ghi nhận giao hàng cần chọn lô TP, ngày giao, số lượng và tự trừ tồn kho — demo chỉ minh họa thao tác.
              </p>
            </div>
          </Tabs.Content>
        </Tabs.Root>
      </div>
    </>
  );
}
