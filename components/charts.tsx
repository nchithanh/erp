"use client";

import * as echarts from "echarts/core";
import { BarChart, GaugeChart, LineChart, PieChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { EChartsCoreOption, EChartsType } from "echarts/core";
import { useEffect, useMemo, useRef } from "react";

echarts.use([BarChart, GaugeChart, LineChart, PieChart, GridComponent, TooltipComponent, CanvasRenderer]);

export const CHART_PRIMARY = "#cf362f";

const AXIS_LABEL_COLOR = "#6b7787";
const LABEL_COLOR = "#1f2a37";

function esc(value: string) {
  return value.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch] ?? ch);
}

function withAlpha(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function tipHtml(title: string, value: string, sub?: string) {
  return `<div class="chart-tip"><span>${esc(title)}</span><b class="tabular">${esc(value)}</b>${
    sub ? `<small>${esc(sub)}</small>` : ""
  }</div>`;
}

const TOOLTIP = {
  className: "chart-tooltip",
  backgroundColor: "transparent",
  borderWidth: 0,
  padding: 0,
  confine: true,
  appendToBody: false,
  textStyle: { color: LABEL_COLOR },
};

function useEChart(option: EChartsCoreOption, onClick?: (dataIndex: number) => void) {
  const boxRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<EChartsType | null>(null);
  const clickRef = useRef(onClick);
  clickRef.current = onClick;

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const chart = echarts.init(el, undefined, { renderer: "canvas" });
    chartRef.current = chart;
    chart.on("click", (params) => {
      if (typeof params.dataIndex === "number") clickRef.current?.(params.dataIndex);
    });
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    chartRef.current?.setOption(option, { notMerge: true });
  }, [option]);

  return boxRef;
}

function shortName(value: string, max = 16) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export type StatusDatum = {
  status: string;
  count: number;
  color: string;
};

export function StatusDonut({ data, total }: { data: StatusDatum[]; total: number }) {
  const safeTotal = total || 1;
  const option = useMemo<EChartsCoreOption>(
    () => ({
      animation: true,
      animationType: "expansion",
      animationDuration: 850,
      animationEasing: "cubicOut",
      animationDurationUpdate: 450,
      tooltip: {
        ...TOOLTIP,
        trigger: "item",
        formatter: (p: { name?: string; value?: number; dataIndex: number }) => {
          const d = data[p.dataIndex];
          if (!d) return "";
          return tipHtml(d.status, `${d.count} đơn`, `${Math.round((d.count / safeTotal) * 100)}% tổng PO`);
        },
      },
      series: [
        {
          type: "pie",
          radius: ["66%", "94%"],
          center: ["50%", "50%"],
          startAngle: 90,
          avoidLabelOverlap: false,
          itemStyle: { borderColor: "#ffffff", borderWidth: 2, borderRadius: 4 },
          emphasis: { scale: true, scaleSize: 4 },
          label: { show: false },
          labelLine: { show: false },
          silent: false,
          data: data.map((d) => ({
            name: d.status,
            value: d.count,
            itemStyle: { color: d.color },
          })),
        },
      ],
    }),
    [data, safeTotal],
  );
  const ref = useEChart(option);

  return (
    <div className="donut-box">
      <div className="donut-chart">
        <div ref={ref} className="chart-el" />
        <div className="donut-center" aria-hidden>
          <b className="tabular">{total}</b>
          <span>đơn</span>
        </div>
      </div>
      <ul className="chart-legend">
        {data.map((d) => (
          <li key={d.status}>
            <i style={{ background: d.color }} />
            <span>{d.status}</span>
            <b className="tabular">{d.count}</b>
            <em className="tabular">{Math.round((d.count / safeTotal) * 100)}%</em>
          </li>
        ))}
      </ul>
    </div>
  );
}

export type RankDatum = {
  id: string;
  name: string;
  qty: number;
  meta: string;
  tipSub?: string;
};

export function RankBars({
  data,
  onSelect,
  height = 236,
}: {
  data: RankDatum[];
  onSelect?: (id: string) => void;
  height?: number;
}) {
  const option = useMemo<EChartsCoreOption>(
    () => ({
      animation: true,
      animationDuration: 800,
      animationEasing: "cubicOut",
      animationDelay: (idx: number) => idx * 70,
      animationDurationUpdate: 450,
      grid: { left: 4, right: 124, top: 4, bottom: 4, containLabel: true },
      tooltip: {
        ...TOOLTIP,
        trigger: "item",
        formatter: (p: { dataIndex: number }) => {
          const d = data[p.dataIndex];
          if (!d) return "";
          return tipHtml(d.name, `${d.qty} kg`, d.tipSub);
        },
      },
      xAxis: { type: "value", show: false, max: (v: { max: number }) => (v.max > 0 ? v.max * 1.08 : 1) },
      yAxis: {
        type: "category",
        inverse: true,
        data: data.map((d) => shortName(d.name)),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: AXIS_LABEL_COLOR, fontSize: 11, margin: 10 },
      },
      series: [
        {
          type: "bar",
          barWidth: 16,
          cursor: onSelect ? "pointer" : "default",
          itemStyle: { color: CHART_PRIMARY, borderRadius: [0, 4, 4, 0] },
          emphasis: { itemStyle: { color: "#b02a24" } },
          label: {
            show: true,
            position: "right",
            formatter: (p: { dataIndex: number }) => data[p.dataIndex]?.meta ?? "",
            color: LABEL_COLOR,
            fontSize: 11,
            fontWeight: 600,
          },
          data: data.map((d) => d.qty),
        },
      ],
    }),
    [data, onSelect],
  );
  const ref = useEChart(option, (i) => {
    const d = data[i];
    if (d) onSelect?.(d.id);
  });

  return (
    <div className="chart-box">
      <div ref={ref} className="chart-el" style={{ height }} />
    </div>
  );
}

export type StageDatum = {
  stage: string;
  name: string;
  count: number;
  meta: string;
  tipSub?: string;
};

export function StageBars({
  data,
  colors,
  onSelect,
  height = 204,
}: {
  data: StageDatum[];
  colors: string[];
  onSelect?: (stage: string) => void;
  height?: number;
}) {
  const option = useMemo<EChartsCoreOption>(
    () => ({
      animation: true,
      animationDuration: 800,
      animationEasing: "cubicOut",
      animationDelay: (idx: number) => idx * 70,
      animationDurationUpdate: 450,
      grid: { left: 4, right: 112, top: 4, bottom: 4, containLabel: true },
      tooltip: {
        ...TOOLTIP,
        trigger: "item",
        formatter: (p: { dataIndex: number }) => {
          const d = data[p.dataIndex];
          if (!d) return "";
          return tipHtml(d.name, `${d.count} đang chạy`, d.tipSub);
        },
      },
      xAxis: { type: "value", show: false, max: (v: { max: number }) => (v.max > 0 ? v.max * 1.08 : 1) },
      yAxis: {
        type: "category",
        inverse: true,
        data: data.map((d) => d.name),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: AXIS_LABEL_COLOR, fontSize: 11, margin: 10 },
      },
      series: [
        {
          type: "bar",
          barWidth: 18,
          cursor: onSelect ? "pointer" : "default",
          emphasis: { itemStyle: { opacity: 0.85 } },
          label: {
            show: true,
            position: "right",
            formatter: (p: { dataIndex: number }) => data[p.dataIndex]?.meta ?? "",
            color: LABEL_COLOR,
            fontSize: 11,
            fontWeight: 600,
          },
          data: data.map((d, i) => ({
            value: d.count,
            itemStyle: { color: colors[i % colors.length], borderRadius: [0, 4, 4, 0] },
          })),
        },
      ],
    }),
    [data, colors, onSelect],
  );
  const ref = useEChart(option, (i) => {
    const d = data[i];
    if (d) onSelect?.(d.stage);
  });

  return (
    <div className="chart-box">
      <div ref={ref} className="chart-el" style={{ height }} />
    </div>
  );
}

export function Sparkline({ data, color = CHART_PRIMARY, height = 36 }: { data: number[]; color?: string; height?: number }) {
  const option = useMemo<EChartsCoreOption>(() => {
    const min = Math.min(...data);
    const max = Math.max(...data);
    const pad = max === min ? 1 : (max - min) * 0.25;
    return {
      animation: true,
      animationDuration: 650,
      animationEasing: "cubicOut",
      grid: { left: 1, right: 1, top: 5, bottom: 3 },
      tooltip: { show: false },
      xAxis: { type: "category", show: false, boundaryGap: false, data: data.map((_, i) => i) },
      yAxis: { type: "value", show: false, min: min - pad, max: max + pad },
      series: [
        {
          type: "line",
          data,
          smooth: 0.4,
          symbol: "none",
          silent: true,
          lineStyle: { width: 1.6, color },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: withAlpha(color, 0.26) },
                { offset: 1, color: withAlpha(color, 0) },
              ],
            },
          },
        },
      ],
    };
  }, [data, color]);
  const ref = useEChart(option);
  return <div ref={ref} className="kpi-spark" style={{ height }} aria-hidden title="Xu hướng minh họa 8 kỳ" />;
}

export type PlanActualDatum = {
  name: string;
  plan: number;
  actual: number;
};

export function PlanActualBars({ data, height = 250 }: { data: PlanActualDatum[]; height?: number }) {
  const option = useMemo<EChartsCoreOption>(
    () => ({
      animation: true,
      animationDuration: 650,
      animationEasing: "cubicOut",
      grid: { left: 56, right: 14, top: 16, bottom: 28 },
      tooltip: {
        ...TOOLTIP,
        trigger: "axis",
        axisPointer: { type: "shadow", shadowStyle: { color: "rgba(31, 42, 55, 0.04)" } },
        formatter: (items: { dataIndex: number }[]) => {
          const d = data[items[0]?.dataIndex ?? 0];
          if (!d) return "";
          const rate = d.plan ? Math.round((d.actual / d.plan) * 100) : 0;
          const fmt = (n: number) => n.toLocaleString("vi-VN");
          return tipHtml(d.name, `${fmt(d.actual)} / ${fmt(d.plan)} kg`, `Thực tế ${rate}% kế hoạch`);
        },
      },
      xAxis: {
        type: "category",
        data: data.map((d) => d.name),
        axisLine: { lineStyle: { color: "#e5e7eb" } },
        axisTick: { show: false },
        axisLabel: { color: "#6b7280", fontSize: 10, interval: 0 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#f1f2f4" } },
        axisLabel: {
          color: "#9ca3af",
          fontSize: 11,
          formatter: (value: number) => value.toLocaleString("vi-VN"),
        },
      },
      series: [
        {
          name: "Kế hoạch",
          type: "bar",
          barMaxWidth: 18,
          barGap: "25%",
          itemStyle: { color: "#e5e7eb", borderRadius: [4, 4, 0, 0] },
          emphasis: { itemStyle: { color: "#d6dae0" } },
          data: data.map((d) => d.plan),
        },
        {
          name: "Thực tế",
          type: "bar",
          barMaxWidth: 18,
          itemStyle: { color: CHART_PRIMARY, borderRadius: [4, 4, 0, 0] },
          emphasis: { itemStyle: { color: "#b92d27" } },
          data: data.map((d) => d.actual),
        },
      ],
    }),
    [data],
  );
  const ref = useEChart(option);
  return (
    <div className="chart-box">
      <div ref={ref} className="chart-el" style={{ height }} />
    </div>
  );
}

export function UtilizationHalf({
  value,
  width = 148,
  height = 82,
  color = "#2563eb",
}: {
  value: number;
  width?: number;
  height?: number;
  color?: string;
}) {
  const option = useMemo<EChartsCoreOption>(
    () => ({
      animation: true,
      animationDuration: 700,
      animationEasing: "cubicOut",
      series: [
        {
          type: "gauge",
          startAngle: 180,
          endAngle: 0,
          min: 0,
          max: 100,
          radius: "112%",
          center: ["50%", "92%"],
          pointer: {
            show: true,
            length: "62%",
            width: 4,
            itemStyle: { color: "#475569" },
          },
          anchor: {
            show: true,
            showAbove: true,
            size: 6,
            itemStyle: { color: "#475569" },
          },
          progress: { show: true, width: 9, itemStyle: { color } },
          axisLine: { lineStyle: { width: 9, color: [[1, "#e8edf5"]] } },
          splitLine: { show: false },
          axisTick: { show: false },
          axisLabel: { show: false },
          title: { show: false },
          detail: {
            valueAnimation: true,
            offsetCenter: [0, "-34%"],
            fontSize: Math.max(13, Math.round(height * 0.17)),
            fontWeight: 700,
            color: LABEL_COLOR,
            formatter: "{value}%",
          },
          data: [{ value }],
        },
      ],
    }),
    [value, width, height, color],
  );
  const ref = useEChart(option);
  return (
    <div
      ref={ref}
      className="util-half"
      style={{ width, height }}
      role="img"
      aria-label={`Tổng OEE ${value}%`}
    />
  );
}

export type FinanceDatum = {
  label: string;
  revenue: number;
  expense: number;
  profit: number;
};

function shortVnd(value: number) {
  if (Math.abs(value) >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} tỷ`;
  }
  if (Math.abs(value) >= 1_000_000) return `${Math.round(value / 1_000_000).toLocaleString("vi-VN")} tr`;
  return value.toLocaleString("vi-VN");
}

export function FinanceBars({ data, height = 270 }: { data: FinanceDatum[]; height?: number }) {
  const option = useMemo<EChartsCoreOption>(
    () => ({
      animation: true,
      animationDuration: 650,
      animationEasing: "cubicOut",
      grid: { left: 58, right: 14, top: 16, bottom: 28 },
      tooltip: {
        ...TOOLTIP,
        trigger: "axis",
        axisPointer: { type: "shadow", shadowStyle: { color: "rgba(31, 42, 55, 0.04)" } },
        formatter: (items: { dataIndex: number }[]) => {
          const d = data[items[0]?.dataIndex ?? 0];
          if (!d) return "";
          const fmt = (n: number) => `${Math.round(n).toLocaleString("vi-VN")} đ`;
          const margin = d.revenue ? Math.round((d.profit / d.revenue) * 100) : 0;
          return `<div class="chart-tip acc-tip"><span>${esc(d.label)}</span><div><em><i style="background:#2563eb"></i>Doanh thu</em><b class="tabular">${esc(fmt(d.revenue))}</b></div><div><em><i style="background:#f59e0b"></i>Chi phí</em><b class="tabular">${esc(fmt(d.expense))}</b></div><div><em><i style="background:#16a34a"></i>Lợi nhuận</em><b class="tabular">${esc(fmt(d.profit))}</b></div><small>Biên lợi nhuận sau thuế ${margin}% doanh thu</small></div>`;
        },
      },
      xAxis: {
        type: "category",
        data: data.map((d) => d.label),
        axisLine: { lineStyle: { color: "#e5e7eb" } },
        axisTick: { show: false },
        axisLabel: { color: "#6b7280", fontSize: 10, interval: 0 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#f1f2f4" } },
        axisLabel: {
          color: "#9ca3af",
          fontSize: 11,
          formatter: (value: number) => shortVnd(value),
        },
      },
      series: [
        {
          name: "Doanh thu",
          type: "bar",
          barMaxWidth: 20,
          barGap: "20%",
          itemStyle: { color: "#2563eb", borderRadius: [4, 4, 0, 0] },
          data: data.map((d) => d.revenue),
        },
        {
          name: "Chi phí",
          type: "bar",
          barMaxWidth: 20,
          itemStyle: { color: "#f59e0b", borderRadius: [4, 4, 0, 0] },
          data: data.map((d) => d.expense),
        },
        {
          name: "Lợi nhuận",
          type: "bar",
          barMaxWidth: 20,
          itemStyle: { color: "#16a34a", borderRadius: [4, 4, 0, 0] },
          data: data.map((d) => Math.max(0, d.profit)),
        },
      ],
    }),
    [data],
  );
  const ref = useEChart(option);
  return (
    <div className="chart-box">
      <div ref={ref} className="chart-el" style={{ height }} />
    </div>
  );
}

export function UtilizationRing({
  value,
  size = 92,
  color = CHART_PRIMARY,
}: {
  value: number;
  size?: number;
  color?: string;
}) {
  const option = useMemo<EChartsCoreOption>(
    () => ({
      animation: true,
      animationDuration: 700,
      animationEasing: "cubicOut",
      series: [
        {
          type: "gauge",
          startAngle: 90,
          endAngle: -270,
          min: 0,
          max: 100,
          radius: "94%",
          center: ["50%", "50%"],
          pointer: { show: false },
          progress: { show: true, roundCap: true, width: 8, itemStyle: { color } },
          axisLine: { roundCap: true, lineStyle: { width: 8, color: [[1, "#e8edf5"]] } },
          splitLine: { show: false },
          axisTick: { show: false },
          axisLabel: { show: false },
          anchor: { show: false },
          title: { show: false },
          detail: {
            valueAnimation: true,
            offsetCenter: [0, "0%"],
            fontSize: Math.max(13, Math.round(size * 0.17)),
            fontWeight: 700,
            color: LABEL_COLOR,
            formatter: "{value}%",
          },
          data: [{ value }],
        },
      ],
    }),
    [value, size, color],
  );
  const ref = useEChart(option);
  return (
    <div
      ref={ref}
      className="util-ring"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`OEE ${value}%`}
    />
  );
}
