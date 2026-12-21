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

export function FactoryFloor({ role }: { role: RoleId }) {
  const running = workOrders.filter((w) => w.status === "Đang thực hiện" || w.status === "Chờ");
  const [lsxId, setLsxId] = useState(running[0]?.id ?? workOrders[0].id);
  const wo = workOrders.find((w) => w.id === lsxId) ?? workOrders[0];
  const stageMachines = machines.filter((m) => m.stage === wo.stage);
  const [machine, setMachine] = useState(wo.machine);
  const [qty, setQty] = useState(String(wo.actualKg || 0));
  const [scrap, setScrap] = useState("0");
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

  function save(done: boolean) {
    setToast(done ? `Đã ghi nhận hoàn thành ${wo.id} (minh họa, chưa lưu server).` : `Đã lưu sản lượng ${qty} kg cho ${wo.id} (minh họa).`);
    window.setTimeout(() => setToast(""), 2800);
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
          <input className="qty-input tabular" value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" />
          <label style={{ display: "block", marginTop: "0.7rem" }}>
            Phế phẩm / hao hụt (kg)
            <input
              className="qty-input tabular"
              style={{ height: "3.2rem", fontSize: "1.4rem", marginTop: "0.3rem" }}
              value={scrap}
              onChange={(e) => setScrap(e.target.value)}
            />
          </label>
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
          <button type="button" onClick={() => save(false)}>
            Lưu sản lượng
          </button>
          <button type="button" className="btn-primary" onClick={() => setConfirmDone(true)}>
            Xác nhận hoàn thành
          </button>
        </div>
      </div>
      {confirmDone ? (
        <ConfirmDialog
          title="Hoàn thành lệnh sản xuất"
          body={`Xác nhận hoàn thành ${wo.id} với sản lượng ${qty} kg và hao hụt ${scrap} kg? Demo chỉ ghi nhận trên màn hình.`}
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
