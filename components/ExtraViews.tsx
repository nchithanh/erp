"use client";

import { useState } from "react";
import { ActionButton } from "./ActionDialog";
import { Badge } from "./Badge";
import { DataTable } from "./DataTable";
import { KpiStrip, PageHeader, SectionHeader } from "./ui";
import { go } from "@/lib/hash";
import { STAGE_LABEL, debts, defects, documents, formatVnd, lots, orderValue, orders, qcRecords, workOrders } from "@/lib/seed";
import type { StageId } from "@/lib/types";

const STAGES: StageId[] = ["thoi", "chia-cuon", "in", "cat"];

function pct(part: number, whole: number) {
  if (!whole) return "0%";
  return `${Math.round((part / whole) * 100)}%`;
}

export function DocsLibraryPage() {
  const groups = [...new Set(documents.map((d) => d.group))];
  const shared = documents.filter((d) => d.permission.includes("Chia sẻ khách")).length;
  const [preset, setPreset] = useState<{ key: string; value: string } | null>(null);
  const owners = [...new Set(documents.map((d) => d.owner))];
  const designerCount = documents.filter((d) => d.owner === "Thiết kế").length;

  return (
    <>
      <PageHeader
        title="Thư viện tài liệu dùng chung"
        desc="Hình ảnh mẫu, thiết kế bao bì, video, tài liệu giới thiệu, biểu mẫu kỹ thuật và chứng chỉ / hồ sơ chất lượng ISO."
        actions={
          <ActionButton
            label="Tải tài liệu lên"
            title="Tải tài liệu lên thư viện"
            fields={[
              { name: "name", label: "Tên tài liệu", section: "Tài liệu & phân loại" },
              {
                name: "group",
                label: "Nhóm",
                type: "select",
                section: "Tài liệu & phân loại",
                options: [
                  "Hình ảnh mẫu",
                  "Thiết kế bao bì",
                  "Video",
                  "Tài liệu giới thiệu",
                  "Biểu mẫu kỹ thuật",
                  "Chứng chỉ / Hồ sơ chất lượng",
                ],
              },
              {
                name: "permission",
                label: "Quyền xem",
                type: "select",
                section: "Quyền xem & ghi chú",
                options: ["Nội bộ", "Chia sẻ khách", "Quản trị + Thiết kế"],
                hint: "Tài liệu chia sẻ khách chỉ dùng bản đã được duyệt.",
              },
              { name: "note", label: "Ghi chú", type: "textarea", section: "Quyền xem & ghi chú" },
            ]}
            confirmLabel="Lưu tài liệu (demo)"
            nextStep="Tài liệu lưu một nguồn, một bản trong thư viện dùng chung thay vì gửi file rời."
          />
        }
      />
      <KpiStrip
        items={[
          {
            label: "Tổng tài liệu",
            value: documents.length,
            hint: "Bấm để xem tất cả",
            onClick: () => setPreset({ key: "group", value: "" }),
          },
          {
            label: "Nhóm tài liệu",
            value: groups.length,
            hint: "Bấm để xem tất cả nhóm",
            onClick: () => setPreset({ key: "group", value: "" }),
          },
          {
            label: "Chia sẻ khách",
            value: shared,
            tone: "info",
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "permission", value: "Chia sẻ khách" }),
          },
          {
            label: "Thiết kế phụ trách",
            value: designerCount,
            hint: "Bấm để lọc bảng",
            onClick: () => setPreset({ key: "owner", value: "Thiết kế" }),
          },
        ]}
      />
      <DataTable
        rows={documents as unknown as Record<string, unknown>[]}
        searchKeys={["id", "name", "group", "owner", "permission", "status"]}
        presetFilter={preset}
        filters={[
          { key: "group", label: "Nhóm", options: groups },
          { key: "permission", label: "Quyền xem", options: [...new Set(documents.map((d) => d.permission))] },
          { key: "owner", label: "Bộ phận", options: owners },
        ]}
        columns={[
          { key: "id", label: "Mã" },
          { key: "name", label: "Tài liệu" },
          { key: "group", label: "Nhóm" },
          { key: "owner", label: "Bộ phận" },
          { key: "permission", label: "Quyền xem" },
          { key: "updated", label: "Cập nhật" },
          { key: "status", label: "TT", render: (r) => <Badge tone={r.statusTone as never}>{String(r.status)}</Badge> },
        ]}
        storageKey="documents"
        exportName="tai-lieu"
      />
      <div className="panel">
        <p className="note">Tài liệu dùng chung lưu một nguồn, một bản — không gửi file rời. Bộ phận được cập nhật do quản trị cấu hình.</p>
      </div>
    </>
  );
}

export function BaoCaoPage() {
  const planKg = workOrders.reduce((s, w) => s + w.planKg, 0);
  const actualKg = workOrders.reduce((s, w) => s + w.actualKg, 0);
  const running = workOrders.filter((w) => w.status === "Đang thực hiện").length;

  const stockRows = (["nvl", "btp", "tp"] as const).map((kind) => {
    const rows = lots.filter((l) => l.warehouse === kind);
    return {
      kind,
      label: kind === "nvl" ? "Kho nguyên liệu" : kind === "btp" ? "Kho bán thành phẩm" : "Kho thành phẩm",
      lots: rows.length,
      kg: rows.reduce((s, l) => s + l.qty, 0),
      warn: rows.filter((l) => l.statusTone === "warning").length,
    };
  });
  const tpStock = stockRows[2];

  const qcPass = qcRecords.filter((q) => q.resultTone === "success").length;
  const qcFail = qcRecords.filter((q) => q.resultTone === "danger").length;
  const qcWait = qcRecords.filter((q) => q.resultTone === "warning").length;
  const openDefects = defects.filter((d) => d.tone === "danger").length;
  const debtOrders = debts.length;
  const debtTotal = debts.reduce((sum, d) => sum + orderValue(d.po), 0);

  const stageRows = STAGES.map((stage) => {
    const rows = workOrders.filter((w) => w.stage === stage);
    const plan = rows.reduce((s, w) => s + w.planKg, 0);
    const actual = rows.reduce((s, w) => s + w.actualKg, 0);
    return { stage, count: rows.length, run: rows.filter((w) => w.status === "Đang thực hiện").length, plan, actual };
  });

  const statusCounts = ["Chờ duyệt mẫu", "Đang sản xuất", "Trễ hạn", "Đã giao"].map((status) => ({
    status,
    count: orders.filter((o) => o.status === status).length,
  }));

  return (
    <>
      <PageHeader
        title="Báo cáo quản trị"
        desc="Tổng hợp cho ban giám đốc: đơn hàng, tiến độ công đoạn, sản lượng kế hoạch / thực tế, tồn kho NVL–BTP–TP, chất lượng, giao hàng, công nợ."
        actions={
          <ActionButton
            label="Xuất báo cáo"
            title="Xuất báo cáo quản trị"
            fields={[
              { name: "period", label: "Kỳ báo cáo", type: "select", section: "Kỳ & phạm vi", options: ["Tuần này", "Tháng này", "Quý này"] },
              { name: "scope", label: "Phạm vi", type: "select", section: "Kỳ & phạm vi", options: ["Toàn nhà máy", "Theo bộ phận", "Theo khách hàng"] },
              { name: "note", label: "Ghi chú", type: "textarea", section: "Ghi chú" },
            ]}
            confirmLabel="Tạo báo cáo (demo)"
            nextStep="Báo cáo tổng hợp từ dữ liệu vận hành cùng kỳ; dùng cho họp điều hành."
          />
        }
      />
      <KpiStrip
        items={[
          {
            label: "Tổng đơn hàng",
            value: orders.length,
            hint: `${statusCounts[1].count} đang sản xuất · mở đơn`,
            onClick: () => go("#/don-hang"),
          },
          {
            label: "Lệnh đang chạy",
            value: running,
            hint: `${workOrders.length} lệnh · mở lệnh SX`,
            onClick: () => go("#/lenh-san-xuat"),
          },
          {
            label: "Sản lượng thực tế",
            value: `${actualKg.toLocaleString("vi-VN")} kg`,
            hint: `KH ${planKg.toLocaleString("vi-VN")} kg · mở tiến độ`,
            tone: "success",
            onClick: () => go("#/tien-do"),
          },
          {
            label: "Tồn kho TP",
            value: `${tpStock.kg.toLocaleString("vi-VN")} kg`,
            hint: `${tpStock.lots} lô · mở kho TP`,
            onClick: () => go("#/kho/tp"),
          },
        ]}
      />
      <div className="grid-2">
        <section className="panel vantus-card">
          <SectionHeader title="Sản lượng theo công đoạn" action={<span className="chip">KH vs thực tế</span>} />
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Công đoạn</th>
                  <th className="num">Lệnh</th>
                  <th className="num">KH kg</th>
                  <th className="num">TT kg</th>
                  <th className="num">Thực tế / KH</th>
                </tr>
              </thead>
              <tbody>
                {stageRows.map((s) => (
                  <tr key={s.stage}>
                    <td>{STAGE_LABEL[s.stage]}</td>
                    <td className="num tabular">
                      {s.count} ({s.run} chạy)
                    </td>
                    <td className="num tabular">{s.plan.toLocaleString("vi-VN")}</td>
                    <td className="num tabular">{s.actual.toLocaleString("vi-VN")}</td>
                    <td className="num tabular">{pct(s.actual, s.plan)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">Tổng hợp từ dữ liệu vận hành theo công đoạn.</p>
        </section>

        <section className="panel vantus-card">
          <SectionHeader title="Tồn kho theo kho" action={<span className="chip">NVL · BTP · TP</span>} />
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Kho</th>
                  <th className="num">Lô</th>
                  <th className="num">Tồn kg</th>
                  <th>Cảnh báo</th>
                </tr>
              </thead>
              <tbody>
                {stockRows.map((r) => (
                  <tr key={r.kind}>
                    <td>{r.label}</td>
                    <td className="num tabular">{r.lots}</td>
                    <td className="num tabular">{r.kg.toLocaleString("vi-VN")}</td>
                    <td>
                      {r.warn > 0 ? <Badge tone="warning">{r.warn} lô sắp hết</Badge> : <Badge tone="neutral">Ổn định</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">Xuất SX = Đạt + Phế phẩm + Trả về + Hao hụt. Hàng khách trả về và phế phẩm tách riêng khỏi tồn dùng SX.</p>
        </section>
      </div>

      <div className="grid-2">
        <section className="panel vantus-card">
          <SectionHeader title="Chất lượng & xử lý" action={<span className="chip">QC</span>} />
          <dl className="attr-grid">
            <div>
              <dt>QC đạt</dt>
              <dd className="tabular">{qcPass}</dd>
            </div>
            <div>
              <dt>QC không đạt</dt>
              <dd className="tabular">{qcFail}</dd>
            </div>
            <div>
              <dt>Chờ kiểm</dt>
              <dd className="tabular">{qcWait}</dd>
            </div>
            <div>
              <dt>Lỗi chờ xử lý</dt>
              <dd className="tabular">{openDefects}</dd>
            </div>
          </dl>
          <p className="note">Tỷ lệ đạt và phế phẩm tổng hợp từ phiếu QC và lỗi ghi nhận.</p>
        </section>

        <section className="panel vantus-card">
          <SectionHeader title="Giao hàng & công nợ" action={<span className="chip">Kinh doanh</span>} />
          <dl className="attr-grid">
            {statusCounts.map((s) => (
              <div key={s.status}>
                <dt>{s.status}</dt>
                <dd className="tabular">{s.count}</dd>
              </div>
            ))}
            <div>
              <dt>Số dòng công nợ</dt>
              <dd className="tabular">{debtOrders}</dd>
            </div>
            <div>
              <dt>Tổng giá trị công nợ</dt>
              <dd className="tabular">{formatVnd(debtTotal)}</dd>
            </div>
          </dl>
          <p className="note">Kế toán quản trị nội bộ; hạch toán tài chính ngoài phạm vi.</p>
        </section>
      </div>
    </>
  );
}
