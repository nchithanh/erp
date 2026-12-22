"use client";

import * as Accordion from "@radix-ui/react-accordion";
import * as Tabs from "@radix-ui/react-tabs";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { ActionButton } from "./ActionDialog";
import { Badge } from "./Badge";
import { EmptyState, KpiStrip, MiniTable, SectionHeader, fmtDate } from "./ui";
import { go } from "@/lib/hash";
import {
  WAREHOUSE_LABEL,
  lotsForMaterials,
  lotsForProduct,
  materialStock,
  relatedMaterials,
  relatedSuppliers,
} from "@/lib/relations";
import {
  STAGE_LABEL,
  auditLogs,
  customerName,
  defects,
  documents,
  machineName,
  machineParamPlaceholders,
  materialSpec,
  orderItemsList,
  orders,
  products,
  qcRecords,
  suppliers,
  workOrders,
} from "@/lib/seed";

const TABS = [
  "Tổng quan",
  "Quy cách",
  "Sản xuất",
  "Đơn hàng",
  "NVL & NCC",
  "Kho & lô",
  "QC",
  "Thông số máy",
  "Tài liệu",
  "Lịch sử",
] as const;

function Section({
  value,
  label,
  children,
}: {
  value: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Accordion.Item value={value} className="attr-group">
      <Accordion.Header className="attr-head">
        <Accordion.Trigger className="attr-trigger">
          {label}
          <ChevronDown size={16} className="attr-chev" aria-hidden />
        </Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Content className="attr-content">{children}</Accordion.Content>
    </Accordion.Item>
  );
}

export function ProductDetail({ id }: { id: string }) {
  const p = products.find((x) => x.id === id);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Tổng quan");
  if (!p) {
    return (
      <div className="panel">
        <EmptyState>Không thấy mặt hàng {id}.</EmptyState>
      </div>
    );
  }

  const related = orders.filter((o) => orderItemsList(o).some((it) => it.productId === p.id));
  const poIds = new Set(related.map((o) => o.id));
  const lineQtyFor = (o: (typeof orders)[number]) =>
    orderItemsList(o)
      .filter((it) => it.productId === p.id)
      .reduce((sum, it) => sum + it.qtyKg, 0);
  const qty = related.reduce((sum, o) => sum + lineQtyFor(o), 0);
  const productLots = lotsForProduct(p.id);
  const stock = productLots.reduce((sum, l) => sum + l.qty, 0);
  const maxStock = Math.max(qty, stock, 1);
  const lsx = workOrders.filter((w) => w.productId === p.id || (!w.itemId && poIds.has(w.po)));
  const mats = relatedMaterials(p);
  const matIds = mats.map((m) => m.id);
  const sups = relatedSuppliers(p);
  const supplierRows = sups.length > 0 ? sups : suppliers;
  const nvlLots = lotsForMaterials(matIds);
  const lotIds = new Set(productLots.map((l) => l.id));
  const qc = qcRecords.filter((q) => {
    if (lotIds.has(q.lot)) return true;
    if (!poIds.has(q.po)) return false;
    if (q.itemId) {
      const o = orders.find((x) => x.id === q.po);
      const item = o ? orderItemsList(o).find((it) => it.id === q.itemId) : undefined;
      if (item) return item.productId === p.id;
    }
    return true;
  });
  const poDefects = defects.filter((d) => poIds.has(d.po));
  const productDocs = documents.filter(
    (d) => d.group.includes("Biểu mẫu") || d.group.includes("Thiết kế") || d.name.toLowerCase().includes(p.material.toLowerCase()),
  );
  const poHistory = auditLogs.filter((a) => a.target === p.id || poIds.has(a.target));
  const productHistory = poHistory.length > 0 ? poHistory : auditLogs.slice(0, 6);

  return (
    <>
      <div className="panel vantus-card record-card">
        <div className="record-top">
          <div className="record-main">
            <span className="record-eyebrow">Hồ sơ mặt hàng · {p.material}</span>
            <div className="record-title">
              {p.name}
              <Badge tone="success">{p.status}</Badge>
            </div>
            <p className="record-sub tabular">{p.id}</p>
          </div>
          <div className="record-actions">
            <button type="button" className="btn" onClick={() => go("#/mat-hang")}>
              Danh sách
            </button>
            <ActionButton
              label="Cập nhật mặt hàng"
              title={`Cập nhật mặt hàng · ${p.id}`}
              fields={[
                { name: "name", label: "Tên mặt hàng", defaultValue: p.name, section: "Thông tin chung" },
                { name: "size", label: "Quy cách", defaultValue: p.size, section: "Quy cách & đóng gói" },
                { name: "color", label: "Màu", defaultValue: p.color, section: "Quy cách & đóng gói" },
                { name: "pack", label: "Đóng gói", type: "select", section: "Quy cách & đóng gói", options: ["Kg", "Cuộn"], defaultValue: p.pack },
                { name: "thickness", label: "Độ dày", section: "Quy cách & đóng gói", defaultValue: p.thickness, placeholder: "VD: 60 µm" },
                { name: "status", label: "Trạng thái", type: "select", section: "Thông tin chung", options: ["Đang dùng", "Ngừng dùng"], defaultValue: p.status },
              ]}
              nextStep="Thay đổi quy cách/trạng thái áp dụng cho đơn và lệnh mới; chứng từ đã phát hành giữ nguyên."
            />
          </div>
        </div>
        <dl className="record-meta">
          <div>
            <dt>Mã hàng</dt>
            <dd className="tabular">{p.id}</dd>
          </div>
          <div>
            <dt>Chất liệu</dt>
            <dd>{p.material}</dd>
          </div>
          <div>
            <dt>Nhóm</dt>
            <dd>{p.group}</dd>
          </div>
          <div>
            <dt>Quy cách</dt>
            <dd>{p.size}</dd>
          </div>
          <div>
            <dt>Đóng gói</dt>
            <dd>{p.pack}</dd>
          </div>
          <div>
            <dt>In</dt>
            <dd>{p.print ? "Có" : "Không"}</dd>
          </div>
        </dl>
      </div>
      <KpiStrip
        items={[
          { label: "PO gắn mặt hàng", value: related.length, hint: "Bấm để mở tab Đơn hàng", pill: `${related.length} PO`, onClick: () => setTab("Đơn hàng") },
          { label: "Sản lượng PO", value: `${qty} kg`, hint: "Bấm để mở tab Đơn hàng", onClick: () => setTab("Đơn hàng") },
          { label: "Tồn theo lô", value: `${stock} kg`, hint: "Bấm để mở tab Kho & lô", onClick: () => setTab("Kho & lô") },
          { label: "Độ dày", value: p.thickness, hint: "Bấm để mở tab Quy cách", onClick: () => setTab("Quy cách") },
        ]}
      />
      <div className="panel vantus-card detail-tabs-card">
        <Tabs.Root value={tab} onValueChange={(v) => setTab(v as (typeof TABS)[number])}>
          <Tabs.List className="tabs" aria-label="Thông tin mặt hàng">
            {TABS.map((t) => (
              <Tabs.Trigger key={t} value={t} className="tab">
                {t}
              </Tabs.Trigger>
            ))}
          </Tabs.List>

          <Tabs.Content value="Tổng quan" className="tab-panel detail-body">
            <div className="detail-grid-2">
              <div className="detail-sub">
                <SectionContent>
                  <Accordion.Root type="multiple" defaultValue={["chung"]}>
                    <Section value="chung" label="Thuộc tính chung">
                      <dl className="attr-grid">
                        <div>
                          <dt>Mã hàng</dt>
                          <dd className="tabular">{p.id}</dd>
                        </div>
                        <div>
                          <dt>Tên</dt>
                          <dd>{p.name}</dd>
                        </div>
                        <div>
                          <dt>Nhóm</dt>
                          <dd>{p.group}</dd>
                        </div>
                        <div>
                          <dt>Trạng thái</dt>
                          <dd>
                            <Badge tone="success">{p.status}</Badge>
                          </dd>
                        </div>
                      </dl>
                    </Section>
                  </Accordion.Root>
                </SectionContent>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Tồn kho minh họa" action={<span className="chip">{productLots.length} lô</span>} />
                <div className="meter-list" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <div className="meter-row">
                    <header>
                      <span>Tồn theo lô</span>
                      <b className="tabular">{stock} kg</b>
                    </header>
                    <div className="meter-track" role="img" aria-label={`Tồn theo lô ${stock} kg`}>
                      <span style={{ width: `${Math.min(100, Math.round((stock / maxStock) * 100))}%` }} />
                    </div>
                  </div>
                  <div className="meter-row">
                    <header>
                      <span>Sản lượng PO</span>
                      <b className="tabular">{qty} kg</b>
                    </header>
                    <div className="meter-track" role="img" aria-label={`Sản lượng PO ${qty} kg`}>
                      <span style={{ width: `${Math.min(100, Math.round((qty / maxStock) * 100))}%` }} />
                    </div>
                  </div>
                </div>
                <p className="note" style={{ margin: "0 0.75rem 0.75rem" }}>
                  Quan hệ nhanh: {related.length} PO · {lsx.length} lệnh SX · {mats.length} NVL · {supplierRows.length} NCC · {qc.length} phiếu QC.
                </p>
              </div>
            </div>
          </Tabs.Content>

          <Tabs.Content value="Quy cách" className="tab-panel detail-body">
            <div className="detail-sub">
              <Accordion.Root type="multiple" defaultValue={["quy-cach"]}>
                <Section value="quy-cach" label="Kích thước · chất liệu · đóng gói">
                  <dl className="attr-grid">
                    <div>
                      <dt>Chất liệu</dt>
                      <dd>{p.material}</dd>
                    </div>
                    <div>
                      <dt>Kích thước</dt>
                      <dd>{p.size}</dd>
                    </div>
                    <div>
                      <dt>Độ dày</dt>
                      <dd>{p.thickness}</dd>
                    </div>
                    <div>
                      <dt>Màu</dt>
                      <dd>{p.color}</dd>
                    </div>
                    <div>
                      <dt>Quy cách đóng gói</dt>
                      <dd>{p.pack}</dd>
                    </div>
                  </dl>
                </Section>
              </Accordion.Root>
            </div>
          </Tabs.Content>

          <Tabs.Content value="Sản xuất" className="tab-panel detail-body">
            <div className="detail-sub">
              <Accordion.Root type="multiple" defaultValue={["cong-doan"]}>
                <Section value="cong-doan" label="Công đoạn áp dụng">
                  <dl className="attr-grid">
                    <div>
                      <dt>Thổi</dt>
                      <dd>Có</dd>
                    </div>
                    <div>
                      <dt>Chia cuộn / Xếp</dt>
                      <dd>Có</dd>
                    </div>
                    <div>
                      <dt>In</dt>
                      <dd>{p.print ? "Có" : "Không"}</dd>
                    </div>
                    <div>
                      <dt>Cắt</dt>
                      <dd>Có</dd>
                    </div>
                  </dl>
                </Section>
                <Section value="bom" label="BOM / định mức">
                  <dl className="attr-grid">
                    {mats.map((m) => {
                      const spec = materialSpec(m.id);
                      return (
                        <div key={m.id}>
                          <dt>
                            {m.id} · {m.name}
                          </dt>
                          <dd>
                            Định mức {spec.norm} · hao hụt {spec.waste} · {spec.price}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </Section>
              </Accordion.Root>
            </div>
            <div className="detail-sub">
              <SectionHeader title="Lệnh sản xuất của mặt hàng" action={<span className="chip">{lsx.length} lệnh</span>} />
              <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                <MiniTable
                  cols={["LSX", "PO", "Công đoạn", "Máy", "KH kg", "TT kg", "Trạng thái"]}
                  align={["left", "left", "left", "left", "right", "right", "left"]}
                  rows={lsx.map((w) => [
                    <button key="id" type="button" className="btn-ghost" onClick={() => go(`#/lenh-san-xuat/${w.id}`)}>
                      {w.id}
                    </button>,
                    <button key="po" type="button" className="btn-ghost" onClick={() => go(`#/don-hang/${w.po}`)}>
                      {w.po}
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
                  empty="Chưa có lệnh sản xuất cho mặt hàng này (minh họa)."
                />
              </div>
            </div>
          </Tabs.Content>

          <Tabs.Content value="Đơn hàng" className="tab-panel detail-body">
            <div className="detail-sub">
              <SectionHeader title="Đơn hàng có mặt hàng này" action={<span className="chip">{related.length} PO</span>} />
              <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                <MiniTable
                  cols={["PO", "Khách hàng", "SL dòng hàng kg", "Hạn giao", "Công đoạn", "Trạng thái"]}
                  align={["left", "left", "right", "left", "left", "left"]}
                  rows={related.map((o) => {
                    const lineQty = lineQtyFor(o);
                    const multi = orderItemsList(o).length > 1;
                    return [
                      <button key="id" type="button" className="btn-ghost" onClick={() => go(`#/don-hang/${o.id}`)}>
                        {o.id}
                      </button>,
                      <button key="kh" type="button" className="btn-ghost" onClick={() => go(`#/khach-hang/${o.customerId}`)}>
                        {customerName(o.customerId)}
                      </button>,
                      <span key="qty" className="tabular">
                        {lineQty}
                        {multi ? (
                          <small className="ceo-cell-sub" style={{ display: "block" }}>
                            Tổng PO {o.qtyKg} kg · {orderItemsList(o).length} dòng
                          </small>
                        ) : null}
                      </span>,
                      <span key="due" className="tabular">
                        {fmtDate(o.due)}
                      </span>,
                      o.stage,
                      <Badge key="status" tone={o.statusTone}>
                        {o.status}
                      </Badge>,
                    ];
                  })}
                  empty="Mặt hàng chưa có đơn hàng trong seed."
                />
              </div>
            </div>
          </Tabs.Content>

          <Tabs.Content value="NVL & NCC" className="tab-panel detail-body">
            <div className="detail-stack">
              <div className="detail-sub">
                <SectionHeader title="Nguyên vật liệu theo chất liệu" action={<span className="chip">{p.material}</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã NVL", "Tên", "Nhóm", "ĐVT", "Tồn kho NVL", "Định mức", "Hao hụt", "Giá"]}
                  align={["left", "left", "left", "left", "right", "right", "right", "right"]}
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
              <p className="note">Mapping NVL / NCC suy theo chất liệu và cờ in của mặt hàng. Định mức, hao hụt và giá theo quy chuẩn từng NVL.</p>
            </div>
          </Tabs.Content>

          <Tabs.Content value="Kho & lô" className="tab-panel detail-body">
            <div className="detail-stack">
              <div className="detail-sub">
                <SectionHeader title="Lô thành phẩm / bán thành phẩm" action={<span className="chip">{productLots.length} lô</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã lô", "Mã hàng", "Kho", "SL", "ĐVT", "Trạng thái"]}
                  align={["left", "left", "left", "right", "left", "left"]}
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
                    empty="Chưa có lô cho mặt hàng này (minh họa)."
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Lô nguyên liệu liên quan" action={<span className="chip">{nvlLots.length} lô</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã lô", "Mã NVL", "Kho", "SL", "ĐVT", "Trạng thái"]}
                  align={["left", "left", "left", "right", "left", "left"]}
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
              <p className="note">Cân bằng kho: tồn = tổng lô cùng mã. Hạn dùng 12 tháng; bảo quản nơi khô thoáng, tránh ánh nắng.</p>
            </div>
          </Tabs.Content>

          <Tabs.Content value="QC" className="tab-panel detail-body">
            <div className="detail-stack">
              <div className="detail-sub">
                <SectionHeader title="Phiếu kiểm QC liên quan" action={<span className="chip">{qc.length} phiếu</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Phiếu QC", "PO", "Lô", "Công đoạn", "Kết quả", "Người kiểm"]}
                    rows={qc.map((q) => [
                      <span key="id" className="tabular">
                        {q.id}
                      </span>,
                      <span key="po" className="tabular">
                        {q.po}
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
                    empty="Chưa có phiếu QC liên quan (minh họa)."
                  />
                </div>
              </div>
              <div className="detail-sub">
                <SectionHeader title="Lỗi ghi nhận theo PO" action={<span className="chip">{poDefects.length} lỗi</span>} />
                <div className="detail-body" style={{ padding: "0 0.75rem 0.75rem" }}>
                  <MiniTable
                    cols={["Mã lỗi", "PO", "Công đoạn", "Mô tả", "SL", "Trạng thái"]}
                  align={["left", "left", "left", "left", "right", "left"]}
                    rows={poDefects.map((d) => [
                      <span key="id" className="tabular">
                        {d.id}
                      </span>,
                      <span key="po" className="tabular">
                        {d.po}
                      </span>,
                      d.stage,
                      d.desc,
                      d.qty,
                      <Badge key="tone" tone={d.tone}>
                        {d.status}
                      </Badge>,
                    ])}
                    empty="Chưa ghi nhận lỗi cho các PO của mặt hàng."
                  />
                </div>
              </div>
              <p className="note">Checklist QC theo mặt hàng: ngoại quan, kích thước, độ dày, màu in, độ kín đường hàn.</p>
            </div>
          </Tabs.Content>

          <Tabs.Content value="Thông số máy" className="tab-panel detail-body">
            <div className="detail-sub">
              <Accordion.Root type="multiple" defaultValue={["may"]}>
                <Section value="may" label="Tách cấu hình chuẩn và giá trị thực tế lệnh SX">
                  <p className="note">Cùng mặt hàng trên hai máy có thể khác bộ thông số; giá trị theo cấu hình hiện hành.</p>
                  <dl className="attr-grid">
                    {machineParamPlaceholders.map((x) => (
                      <div key={x.key}>
                        <dt>
                          {x.key} · {x.source}
                        </dt>
                        <dd>{x.value}</dd>
                      </div>
                    ))}
                  </dl>
                </Section>
              </Accordion.Root>
            </div>
          </Tabs.Content>

          <Tabs.Content value="Tài liệu" className="tab-panel detail-body">
            <div className="detail-sub">
              <Accordion.Root type="multiple" defaultValue={["tl"]}>
                <Section value="tl" label="Hình ảnh, bản vẽ, hồ sơ">
                  <MiniTable
                    cols={["Mã", "Tài liệu", "Nhóm", "Cập nhật", "Trạng thái"]}
                    rows={productDocs.map((d) => [
                      <span key="id" className="tabular">
                        {d.id}
                      </span>,
                      d.name,
                      d.group,
                      <span key="updated" className="tabular">
                        {d.updated}
                      </span>,
                      <Badge key="tone" tone={d.statusTone}>
                        {d.status}
                      </Badge>,
                    ])}
                    empty="Chưa gắn tài liệu cho mặt hàng này."
                  />
                </Section>
              </Accordion.Root>
            </div>
          </Tabs.Content>

          <Tabs.Content value="Lịch sử" className="tab-panel detail-body">
            <div className="detail-sub">
              <Accordion.Root type="multiple" defaultValue={["ls"]}>
                <Section value="ls" label="Thay đổi">
                  <MiniTable
                    cols={["Thời điểm", "Người", "Thao tác", "Đối tượng"]}
                    rows={productHistory.map((a) => [
                      <span key="t" className="tabular">
                        {a.time}
                      </span>,
                      a.user,
                      a.action,
                      <span key="target" className="tabular">
                        {a.target}
                      </span>,
                    ])}
                    empty="Chưa có nhật ký thay đổi."
                  />
                </Section>
              </Accordion.Root>
            </div>
          </Tabs.Content>
        </Tabs.Root>
      </div>
    </>
  );
}

function SectionContent({ children }: { children: React.ReactNode }) {
  return <div className="detail-body" style={{ padding: 0 }}>{children}</div>;
}
