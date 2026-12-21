"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { MoreHorizontal } from "lucide-react";
import type { Tone } from "@/lib/types";
import { CHART_PRIMARY, Sparkline } from "./charts";

const SPARK_COLOR: Record<Tone, string> = {
  info: CHART_PRIMARY,
  danger: "#dc2626",
  success: "#16a34a",
  warning: "#d97706",
  neutral: "#94a3b8",
};

export function fmtDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

export function PageHeader({
  title,
  desc,
  actions,
  detail,
}: {
  title?: React.ReactNode;
  desc?: string;
  actions?: React.ReactNode;
  detail?: boolean;
}) {
  if (!desc && !actions && !detail) return null;
  return (
    <header className="page-head">
      <div>
        {detail && title ? <h2>{title}</h2> : null}
        {desc ? <p>{desc}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  );
}

export function KpiStrip({
  items,
}: {
  items: {
    label: string;
    value: React.ReactNode;
    hint?: string;
    pill?: string;
    tone?: Tone;
    trend?: number[];
    onClick?: () => void;
  }[];
}) {
  return (
    <div className="kpi-row">
      {items.map((item) => (
        <KpiCard key={item.label} {...item} />
      ))}
    </div>
  );
}

export function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="panel-h">
      <h2>{title}</h2>
      {action}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  pill,
  tone,
  trend,
  onClick,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  pill?: string;
  tone?: Tone;
  trend?: number[];
  onClick?: () => void;
}) {
  return (
    <article
      className={`kpi-card${trend ? " has-spark" : ""}${onClick ? " clickable" : ""}`}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (!onClick) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <header>
        <span>{label}</span>
        {onClick ? (
          <span className="kpi-more" aria-hidden>
            <MoreHorizontal size={16} />
          </span>
        ) : null}
      </header>
      <div className="kpi-main">
        <strong className="tabular">{value}</strong>
        {trend ? <Sparkline data={trend} color={SPARK_COLOR[tone ?? "info"]} /> : null}
      </div>
      <footer>
        <span>{hint}</span>
        {pill ? <em className={tone ?? "info"}>{pill}</em> : null}
      </footer>
    </article>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <div className="empty-state">{children}</div>;
}

export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-backdrop" />
        <Dialog.Content className="dialog">
          <Dialog.Title asChild>
            <h2>{title}</h2>
          </Dialog.Title>
          <Dialog.Description asChild>
            <p>{body}</p>
          </Dialog.Description>
          <div className="dialog-actions">
            <Dialog.Close asChild>
              <button type="button" className="btn">
                Hủy
              </button>
            </Dialog.Close>
            <button type="button" className="btn btn-primary" onClick={onConfirm}>
              {confirmLabel}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function NoticeItem({
  title,
  meta,
  time,
  tone,
}: {
  title: string;
  meta: string;
  time: string;
  tone: Tone;
}) {
  return (
    <li>
      <span className={`dot ${tone}`} />
      <div>
        <div>{title}</div>
        <div style={{ color: "var(--erp-muted)", fontSize: "0.75rem" }}>{meta}</div>
      </div>
      <span className="tabular">{time}</span>
    </li>
  );
}

export function MiniTable({
  cols,
  rows,
  empty = "Chưa có dữ liệu liên kết.",
  align,
}: {
  cols: string[];
  rows: React.ReactNode[][];
  empty?: string;
  align?: ("left" | "center" | "right")[];
}) {
  if (rows.length === 0) return <div className="detail-empty">{empty}</div>;
  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            {cols.map((c, i) => (
              <th key={c} className={align?.[i] === "right" ? "num" : align?.[i] === "center" ? "cell-center" : undefined}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, j) => {
                const numeric = align?.[j] === "right" || (align?.[j] === undefined && typeof cell === "number");
                return (
                  <td key={j} className={numeric ? "num tabular" : align?.[j] === "center" ? "cell-center" : undefined}>
                    {cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
