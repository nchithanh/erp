"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { useState, type ReactNode } from "react";
import { ActionButton, formatViNumber, parseViNumber } from "./ActionDialog";
import { Badge } from "./Badge";
import { HandoffCard } from "./Handoff";
import { EmptyState, KpiStrip, MiniTable, SectionHeader } from "./ui";
import { go } from "@/lib/hash";
import {
  WAREHOUSE_LABEL,
  lotsForMaterials,
  lotsForProduct,
  materialStock,
  pct,
  relatedMaterials,
  relatedSuppliers,
} from "@/lib/relations";
import {
  DEMO_TODAY,
  STAGE_LABEL,
  customerName,
  debts,
  defects,
  designs,
  dataEntries,
  lots,
  machineName,
  materialSpec,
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
  const product = products.find((p) => p.id === order.productId);
  const design = designs.find((d) => d.po === order.id);
  const entry = dataEntries.find((e) => e.po === order.id);
  const mats = relatedMaterials(product);
  const matIds = mats.map((m) => m.id);
  const sups = relatedSuppliers(product);
  const supplierRows = sups.length > 0 ? sups : suppliers;
  const poPurchases = purchases.filter((p) => p.po === order.id || matIds.includes(p.sku));
  const productLots = lotsForProduct(order.productId);
  const nvlLots = lotsForMaterials(matIds);
  const lotSkus = new Set([order.productId, ...matIds]);
  const moves = warehouseMoves.filter((m) => lotSkus.has(m.sku));
  const qc = qcRecords.filter((q) => q.po === order.id);
  const poDefects = defects.filter((d) => d.po === order.id);
  const poDebts = debts.filter((d) => d.po === order.id);
  const customerDebts = debts.filter((d) => d.customerId === order.customerId);
  const tpLots = productLots.filter((l) => l.warehouse === "tp");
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
              {customerName(order.customerId)} · {productName(order.productId)}
            </p>
          </div>
          <div className="record-actions">
            <ActionButton
              label="Ghi nhận giao hàng"
              variant="default"
              title={`Ghi nhận giao hàng · ${order.id}`}
              fields={[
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
                  placeholder: tpLots.length > 0 ? "Chọn lô thành phẩm đã QC đạt…" : "Chưa có lô thành phẩm cho mặt hàng này",
                  options: tpLots.map((l) => ({
                    value: l.id,
                    label: `${l.id} · ${formatViNumber(l.qty)} ${l.unit} · ${l.status}`,
                  })),
                  hint: "Chỉ lô thành phẩm Đã QC đạt mới đủ điều kiện ghi nhận giao hàng.",
                },
                {
                  name: "qty",
                  label: "Số lượng giao",
                  unit: "kg",
                  section: "Thông tin giao hàng",
                  defaultValue: String(order.qtyKg),
                  hint: `Sản lượng PO: ${formatViNumber(order.qtyKg)} kg. Có thể giao một phần không vượt sản lượng PO.`,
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
                const lot = tpLots.find((l) => l.id === v.lot);
                const qty = parseViNumber(v.qty);
                if (order.status === "Đã giao") {
                  errs.lot = "Đơn đã ở trạng thái Đã giao — không ghi nhận thêm phiếu giao hàng.";
                  return errs;
                }
                if (!v.date) errs.date = "Chọn ngày giao thực tế.";
                if (!v.lot) {
                  errs.lot =
                    tpLots.length === 0
                      ? "Chưa có lô thành phẩm nào cho mặt hàng này — cần QC đạt và nhập kho TP trước."
                      : "Chọn lô thành phẩm đã QC đạt để giao.";
                } else if (!lot) {
                  errs.lot = "Lô thành phẩm không hợp lệ với mặt hàng của PO.";
                } else if (lot.status !== "Đã QC đạt") {
                  errs.lot = `Lô ${lot.id} đang "${lot.status}" — chưa đạt QC nên không thể ghi nhận giao hàng.`;
                }
                if (!v.qty.trim()) errs.qty = "Nhập số lượng giao (kg).";
                else if (qty === null || qty <= 0) errs.qty = "Số lượng giao phải là số lớn hơn 0 kg.";
                else if (qty > order.qtyKg) errs.qty = `Không vượt sản lượng PO (${formatViNumber(order.qtyKg)} kg).`;
                else if (lot && qty > lot.qty) errs.qty = `Vượt tồn lô ${lot.id} (${formatViNumber(lot.qty)} ${lot.unit}).`;
                if (!v.receiver.trim()) errs.receiver = "Ghi người nhận / xe để đối chiếu công nợ và chứng từ.";
                return errs;
              }}
              summary={(v) => {
                const lot = tpLots.find((l) => l.id === v.lot);
                const qty = parseViNumber(v.qty);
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
                    <div className="summary-row">
                      <span>Lô TP & điều kiện QC</span>
                      {lot ? (
                        <span className={lot.status === "Đã QC đạt" ? undefined : "summary-error"}>
                          {lot.id} · {lot.status}
                          {lot.status !== "Đã QC đạt" ? " — chưa đủ điều kiện giao" : ""}
                        </span>
                      ) : (
                        <span className={tpLots.every((l) => l.status !== "Đã QC đạt") ? "summary-error" : undefined}>
                          {tpLots.length === 0
                            ? "Chưa có lô TP nào của mặt hàng"
                            : tpLots.every((l) => l.status !== "Đã QC đạt")
                              ? `Chưa có lô TP đạt QC (hiện có: ${tpLots.map((l) => `${l.id} — ${l.status}`).join("; ")})`
                              : "Chưa chọn lô thành phẩm"}
                        </span>
                      )}
                    </div>
                    {qty !== null && qty > 0 && !lot ? (
                      <div className="summary-row">
                        <span>Số lượng giao</span>
                        <span>
                          {formatViNumber(qty)} / {formatViNumber(order.qtyKg)} kg PO (
                          {order.qtyKg > 0 ? Math.round((qty / order.qtyKg) * 100) : 0}%)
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
              <button type="button" className="btn-ghost" onClick={() => go(`#/mat-hang/${order.productId}`)}>
                {order.productId}
              </button>
            </dd>
          </div>
          <div>
            <dt>Sản lượng</dt>
            <dd className="tabular">{order.qtyKg} kg</dd>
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
        </dl>
      </div>
      <HandoffCard po={order.id} />
      <KpiStrip
        items={[
          { label: "Sản lượng", value: `${order.qtyKg} kg`, hint: "Theo PO · bấm xem tổng quan", onClick: () => setTab("overview") },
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
                    <dd>{product ? `${product.id} · ${product.name}` : order.productId}</dd>
                  </div>
                  <div>
                    <dt>Nhóm / chất liệu</dt>
                    <dd>{product ? `${product.group} · ${product.material}` : "—"}</dd>
                  </div>
                  <div>
                    <dt>Sản lượng</dt>
                    <dd className="tabular">{order.qtyKg} kg</dd>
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
                  Dữ liệu đã qua công đoạn không mở sửa tự do trên demo — chỉ xem và truy vết.
                </p>
              </div>
            </div>
          </Tabs.Content>

          <Tabs.Content value="lsx" className="tab-panel detail-body">
            <div className="detail-sub">
              <SectionHeader title="Lệnh sản xuất theo PO" action={<span className="chip">{lsx.length} lệnh</span>} />
              <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                <MiniTable
                  cols={["LSX", "Công đoạn", "Máy", "Ca", "KH kg", "TT kg", "Trạng thái"]}
                  rows={lsx.map((w) => [
                    <button key="id" type="button" className="btn-ghost" onClick={() => go(`#/lenh-san-xuat/${w.id}`)}>
                      {w.id}
                    </button>,
                    STAGE_LABEL[w.stage],
                    machineName(w.machine),
                    w.shift,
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
                  align={["left", "left", "left", "left", "right", "right", "left"]}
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
                  action={
                    design ? (
                      <button type="button" className="btn" onClick={() => go(`#/thiet-ke/${design.id}`)}>
                        Mở thiết kế
                      </button>
                    ) : null
                  }
                />
                {design ? (
                  <dl className="attr-grid">
                    <div>
                      <dt>Mã thiết kế</dt>
                      <dd className="tabular">{design.id}</dd>
                    </div>
                    <div>
                      <dt>Phiên bản</dt>
                      <dd>{design.version}</dd>
                    </div>
                    <div>
                      <dt>Mặt hàng</dt>
                      <dd>{productName(design.productId)}</dd>
                    </div>
                    <div>
                      <dt>Trạng thái</dt>
                      <dd>
                        <Badge tone={design.tone}>{design.status}</Badge>
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <div className="detail-empty">PO chưa có hồ sơ thiết kế.</div>
                )}
              </div>
              <div className="detail-sub">
                <SectionHeader title="Phiếu nhập liệu" />
                {entry ? (
                  <dl className="attr-grid">
                    <div>
                      <dt>Mã phiếu</dt>
                      <dd className="tabular">{entry.id}</dd>
                    </div>
                    <div>
                      <dt>Mặt hàng</dt>
                      <dd>{productName(entry.productId)}</dd>
                    </div>
                    <div>
                      <dt>Trạng thái</dt>
                      <dd>
                        <Badge tone={entry.tone}>{entry.status}</Badge>
                      </dd>
                    </div>
                    <div>
                      <dt>Thiết kế &amp; duyệt</dt>
                      <dd>Xem tab thiết kế / checklist duyệt mẫu</dd>
                    </div>
                  </dl>
                ) : (
                  <div className="detail-empty">PO chưa có phiếu nhập liệu.</div>
                )}
              </div>
            </div>
            <p className="note">Quy tắc: nhập liệu &amp; thiết kế phải xong trước khi lên lệnh sản xuất (theo luồng xuyên suốt).</p>
          </Tabs.Content>

          <Tabs.Content value="purchase" className="tab-panel detail-body">
            <div className="detail-stack">
              <div className="detail-sub">
                <SectionHeader title="Nguyên vật liệu sử dụng" action={<span className="chip">{product?.material ?? "—"}</span>} />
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
