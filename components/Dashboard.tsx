"use client";

import {
  Box,
  Boxes,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Factory,
  FolderOpen,
  Gauge,
  Package,
  ShieldCheck,
  SlidersHorizontal,
  Wrench,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "./Badge";
import { PlanActualBars, UtilizationHalf, UtilizationRing } from "./charts";
import { SearchSelect } from "./SearchSelect";
import { go } from "@/lib/hash";
import { relatedMaterials } from "@/lib/relations";
import {
  MACHINE_OEE,
  PRODUCTION_PLAN_ACTUAL,
  PRODUCTION_YEARS,
  STAGE_LABEL,
  lots,
  machines,
  materialSpec,
  materials,
  orders,
  productName,
  products,
  qcRecords,
  workOrders,
} from "@/lib/seed";
import type { StageId } from "@/lib/types";

const STAGES: StageId[] = ["thoi", "chia-cuon", "in", "cat"];
const OEE_COLORS = ["#2563eb", "#0d9488", "#d97706", "#7c3aed", "#dc2626"];
const TONE_BAR: Record<string, string> = {
  info: "#2563eb",
  warning: "#d97706",
  success: "#16a34a",
  danger: "#dc2626",
  neutral: "#94a3b8",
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

export function Dashboard() {
  const [stageFilter, setStageFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [bomProductId, setBomProductId] = useState(products[0]?.id ?? "");
  const [chartYear, setChartYear] = useState(PRODUCTION_YEARS[0]);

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

  const producing = orders.filter((o) => o.status === "Đang sản xuất").length;
  const late = orders.filter((o) => o.status === "Trễ hạn").length;
  const openOrders = orders.filter((o) => o.status !== "Đã giao").length;

  const qcFail = qcRecords.filter((q) => q.resultTone === "danger").length;
  const qcPass = qcRecords.filter((q) => q.resultTone === "success").length;
  const qcRate = pct(qcPass, qcPass + qcFail);

  const chartData = (PRODUCTION_PLAN_ACTUAL[chartYear] ?? []).map((d) => ({
    name: d.month,
    plan: d.plan,
    actual: d.actual,
  }));

  const dueByPo = useMemo(() => new Map(orders.map((o) => [o.id, o.due])), []);
  const tableWo = [...filteredWorkOrdersSort(filteredWo)].slice(0, 6);

  const inventory = materials.map((m) => {
    const rows = lots.filter((l) => l.sku === m.id && l.warehouse === "nvl");
    const stock = rows.reduce((sum, l) => sum + l.qty, 0);
    const low = stock < m.minStock || rows.some((l) => l.statusTone === "warning");
    return { ...m, stock, lotCount: rows.length, low };
  });

  const oeeRows = machines.map((m) => ({ ...m, oee: MACHINE_OEE[m.id] ?? 0 }));
  const overallOee = Math.round(oeeRows.reduce((sum, m) => sum + m.oee, 0) / Math.max(1, oeeRows.length));
  const ringMachines = oeeRows.slice(0, 4);
  const topMachines = [...oeeRows].sort((a, b) => b.oee - a.oee).slice(0, 3);
  const oeeColor = new Map(oeeRows.map((m, i) => [m.id, OEE_COLORS[i % OEE_COLORS.length]]));

  const totalStock = inventory.reduce((sum, m) => sum + m.stock, 0);
  const lowStockCount = inventory.filter((m) => m.low).length;

  const bomProduct = products.find((p) => p.id === bomProductId) ?? products[0];
  const bomMaterials = relatedMaterials(bomProduct);

  return (
    <div className="dash">
      <div className="dash-head">
        <div>
          <h2>Tổng quan nhà máy</h2>
          <p>Sản lượng, lệnh sản xuất, hiệu suất máy và tồn kho nguyên liệu</p>
        </div>
        <div className="dash-filters">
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

      <div className="dash-kpis">
        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span>Sản lượng thực tế</span>
            <i className="dash-kpi-icon">
              <Factory size={16} aria-hidden />
            </i>
          </div>
          <div className="dash-kpi-value">
            <strong className="tabular">{num(actualTotal)}</strong>
            <span>kg</span>
          </div>
          <div className="dash-kpi-foot">
            <em className={planRate >= 100 ? "success" : "info"}>{planRate}% KH</em>
            <span>Kế hoạch {num(planTotal)} kg</span>
          </div>
        </article>

        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span>Lệnh đang chạy</span>
            <i className="dash-kpi-icon">
              <Wrench size={16} aria-hidden />
            </i>
          </div>
          <div className="dash-kpi-value">
            <strong className="tabular">{running}</strong>
            <span>lệnh</span>
          </div>
          <div className="dash-kpi-foot">
            <em className="info">{filteredWo.length} lệnh</em>
            <span>Theo bộ lọc</span>
          </div>
        </article>

        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span>Đơn hàng đang mở</span>
            <i className="dash-kpi-icon">
              <ClipboardList size={16} aria-hidden />
            </i>
          </div>
          <div className="dash-kpi-value">
            <strong className="tabular">{openOrders}</strong>
            <span>đơn</span>
          </div>
          <div className="dash-kpi-foot">
            <em className={late > 0 ? "danger" : "success"}>{late > 0 ? `${late} trễ hạn` : "Đúng hạn"}</em>
            <span>{producing} đang sản xuất</span>
          </div>
        </article>

        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span>Tỷ lệ QC đạt</span>
            <i className="dash-kpi-icon">
              <ShieldCheck size={16} aria-hidden />
            </i>
          </div>
          <div className="dash-kpi-value">
            <strong className="tabular">{qcRate}</strong>
            <span>%</span>
          </div>
          <div className="dash-kpi-foot">
            <em className={qcFail > 0 ? "warning" : "success"}>{qcFail > 0 ? `${qcFail} không đạt` : "Không lỗi"}</em>
            <span>
              {qcPass}/{qcPass + qcFail} phiếu đạt
            </span>
          </div>
        </article>

        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span>Tỷ lệ hoàn thành KH</span>
            <i className="dash-kpi-icon">
              <Gauge size={16} aria-hidden />
            </i>
          </div>
          <div className="dash-kpi-value">
            <strong className="tabular">{planRate}</strong>
            <span>%</span>
          </div>
          <div className="dash-kpi-foot">
            <em className={planRate >= 100 ? "success" : "info"}>{planRate >= 100 ? "Vượt kế hoạch" : "Bám kế hoạch"}</em>
            <span>Sản lượng / kế hoạch</span>
          </div>
        </article>

        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span>Tồn kho NVL</span>
            <i className="dash-kpi-icon">
              <Package size={16} aria-hidden />
            </i>
          </div>
          <div className="dash-kpi-value">
            <strong className="tabular">{num(totalStock)}</strong>
            <span>kg</span>
          </div>
          <div className="dash-kpi-foot">
            <em className={lowStockCount > 0 ? "warning" : "success"}>
              {lowStockCount > 0 ? `${lowStockCount} mã sắp hết` : "Đủ tồn"}
            </em>
            <span>{inventory.length} mã NVL</span>
          </div>
        </article>
      </div>

      <div className="dash-grid dash-grid-a">
        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Kế hoạch sản xuất</h3>
              <p>Sản lượng kế hoạch so với thực tế theo tháng (kg)</p>
            </div>
            <div className="dash-chart-tools">
              <div className="dash-legend">
                <span>
                  <i style={{ background: "#e5e7eb" }} />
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
          <PlanActualBars data={chartData} height={274} />
        </section>

        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Định mức BOM</h3>
              <p>Cấu trúc vật tư theo mặt hàng</p>
            </div>
            <button type="button" className="dash-btn" onClick={() => go("#/bom")}>
              <Boxes size={14} aria-hidden />
              Xem vật tư
            </button>
          </header>
          <div className="dash-bom-pick">
            <span>Sản phẩm</span>
            <SearchSelect
              value={bomProductId}
              ariaLabel="Mặt hàng BOM"
              options={products.slice(0, 10).map((p) => ({ value: p.id, label: `${p.id} · ${p.name}` }))}
              onChange={setBomProductId}
            />
          </div>
          {bomProduct ? (
            <div className="dash-table-wrap">
              <table className="dash-table dash-bom-table">
                <thead>
                  <tr>
                    <th>Mã</th>
                    <th>Mô tả</th>
                    <th>Định mức</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="dash-bom-root">
                    <td className="tabular">
                      <span className="dash-bom-tree" aria-hidden>
                        <ChevronDown size={14} />
                        <Package size={14} />
                      </span>
                      {bomProduct.id}
                    </td>
                    <td>{bomProduct.name}</td>
                    <td className="tabular">1 {bomProduct.pack === "Kg" ? "kg" : "cuộn"}</td>
                  </tr>
                  <tr className="dash-bom-group">
                    <td colSpan={3}>
                      <span className="dash-bom-group-label">
                        <ChevronDown size={14} aria-hidden />
                        <FolderOpen size={14} aria-hidden />
                        Nguyên vật liệu
                        <em className="tabular">{bomMaterials.length}</em>
                      </span>
                    </td>
                  </tr>
                  {bomMaterials.map((m) => {
                    const spec = materialSpec(m.id);
                    return (
                      <tr key={m.id} className="dash-bom-child">
                        <td className="tabular">
                          <span className="dash-bom-branch" aria-hidden>
                            └
                          </span>
                          <Box size={12} className="dash-bom-ic" aria-hidden />
                          {m.id}
                        </td>
                        <td>{m.name}</td>
                        <td>
                          <span className="tabular">{spec.norm}</span>
                          <small>hụt {spec.waste}</small>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      </div>

      <div className="dash-grid dash-grid-b">
        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Lệnh sản xuất đang chạy</h3>
              <p>Tiến độ thực tế trên kế hoạch</p>
            </div>
            <button type="button" className="dash-btn" onClick={() => go("#/lenh-san-xuat")}>
              Xem tất cả
            </button>
          </header>
          {tableWo.length === 0 ? (
            <div className="dash-empty">Không có lệnh phù hợp bộ lọc.</div>
          ) : (
            <div className="dash-table-wrap">
              <table className="dash-table">
                <thead>
                  <tr>
                    <th>Mã lệnh</th>
                    <th>Mặt hàng</th>
                    <th>Trạng thái</th>
                    <th>Tiến độ</th>
                    <th>Hạn giao</th>
                  </tr>
                </thead>
                <tbody>
                  {tableWo.map((w) => {
                    const progress = Math.min(100, pct(w.actualKg, w.planKg));
                    return (
                      <tr key={w.id} onClick={() => go(`#/lenh-san-xuat/${w.id}`)}>
                        <td className="tabular">{w.id}</td>
                        <td>{productName(w.productId)}</td>
                        <td>
                          <Badge tone={w.statusTone}>{w.status}</Badge>
                        </td>
                        <td>
                          <div className="dash-progress">
                            <span className="dash-progress-track">
                              <span
                                style={{
                                  width: `${progress}%`,
                                  background: TONE_BAR[w.statusTone] ?? TONE_BAR.neutral,
                                }}
                              />
                            </span>
                            <b className="tabular">{progress}%</b>
                          </div>
                        </td>
                        <td className="tabular">{shortDue(dueByPo.get(w.po) ?? "—")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="dash-card">
          <header className="dash-card-head">
            <div>
              <h3>Hiệu suất máy (OEE)</h3>
              <p>Mức sử dụng thực tế của các máy chính</p>
            </div>
          </header>
          <div className="dash-oee">
            <div className="dash-oee-rings">
              {ringMachines.map((m) => (
                <div key={m.id} className="dash-oee-ring">
                  <UtilizationRing value={m.oee} size={84} color={oeeColor.get(m.id)} />
                  <span>{m.name}</span>
                </div>
              ))}
            </div>
            <div className="dash-oee-side">
              <div className="dash-oee-overall">
                <UtilizationHalf value={overallOee} />
                <span>Tổng OEE</span>
              </div>
              <div className="dash-oee-bars">
                {topMachines.map((m) => (
                  <div key={m.id} className="dash-oee-bar">
                    <div>
                      <span>{m.name}</span>
                      <b className="tabular">{m.oee}%</b>
                    </div>
                    <span className="dash-progress-track">
                      <span style={{ width: `${m.oee}%`, background: oeeColor.get(m.id) }} />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="dash-card">
        <header className="dash-card-head">
          <div>
            <h3>Tồn kho nguyên liệu</h3>
            <p>Tồn kho NVL theo lô, phần đã giữ và ngưỡng tối thiểu</p>
          </div>
          <button type="button" className="dash-btn" onClick={() => go("#/kho/nvl")}>
            Xem kho
          </button>
        </header>
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th>Mã NVL</th>
                <th>Tên</th>
                <th>Tồn kho</th>
                <th>Đã giữ</th>
                <th>Ngưỡng tối thiểu</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((m) => (
                <tr key={m.id} onClick={() => go("#/kho/lo")}>
                  <td className="tabular">{m.id}</td>
                  <td>{m.name}</td>
                  <td className="tabular">
                    {num(m.stock)} {m.unit}
                  </td>
                  <td className="tabular">
                    {num(m.reserved)} {m.unit}
                  </td>
                  <td className="tabular">
                    {num(m.minStock)} {m.unit}
                  </td>
                  <td>
                    <Badge tone={m.low ? "warning" : "success"}>{m.low ? "Sắp hết" : "Đủ tồn"}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function filteredWorkOrdersSort<T extends { status: string }>(rows: T[]) {
  return [...rows].sort((a, b) => {
    if (a.status === "Đang thực hiện" && b.status !== "Đang thực hiện") return -1;
    if (a.status !== "Đang thực hiện" && b.status === "Đang thực hiện") return 1;
    return 0;
  });
}
