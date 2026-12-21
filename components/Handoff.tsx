"use client";

import { ArrowRight, CheckCircle2, History, UserRound } from "lucide-react";
import { go } from "@/lib/hash";
import { handoffForPo, historyForPo } from "@/lib/handoff";
import { Badge } from "./Badge";

export function HandoffCard({ po, showHistory = true }: { po: string; showHistory?: boolean }) {
  const info = handoffForPo(po);
  if (!info) return null;
  const history = showHistory ? historyForPo(po).slice(0, 4) : [];
  return (
    <section className="handoff-card" aria-label={`Bàn giao và bước tiếp theo cho ${po}`}>
      <div className="handoff-head">
        <div>
          <span className="handoff-eyebrow">Bàn giao &amp; bước tiếp theo</span>
          <h3>{info.stepName}</h3>
        </div>
        <Badge tone={info.tone}>{info.state}</Badge>
      </div>
      <div className="handoff-grid">
        <div className="handoff-cell">
          <span className="handoff-label">
            <UserRound size={13} aria-hidden /> Bộ phận phụ trách
          </span>
          <p>{info.owner}</p>
        </div>
        <div className="handoff-cell">
          <span className="handoff-label">Việc cần làm tiếp theo</span>
          <p>{info.nextAction}</p>
          {info.nextHref ? (
            <button type="button" className="btn btn-sm" onClick={() => go(info.nextHref!)}>
              {info.ctaLabel ?? "Mở bước tiếp theo"}
              <ArrowRight size={13} aria-hidden />
            </button>
          ) : null}
        </div>
        <div className="handoff-cell">
          <span className="handoff-label">Điều kiện chuyển bước</span>
          <p>{info.condition}</p>
        </div>
        <div className={`handoff-cell${info.blocker ? ` alert ${info.blockerTone ?? "warning"}` : ""}`}>
          <span className="handoff-label">
            {info.blocker ? "Lý do chưa chuyển bước / vướng mắc" : "Vướng mắc"}
          </span>
          {info.blocker ? (
            <>
              <p>{info.blocker}</p>
              {info.blockerHref ? (
                <button type="button" className="btn btn-sm" onClick={() => go(info.blockerHref!)}>
                  {info.blockerLabel ?? "Mở xử lý"}
                </button>
              ) : null}
            </>
          ) : (
            <p className="handoff-ok">
              <CheckCircle2 size={13} aria-hidden /> Không có vướng mắc.
            </p>
          )}
        </div>
      </div>
      {showHistory ? (
        <div className="handoff-history">
          <span className="handoff-label">
            <History size={13} aria-hidden /> Lịch sử thay đổi gần nhất
          </span>
          {history.length > 0 ? (
            <ul>
              {history.map((l) => (
                <li key={l.id}>
                  <span className="tabular">{l.time}</span> · <b>{l.user}</b> · {l.action}{" "}
                  <span className="handoff-target">({l.target})</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="handoff-empty">Chưa có bản ghi nhật ký cho PO này trong dữ liệu demo.</p>
          )}
        </div>
      ) : null}
    </section>
  );
}
