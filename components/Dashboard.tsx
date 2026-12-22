"use client";

import {
  AlertTriangle,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Factory,
  Gauge,
  Package,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Wrench,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "./Badge";
import { PlanActualBars } from "./charts";
import { SearchSelect } from "./SearchSelect";
import { go } from "@/lib/hash";
import {
  MACHINE_OEE,
  PRODUCTION_PLAN_ACTUAL,
  PRODUCTION_YEARS,
  STAGE_LABEL,
  customerName,
  designs,
  defects,
  lots,
  machines,
  materials,
  orderProductsLabel,
  orders,
  qcRecords,
  workOrders,
} from "@/lib/seed";
import type { Order, StageId, Tone } from "@/lib/types";

const STAGES: StageId[] = ["thoi", "chia-cuon", "in", "cat"];
const DATA_AS_OF = "21/12/2026";
const TONE_BAR: Record<string, string> = {
  info: "#1f5a8f",
  warning: "#b45309",
  success: "#15803d",
  danger: "#c62828",
  neutral: "#9aa1a9",
};

function pct(part: number, whole: number) {
  if (!whole) return 0;
  return Math.round((part / whole) * 100);
}

function num(value: number) {
  return value.toLocaleString("vi-VN");
}

function shortDue(value: string) {
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year.slice(2)}`;
}

function isOverdueOrder(o: Order) {
  return o.status !== "Đã giao" && (o.status === "Trễ hạn" || o.dueTone === "danger");
}

function dueLabel(o: Order) {
  if (o.status === "Đã giao") return "Đã giao";
  if (isOverdueOrder(o)) return "Quá hạn";
  if (o.dueTone === "warning") return "Sắp đến hạn";
  return "Còn hạn";
}

function dueTone(o: Order): Tone {
  if (o.status === "Đã giao") return "success";
  if (isOverdueOrder(o)) return "danger";
  if (o.dueTone === "warning") return "warning";
  return "neutral";
}

const ALERT_RANK: Record<string, number> = {
  late: 0,
  upcoming: 1,
  sample: 2,
  lowstock: 3,
  qc: 4,
};

export function Dashboard() {
  const [stageFilter, setStageFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [chartYear, setChartYear] = useState(PRODUCTION_YEARS[0]);
  const [compact, setCompact] = useState(false);
  const [openBlocks, setOpenBlocks] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 700px)");
    const sync = () => setCompact(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  function mobileToggle(id: string, label: string) {
    const isOpen = Boolean(openBlocks[id]);
    return (
      <button
        type="button"
        className="dash-mobile-toggle"
        aria-expanded={isOpen}
        aria-controls={`dash-block-${id}`}
        onClick={() => setOpenBlocks((prev) => ({ ...prev, [id]: !prev[id] }))}
      >
        {isOpen ? "Thu gọn" : `Xem chi tiết ${label}`}
        <ChevronRight size={14} aria-hidden />
      </button>
    );
  }

  const statusOptions = useMemo(
    () => ["all", ...Array.from(new Set(workOrders.map((w) => w.status)))],
    [],
  );

  const filteredWo = useMemo(
    () =>
      workOrders.filter(
        (w) => (stageFilter === "all" || w.stage === stageFilter) && (statusFilter === "all" || w.status === statusFilter),
      ),
    [stageFilter, statusFilter],
  );

  const planTotal = filteredWo.reduce((sum, w) => sum + w.planKg, 0);
  const actualTotal = filteredWo.reduce((sum, w) => sum + w.actualKg, 0);
  const planRate = pct(actualTotal, planTotal);
  const running = filteredWo.filter((w) => w.status === "Đang thực hiện").length;
  const waiting = filteredWo.filter((w) => w.status === "Chờ").length;
  const qcWaiting = filteredWo.filter((w) => w.status === "Chờ QC").length;
  const completed = filteredWo.filter((w) => w.status === "Hoàn thành").length;

  const lateOrders = useMemo(() => orders.filter(isOverdueOrder), []);
  const upcomingOrders = useMemo(
    () => orders.filter((o) => o.status !== "Đã giao" && !isOverdueOrder(o) && o.dueTone === "warning"),
    [],
  );
  const sampleOrders = useMemo(() => orders.filter((o) => o.status === "Chờ duyệt mẫu"), []);
  const pendingDesigns = useMemo(() => designs.filter((d) => d.status === "Chờ khách hàng duyệt"), []);

  const inventory = useMemo(
    () =>
      materials.map((m) => {
        const rows = lots.filter((l) => l.sku === m.id && l.warehouse === "nvl");
        const stock = rows.reduce((sum, l) => sum + l.qty, 0);
        const low = stock < m.minStock || rows.some((l) => l.statusTone === "warning");
        return { ...m, stock, lotCount: rows.length, low };
      }),
    [],
  );
  const lowStock = inventory.filter((m) => m.low);
  const totalStock = inventory.reduce((sum, m) => sum + m.stock, 0);

  const whTotals = useMemo(() => {
    const sum = (wh: "nvl" | "btp" | "tp") =>
      lots.filter((l) => l.warehouse === wh).reduce((s, l) => s + l.qty, 0);
    return { nvl: sum("nvl"), btp: sum("btp"), tp: sum("tp") };
  }, []);

  const qcPass = qcRecords.filter((q) => q.resultTone === "success").length;
  const qcFail = qcRecords.filter((q) => q.resultTone === "danger").length;
  const qcPending = qcRecords.filter((q) => q.resultTone === "warning").length;
  const qcRate = pct(qcPass, qcPass + qcFail);
  const openDefects = defects.filter((d) => d.status === "Chờ xử lý").length;

  const woByPo = useMemo(() => {
    const map = new Map<string, typeof workOrders>();
    workOrders.forEach((w) => {
      const list = map.get(w.po) ?? [];
      list.push(w);
      map.set(w.po, list);
    });
    return map;
  }, []);

  const lateOrderIds = useMemo(() => new Set(lateOrders.map((o) => o.id)), [lateOrders]);

  const attentionAll = useMemo(() => {
    const rank = (o: Order) => {
      if (isOverdueOrder(o)) return 0;
      if (o.dueTone === "warning") return 1;
      if (o.status === "Chờ duyệt mẫu") return 2;
      return 3;
    };
    return orders
      .filter((o) => o.status !== "Đã giao")
      .map((o) => {
        const wos = woByPo.get(o.id) ?? [];
        const plan = wos.reduce((s, w) => s + w.planKg, 0) || o.qtyKg;
        const actual = wos.reduce((s, w) => s + w.actualKg, 0);
        return { order: o, plan, actual, progress: Math.min(100, pct(actual, plan)) };
      })
      .sort((a, b) => {
        const diff = rank(a.order) - rank(b.order);
        if (diff !== 0) return diff;
        const dueDiff = a.order.due.localeCompare(b.order.due);
        if (dueDiff !== 0) return dueDiff;
        return a.order.id.localeCompare(b.order.id);
      });
  }, [woByPo]);
  const attentionLimit = compact ? 5 : 8;
  const attentionRows = attentionAll.slice(0, attentionLimit);

  const bottleneckRows = useMemo(
    () =>
      STAGES.map((stage) => {
        const rows = filteredWo.filter((w) => w.stage === stage);
        const stageRunning = rows.filter((w) => w.status === "Đang thực hiện");
        return {
          stage,
          running: stageRunning.length,
          waiting: rows.filter((w) => w.status === "Chờ" || w.status === "Chờ QC").length,
          late: rows.filter((w) => lateOrderIds.has(w.po)).length,
          wipKg: stageRunning.reduce((s, w) => s + w.actualKg, 0),
          planKg: rows.reduce((s, w) => s + w.planKg, 0),
          actualKg: rows.reduce((s, w) => s + w.actualKg, 0),
        };
      }),
    [filteredWo, lateOrderIds],
  );

  const oeeRows = useMemo(
    () => machines.map((m) => ({ ...m, oee: MACHINE_OEE[m.id] ?? 0 })),
    [],
  );
  const overallOee = Math.round(oeeRows.reduce((sum, m) => sum + m.oee, 0) / Math.max(1, oeeRows.length));

  const chartData = (PRODUCTION_PLAN_ACTUAL[chartYear] ?? []).map((d) => ({
    name: d.month,
    plan: d.plan,
    actual: d.actual,
  }));

  const alerts = [
    {
      key: "late",
      title: "Đơn hàng quá hạn",
      count: lateOrders.length,
      tone: "danger" as Tone,
      severity: lateOrders.length > 0 ? "Khẩn" : "Ổn",
      desc:
        lateOrders.length > 0
          ? `${lateOrders[0].id} · ${customerName(lateOrders[0].customerId)} · hạn ${shortDue(lateOrders[0].due)}`
          : "Không có đơn quá hạn chưa giao",
      href: "#/giao-hang",
    },
    {
      key: "upcoming",
      title: "Sắp đến hạn giao",
      count: upcomingOrders.length,
      tone: "warning" as Tone,
      severity: upcomingOrders.length > 0 ? "Theo dõi" : "Ổn",
      desc:
        upcomingOrders.length > 0
          ? `${upcomingOrders[0].id} · hạn ${shortDue(upcomingOrders[0].due)} · cần chốt tiến độ`
          : "Không có đơn trong vùng sắp đến hạn",
      href: "#/giao-hang",
    },
    {
      key: "sample",
      title: "Mẫu / thiết kế chờ duyệt",
      count: sampleOrders.length,
      tone: "warning" as Tone,
      severity: sampleOrders.length > 0 ? "Chờ duyệt" : "Ổn",
      desc: `${sampleOrders.length} đơn chờ duyệt mẫu · ${pendingDesigns.length} hồ sơ thiết kế chờ khách duyệt`,
      href: "#/duyet-mau",
    },
    {
      key: "lowstock",
      title: "Nguyên vật liệu dưới ngưỡng",
      count: lowStock.length,
      tone: "warning" as Tone,
      severity: lowStock.length > 0 ? "Cần nhập" : "Đủ tồn",
      desc:
        lowStock.length > 0
          ? `${lowStock.slice(0, 3).map((m) => m.id).join(", ")}${lowStock.length > 3 ? "…" : ""} · tổng NVL ${num(totalStock)} kg`
          : "Tồn NVL trên ngưỡng tối thiểu",
      href: "#/kho/nvl",
    },
    {
      key: "qc",
      title: "QC không đạt & lỗi chờ xử lý",
      count: qcFail + openDefects,
      tone: qcFail + openDefects > 0 ? ("danger" as Tone) : ("success" as Tone),
      severity: qcFail + openDefects > 0 ? "Cần xử lý" : "Ổn",
      desc: `${qcFail} phiếu QC không đạt · ${openDefects} lỗi chờ xử lý · ${qcPending} phiếu chờ kiểm`,
      href: "#/qc/xu-ly",
    },
  ]
    .filter((a) => a.count > 0 || a.key === "late" || a.key === "lowstock" || a.key === "qc")
    .sort((a, b) => ALERT_RANK[a.key] - ALERT_RANK[b.key]);

  const activeAlerts = alerts.filter((a) => a.count > 0).length;

  return (
    <div className="dash ceo-dash">
      <div className="dash-head">
        <div>
          <h2>Tổng quan điều hành</h2>
          <p>
            Ưu tiên cảnh báo, đơn hàng cần xử lý, điểm nghẽn công đoạn, tồn kho & chất lượng · Dữ liệu minh họa chốt{" "}
            {DATA_AS_OF}
          </p>
        </div>
        <div className="dash-filters ceo-filters">
          <span className="ceo-filter-label">Lọc lệnh SX</span>
          <div className="dash-pill">
            <SlidersHorizontal size={15} aria-hidden />
            <SearchSelect
              className="sselect-toolbar"
              value={stageFilter}
              ariaLabel="Công đoạn"
              options={[
                { value: "all", label: "Tất cả công đoạn" },
                ...STAGES.map((s) => ({ value: s, label: STAGE_LABEL[s] })),
              ]}
              onChange={setStageFilter}
            />
          </div>
          <div className="dash-pill">
            <CalendarDays size={15} aria-hidden />
            <SearchSelect
              className="sselect-toolbar"
              value={statusFilter}
              ariaLabel="Trạng thái lệnh"
              options={statusOptions.map((s) => ({ value: s, label: s === "all" ? "Tất cả trạng thái" : s }))}
              onChange={setStatusFilter}
            />
          </div>
        </div>
      </div>

      <section className="dash-card ceo-alerts">
        <header className="dash-card-head">
          <div className="ceo-head-title">
            <h3>
              <AlertTriangle size={16} aria-hidden />
              Cảnh báo vận hành
            </h3>
            <p>Chỉ tổng hợp từ dữ liệu hiện có · bấm vào từng cảnh báo để mở danh sách liên quan</p>
          </div>
          <span className={`ceo-alert-summary${activeAlerts > 0 ? " has" : ""}`}>
            {activeAlerts > 0 ? `${activeAlerts} nhóm cần xử lý` : "Không có cảnh báo"}
          </span>
        </header>
        <div className="ceo-alert-grid">
          {alerts.map((a) => (
            <button
              key={a.key}
              type="button"
              className={`ceo-alert ${a.tone}`}
              onClick={() => go(a.href)}
              aria-label={`${a.title}: ${a.count}. ${a.desc}`}
            >
              <span className="ceo-alert-count tabular">{a.count}</span>
              <span className="ceo-alert-copy">
                <b>{a.title}</b>
                <small>{a.desc}</small>
              </span>
              <Badge tone={a.tone}>{a.severity}</Badge>
              <ChevronRight size={15} aria-hidden className="ceo-alert-chev" />
            </button>
          ))}
        </div>
        <p className="ceo-footnote">
          Chưa có dữ liệu hao hụt thực tế đủ chuẩn để cảnh báo tự động; không hiển thị cảnh báo ước lượng.
        </p>
      </section>

      <section className="dash-card ceo-orders">
        <header className="dash-card-head">
          <div>
            <h3>
              <ClipboardList size={16} aria-hidden />
              Đơn hàng cần chú ý
            </h3>
            <p>
              Ưu tiên quá hạn → sắp đến hạn → chờ duyệt mẫu → còn lại · hiển thị {attentionRows.length}/
              {attentionAll.length} đơn đang mở · chưa có dữ liệu dự báo ngày hoàn thành
            </p>
          </div>
          <button type="button" className="dash-btn" onClick={() => go("#/don-hang")}>
            Tất cả đơn hàng
          </button>
        </header>
        <div className="dash-table-wrap">
          <table className="dash-table ceo-order-table">
            <thead>
              <tr>
                <th>PO</th>
                <th>Khách hàng</th>
                <th>Mặt hàng</th>
                <th>Công đoạn hiện tại</th>
                <th>Sản lượng / tiến độ</th>
                <th>Hạn giao</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {attentionRows.map(({ order: o, plan, actual, progress }) => (
                <tr key={o.id} onClick={() => go(`#/don-hang/${o.id}`)}>
                  <td className="tabular" data-label="PO">
                    <span className="dash-cell-val">
                      <b>{o.id}</b>
                    </span>
                  </td>
                  <td data-label="Khách hàng">
                    <span className="dash-cell-val">{customerName(o.customerId)}</span>
                  </td>
                  <td data-label="Mặt hàng">
                    <span className="dash-cell-val">
                      {orderProductsLabel(o)}
                      {o.items && o.items.length > 1 ? (
                        <small className="ceo-cell-sub">{o.items.length} dòng hàng</small>
                      ) : null}
                    </span>
                  </td>
                  <td data-label="Công đoạn">
                    <span className="dash-cell-val">{o.stage}</span>
                  </td>
                  <td data-label="Sản lượng / tiến độ">
                    <span className="dash-cell-val">
                      <div className="dash-progress">
                        <span className="dash-progress-track">
                          <span
                            style={{
                              width: `${progress}%`,
                              background: TONE_BAR[dueTone(o)] ?? TONE_BAR.neutral,
                            }}
                          />
                        </span>
                        <b className="tabular">{progress}%</b>
                      </div>
                      <small className="ceo-cell-sub tabular">
                        {num(actual)}/{num(plan)} kg
                      </small>
                    </span>
                  </td>
                  <td data-label="Hạn giao">
                    <span className="dash-cell-val">
                      <span className="tabular">{shortDue(o.due)}</span>
                      <small className="ceo-cell-sub">
                        <Badge tone={dueTone(o)}>{dueLabel(o)}</Badge>
                      </small>
                    </span>
                  </td>
                  <td data-label="Trạng thái">
                    <span className="dash-cell-val">
                      <Badge tone={o.statusTone}>{o.status}</Badge>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {attentionAll.length > attentionRows.length ? (
          <div className="ceo-more">
            <span>Còn {attentionAll.length - attentionRows.length} đơn đang mở khác — ưu tiên theo hạn giao.</span>
            <button type="button" className="dash-link" onClick={() => go("#/don-hang")}>
              Xem danh sách đầy đủ
            </button>
          </div>
        ) : null}
      </section>

      <div className="ceo-grid-2">
        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>
                <Factory size={16} aria-hidden />
                Tổng quan sản xuất
              </h3>
              <p>Theo bộ lọc lệnh sản xuất ở trên · đơn vị kg</p>
            </div>
            <button type="button" className="dash-link" onClick={() => go("#/ke-hoach")}>
              Kế hoạch sản xuất
            </button>
          </header>
          {mobileToggle("production", "tổng quan sản xuất")}
          <div
            id="dash-block-production"
            className={`dash-collapsible${openBlocks.production ? " open" : ""}`}
          >
          <div className="ceo-metric-grid">
            <button type="button" className="ceo-metric" onClick={() => go("#/tien-do")}>
              <span className="ceo-metric-label">Sản lượng thực tế / kế hoạch</span>
              <strong className="tabular">
                {num(actualTotal)} <small>/ {num(planTotal)} kg</small>
              </strong>
              <div className="dash-progress">
                <span className="dash-progress-track">
                  <span
                    style={{
                      width: `${Math.min(100, planRate)}%`,
                      background: planRate >= 100 ? TONE_BAR.success : TONE_BAR.info,
                    }}
                  />
                </span>
                <b className="tabular">{planRate}%</b>
              </div>
            </button>
            <button type="button" className="ceo-metric" onClick={() => go("#/lenh-san-xuat")}>
              <span className="ceo-metric-label">Lệnh đang chạy</span>
              <strong className="tabular">{running}</strong>
              <small>trên {filteredWo.length} lệnh theo bộ lọc</small>
            </button>
            <button type="button" className="ceo-metric" onClick={() => go("#/lenh-san-xuat")}>
              <span className="ceo-metric-label">Lệnh chờ / chờ QC</span>
              <strong className="tabular">
                {waiting} <small>/ {qcWaiting}</small>
              </strong>
              <small>chờ lệnh và chờ kiểm QC</small>
            </button>
            <button type="button" className="ceo-metric" onClick={() => go("#/lenh-san-xuat")}>
              <span className="ceo-metric-label">Lệnh hoàn thành</span>
              <strong className="tabular">{completed}</strong>
              <small>đã xong trong dữ liệu hiện có</small>
            </button>
          </div>
          </div>
        </section>

        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>
                <Gauge size={16} aria-hidden />
                Điểm nghẽn theo công đoạn
              </h3>
              <p>Lệnh đang chạy, chờ, thuộc đơn quá hạn và sản lượng thực tế đang làm</p>
            </div>
          </header>
          {mobileToggle("bottleneck", "điểm nghẽn công đoạn")}
          <div
            id="dash-block-bottleneck"
            className={`dash-collapsible${openBlocks.bottleneck ? " open" : ""}`}
          >
          <div className="dash-table-wrap">
            <table className="dash-table ceo-bottleneck">
              <thead>
                <tr>
                  <th>Công đoạn</th>
                  <th className="num">Đang chạy</th>
                  <th className="num">Chờ / Chờ QC</th>
                  <th className="num">Thuộc đơn quá hạn</th>
                  <th className="num">SL thực tế (kg)</th>
                </tr>
              </thead>
              <tbody>
                {bottleneckRows.map((r) => (
                  <tr key={r.stage} onClick={() => go(`#/san-xuat/${r.stage}`)}>
                    <td>
                      <b>{STAGE_LABEL[r.stage]}</b>
                    </td>
                    <td className="num tabular">{r.running}</td>
                    <td className="num tabular">{r.waiting}</td>
                    <td className="num tabular">
                      {r.late > 0 ? <Badge tone="danger">{r.late}</Badge> : <span className="ceo-zero">0</span>}
                    </td>
                    <td className="num tabular">{num(r.actualKg)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="ceo-footnote">
            SL thực tế = sản lượng lũy kế của lệnh đang thực hiện. Công đoạn In chỉ áp dụng khi đơn hàng yêu cầu in.
          </p>
          </div>
        </section>
      </div>

      <div className="ceo-grid-2">
        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>
                <Package size={16} aria-hidden />
                Tồn kho & chất lượng
              </h3>
              <p>NVL / BTP / TP và kết quả kiểm QC hiện có</p>
            </div>
            <button type="button" className="dash-link" onClick={() => go("#/bao-cao")}>
              Báo cáo quản trị
            </button>
          </header>
          {mobileToggle("inventory", "tồn kho & chất lượng")}
          <div
            id="dash-block-inventory"
            className={`dash-collapsible${openBlocks.inventory ? " open" : ""}`}
          >
          <div className="ceo-inv-grid">
            <div className="ceo-inv-col">
              <div className="ceo-wh-row">
                <button type="button" className="ceo-wh" onClick={() => go("#/kho/nvl")}>
                  <span>Nguyên liệu (NVL)</span>
                  <strong className="tabular">{num(whTotals.nvl)} kg</strong>
                  <small>
                    {lowStock.length > 0 ? `${lowStock.length} mã dưới ngưỡng` : "Đủ ngưỡng tối thiểu"}
                  </small>
                </button>
                <button type="button" className="ceo-wh" onClick={() => go("#/kho/btp")}>
                  <span>Bán thành phẩm (BTP)</span>
                  <strong className="tabular">{num(whTotals.btp)} kg</strong>
                  <small>chờ công đoạn sau</small>
                </button>
                <button type="button" className="ceo-wh" onClick={() => go("#/kho/tp")}>
                  <span>Thành phẩm (TP)</span>
                  <strong className="tabular">{num(whTotals.tp)} kg</strong>
                  <small>đã QC / chờ QC</small>
                </button>
              </div>
              {lowStock.length > 0 ? (
                <ul className="ceo-low-list">
                  {lowStock.slice(0, 4).map((m) => (
                    <li key={m.id}>
                      <Badge tone="warning">Dưới ngưỡng</Badge>
                      <b>{m.id}</b>
                      <span className="tabular">
                        tồn {num(m.stock)} / tối thiểu {num(m.minStock)} {m.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <div className="ceo-inv-col">
              <div className="ceo-quality-grid">
                <button type="button" className="ceo-metric" onClick={() => go("#/qc")}>
                  <span className="ceo-metric-label">Tỷ lệ QC đạt (có kết quả)</span>
                  <strong className="tabular">{qcRate}%</strong>
                  <small>
                    {qcPass} đạt / {qcFail} không đạt
                  </small>
                </button>
                <button type="button" className="ceo-metric" onClick={() => go("#/qc")}>
                  <span className="ceo-metric-label">Phiếu chờ kiểm</span>
                  <strong className="tabular">{qcPending}</strong>
                  <small>chưa có kết quả QC</small>
                </button>
                <button type="button" className="ceo-metric" onClick={() => go("#/qc/xu-ly")}>
                  <span className="ceo-metric-label">Lỗi chờ xử lý</span>
                  <strong className="tabular">{openDefects}</strong>
                  <small>{defects.length} lỗi đang ghi nhận</small>
                </button>
              </div>
              <div className="ceo-inline-links">
                <button type="button" className="dash-link" onClick={() => go("#/kho/nvl")}>
                  <ShieldAlert size={13} aria-hidden /> Kho NVL
                </button>
                <button type="button" className="dash-link" onClick={() => go("#/qc/xu-ly")}>
                  <ShieldCheck size={13} aria-hidden /> Xử lý hàng lỗi
                </button>
                <button type="button" className="dash-link" onClick={() => go("#/kho/lo")}>
                  <Package size={13} aria-hidden /> Truy xuất lô
                </button>
              </div>
            </div>
          </div>
          </div>
        </section>

        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>
                <Wrench size={16} aria-hidden />
                Hiệu suất máy (OEE)
              </h3>
              <p>
                Tổng OEE <b className="tabular">{overallOee}%</b> · {oeeRows.length} máy · OEE là số minh họa
              </p>
            </div>
            <button type="button" className="dash-link" onClick={() => go("#/may")}>
              Máy & thiết bị
            </button>
          </header>
          {mobileToggle("oee", "hiệu suất máy OEE")}
          <div id="dash-block-oee" className={`dash-collapsible${openBlocks.oee ? " open" : ""}`}>
          <div className="dash-table-wrap">
            <table className="dash-table ceo-oee-table">
              <thead>
                <tr>
                  <th>Máy</th>
                  <th>Công đoạn</th>
                  <th>Trạng thái</th>
                  <th>OEE</th>
                </tr>
              </thead>
              <tbody>
                {oeeRows.map((m) => (
                  <tr key={m.id} onClick={() => go("#/may")}>
                    <td>
                      <b>{m.name}</b>
                      <small className="ceo-cell-sub tabular">{m.id}</small>
                    </td>
                    <td>{STAGE_LABEL[m.stage]}</td>
                    <td>
                      <Badge
                        tone={
                          m.status === "Đang chạy" ? "success" : m.status === "Chờ lệnh" ? "warning" : "neutral"
                        }
                      >
                        {m.status}
                      </Badge>
                    </td>
                    <td>
                      <div className="dash-progress">
                        <span className="dash-progress-track">
                          <span
                            style={{
                              width: `${m.oee}%`,
                              background:
                                m.oee >= 85 ? TONE_BAR.success : m.oee >= 75 ? TONE_BAR.warning : TONE_BAR.danger,
                            }}
                          />
                        </span>
                        <b className="tabular">{m.oee}%</b>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        </section>
      </div>

      <section className="dash-card ceo-history">
        <header className="dash-card-head">
          <div>
            <h3>Xu hướng sản lượng theo tháng</h3>
            <p>Kế hoạch so với thực tế năm {chartYear} (kg) · đặt cuối trang để không lấn át cảnh báo vận hành</p>
          </div>
          <div className="dash-chart-tools">
            <div className="dash-legend">
              <span>
                <i style={{ background: "#c9ced4" }} />
                Kế hoạch
              </span>
              <span>
                <i style={{ background: "var(--erp-primary)" }} />
                Thực tế
              </span>
            </div>
            <div className="dash-year">
              <CalendarDays size={13} aria-hidden />
              <SearchSelect
                value={chartYear}
                ariaLabel="Năm kế hoạch"
                options={PRODUCTION_YEARS.map((y) => ({ value: y, label: `Năm ${y}` }))}
                onChange={setChartYear}
              />
            </div>
          </div>
        </header>
        {mobileToggle("history", "xu hướng sản lượng")}
        <div id="dash-block-history" className={`dash-collapsible${openBlocks.history ? " open" : ""}`}>
          <PlanActualBars data={chartData} height={260} />
        </div>
      </section>
    </div>
  );
}
