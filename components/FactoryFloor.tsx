"use client";

import { useMemo, useState } from "react";
import { ConfirmDialog } from "./ui";
import { SearchSelect } from "./SearchSelect";
import { go } from "@/lib/hash";
import {
  STAGE_LABEL,
  machineName,
  machineParamPlaceholders,
  machines,
  productName,
  workOrders,
} from "@/lib/seed";
import type { RoleId } from "@/lib/types";

function parseKg(raw: string): number | null {
  const s = raw.trim().replace(/\s/g, "");
  if (!s) return null;
  let normalized: string;
  if (s.includes(",")) normalized = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) normalized = s.replace(/\./g, "");
  else normalized = s;
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  return Number(normalized);
}

function fmtKg(n: number) {
  return n.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
}

export function FactoryFloor({ role }: { role: RoleId }) {
  const running = workOrders.filter((w) => w.status === "Đang thực hiện" || w.status === "Chờ");
  const [lsxId, setLsxId] = useState(running[0]?.id ?? workOrders[0].id);
  const wo = workOrders.find((w) => w.id === lsxId) ?? workOrders[0];
  const stageMachines = machines.filter((m) => m.stage === wo.stage);
  const [machine, setMachine] = useState(wo.machine);
  const [qty, setQty] = useState(String(wo.actualKg || 0));
  const [scrap, setScrap] = useState("0");
  const [returned, setReturned] = useState("0");
  const [waste, setWaste] = useState("0");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [confirmDone, setConfirmDone] = useState(false);

  const inherited = useMemo(
    () => ({
      po: wo.po,
      product: `${wo.productId} · ${productName(wo.productId)}`,
      stage: STAGE_LABEL[wo.stage],
      shift: wo.shift,
    }),
    [wo],
  );

  const parsed = {
    qty: parseKg(qty),
    scrap: parseKg(scrap),
    returned: parseKg(returned),
    waste: parseKg(waste),
  };
  const valid =
    parsed.qty !== null && parsed.scrap !== null && parsed.returned !== null && parsed.waste !== null;
  const totalOutput = valid
    ? (parsed.qty as number) + (parsed.scrap as number) + (parsed.returned as number) + (parsed.waste as number)
    : null;

  function setField(name: "qty" | "scrap" | "returned" | "waste", value: string, setter: (v: string) => void) {
    setter(value);
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const copy = { ...prev };
      delete copy[name];
      return copy;
    });
  }

  function validate() {
    const next: Record<string, string> = {};
    const map: Record<string, [string, string]> = {
      qty: ["qty", "Sản lượng đạt"],
      scrap: ["scrap", "Phế phẩm"],
      returned: ["returned", "Trả về công đoạn trước"],
      waste: ["waste", "Hao hụt"],
    };
    for (const [key, [, label]] of Object.entries(map)) {
      const val = String({ qty, scrap, returned, waste }[key] ?? "").trim();
      if (!val) {
        next[key] = `Vui lòng nhập ${label.toLowerCase()} (kg).`;
      } else if (parseKg(val) === null) {
        next[key] = `${label}: nhập số kg hợp lệ (không âm).`;
      }
    }
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) {
      requestAnimationFrame(() => document.getElementById(`factory-${first}`)?.focus());
      return false;
    }
    return true;
  }

  function save(done: boolean) {
    if (saving) return;
    if (!validate()) return;
    setSaving(true);
    setToast(
      done
        ? `Đã ghi nhận hoàn thành ${wo.id} (minh họa, chưa lưu server).`
        : `Đã lưu sản lượng ${wo.id}: tổng xuất SX ${fmtKg(totalOutput ?? 0)} kg (minh họa).`,
    );
    window.setTimeout(() => {
      setToast("");
      setSaving(false);
    }, 1600);
  }

  function fieldError(name: string) {
    if (!errors[name]) return null;
    return (
      <div className="field-error" id={`factory-${name}-error`} role="alert">
        {errors[name]}
      </div>
    );
  }

  return (
    <div className="factory">
      <div className="factory-top">
        <div>
          <div style={{ fontSize: "0.75rem", opacity: 0.8 }}>BÁO CÁO SẢN XUẤT</div>
          <strong>Xưởng · một việc / một màn hình</strong>
        </div>
        <div className="factory-top-actions">
          <button type="button" className="btn" onClick={() => go("#/thong-bao")}>
            Thông báo
          </button>
          <button type="button" className="btn" onClick={() => go("#/viec")}>
            Việc cần làm
          </button>
          {role !== "xuong" ? (
            <button type="button" className="btn" onClick={() => go("#/")}>
              Về quản trị
            </button>
          ) : (
            <button
              type="button"
              className="btn"
              onClick={() => {
                window.localStorage.removeItem("erp-daiaau-role");
                window.location.reload();
              }}
            >
              Đăng xuất
            </button>
          )}
        </div>
      </div>
      <div className="factory-body">
        <div className="factory-card">
          <h2>LỆNH SẢN XUẤT</h2>
          <SearchSelect
            className="sselect-big"
            value={lsxId}
            ariaLabel="Lệnh sản xuất"
            options={workOrders.map((w) => ({ value: w.id, label: `${w.id} · ${w.po} · ${STAGE_LABEL[w.stage]}` }))}
            onChange={(next) => {
              const picked = workOrders.find((w) => w.id === next);
              setLsxId(next);
              if (picked) {
                setMachine(picked.machine);
                setQty(String(picked.actualKg || 0));
              }
              setScrap("0");
              setReturned("0");
              setWaste("0");
              setErrors({});
            }}
          />
          <div className="big tabular" style={{ marginTop: "0.6rem" }}>
            {wo.id}
          </div>
          <div>
            {inherited.po} · {inherited.product} · Công đoạn {inherited.stage}
          </div>
        </div>
        <div className="factory-card">
          <h2>MÁY SẢN XUẤT</h2>
          <SearchSelect
            className="sselect-big"
            value={machine}
            ariaLabel="Máy sản xuất"
            options={stageMachines.map((m) => ({ value: m.id, label: m.name }))}
            onChange={setMachine}
          />
          <p>
            Ca làm việc: <b>{inherited.shift}</b>
          </p>
        </div>
        <div className="factory-card">
          <h2>SẢN LƯỢNG THỰC TẾ (KG)</h2>
          <p className="factory-balance-note">
            Xuất SX = Đạt + Phế phẩm + Trả về + Hao hụt
          </p>
          <div className="factory-qty-grid">
            <label className="factory-field">
              Sản lượng đạt (kg)
              <input
                id="factory-qty"
                className={`qty-input tabular${errors.qty ? " has-error" : ""}`}
                value={qty}
                onChange={(e) => setField("qty", e.target.value, setQty)}
                inputMode="decimal"
                aria-invalid={errors.qty ? true : undefined}
                aria-describedby={errors.qty ? "factory-qty-error" : undefined}
              />
              {fieldError("qty")}
            </label>
            <label className="factory-field">
              Phế phẩm (kg)
              <input
                id="factory-scrap"
                className={`qty-input tabular${errors.scrap ? " has-error" : ""}`}
                value={scrap}
                onChange={(e) => setField("scrap", e.target.value, setScrap)}
                inputMode="decimal"
                aria-invalid={errors.scrap ? true : undefined}
                aria-describedby={errors.scrap ? "factory-scrap-error" : undefined}
              />
              {fieldError("scrap")}
            </label>
            <label className="factory-field">
              Trả về công đoạn trước (kg)
              <input
                id="factory-returned"
                className={`qty-input tabular${errors.returned ? " has-error" : ""}`}
                value={returned}
                onChange={(e) => setField("returned", e.target.value, setReturned)}
                inputMode="decimal"
                aria-invalid={errors.returned ? true : undefined}
                aria-describedby={errors.returned ? "factory-returned-error" : undefined}
              />
              {fieldError("returned")}
            </label>
            <label className="factory-field">
              Hao hụt (kg)
              <input
                id="factory-waste"
                className={`qty-input tabular${errors.waste ? " has-error" : ""}`}
                value={waste}
                onChange={(e) => setField("waste", e.target.value, setWaste)}
                inputMode="decimal"
                aria-invalid={errors.waste ? true : undefined}
                aria-describedby={errors.waste ? "factory-waste-error" : undefined}
              />
              {fieldError("waste")}
            </label>
          </div>
          <div className="factory-total tabular" aria-live="polite">
            <span>Tổng xuất SX dự kiến</span>
            <strong>{totalOutput !== null ? `${fmtKg(totalOutput)} kg` : "—"}</strong>
          </div>
        </div>
        <div className="factory-card">
          <h2>THÔNG SỐ MÁY THEO CẤU HÌNH</h2>
          <p className="note" style={{ margin: "0 0 0.7rem" }}>
            Thông số vận hành theo cấu hình mặt hàng – công đoạn – máy.
          </p>
          {machineParamPlaceholders.map((p) => (
            <div key={p.key} style={{ display: "flex", justifyContent: "space-between", padding: "0.45rem 0", borderBottom: "1px solid var(--erp-border)" }}>
              <span>
                {p.key}
                <div style={{ color: "var(--erp-muted)", fontSize: "0.75rem" }}>{p.source}</div>
              </span>
              <b>{p.value}</b>
            </div>
          ))}
          <p style={{ color: "var(--erp-muted)" }}>Máy đang chọn: {machineName(machine)}</p>
        </div>
        <div className="factory-actions">
          <button type="button" onClick={() => save(false)} disabled={saving}>
            {saving ? "Đang lưu…" : "Lưu sản lượng"}
          </button>
          <button type="button" className="btn-primary" onClick={() => setConfirmDone(true)} disabled={saving}>
            Xác nhận hoàn thành
          </button>
        </div>
      </div>
      {confirmDone ? (
        <ConfirmDialog
          title="Hoàn thành lệnh sản xuất"
          body={`Xác nhận hoàn thành ${wo.id}? Đạt ${qty} kg · Phế phẩm ${scrap} kg · Trả về ${returned} kg · Hao hụt ${waste} kg · Tổng xuất SX ${totalOutput !== null ? fmtKg(totalOutput) : "—"} kg. Demo chỉ ghi nhận trên màn hình.`}
          confirmLabel="Xác nhận hoàn thành"
          onCancel={() => setConfirmDone(false)}
          onConfirm={() => {
            setConfirmDone(false);
            save(true);
          }}
        />
      ) : null}
      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  );
}
