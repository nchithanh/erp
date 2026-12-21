"use client";

import { CheckCircle2, LogIn } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { ROLES } from "@/lib/roles";
import type { RoleId } from "@/lib/types";

type DemoRole = (typeof ROLES)[number];

export function LoginPage({ onLogin }: { onLogin: (r: RoleId) => void }) {
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<RoleId | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!account.trim() || !password) {
      setError("Nhập tài khoản và mật khẩu, hoặc chọn tài khoản test trong checklist.");
      return;
    }
    const match = ROLES.find(
      (r) => r.demo.username.toLowerCase() === account.trim().toLowerCase() && r.demo.password === password,
    );
    if (!match) {
      setError("Sai tài khoản hoặc mật khẩu demo. Bấm một dòng trong checklist để điền nhanh.");
      return;
    }
    setError("");
    onLogin(match.id);
  }

  function fill(role: DemoRole) {
    setAccount(role.demo.username);
    setPassword(role.demo.password);
    setSelected(role.id);
    setError("");
  }

  return (
    <div className="login-gate">
      <div className="login-shell">
        <section className="login-hero">
          <div className="login-brand">
            <Image src="/brand/dai-aau-logo.png" alt="Đại Á Âu" width={160} height={111} priority />
            <div>
              <span className="record-eyebrow">Hệ thống điều hành sản xuất</span>
              <h1>Đại Á Âu ERP</h1>
              <p>Nhà máy bao bì nhựa · Kinh doanh → Thiết kế → Nhập liệu → Kế hoạch → Xưởng → QC → Kho → Giao hàng.</p>
            </div>
          </div>
          <ul className="login-points">
            <li>Mỗi bộ phận thấy đúng menu và việc cần xử lý.</li>
            <li>Theo dõi PO, lệnh sản xuất, kho lô, QC và truy xuất.</li>
            <li>Dữ liệu trên màn hình là dữ liệu minh họa.</li>
          </ul>
          <div className="login-license">
            <span className="dolphin-logo sm">
              <Image src="/brand/dolphin-logo.png" alt="" width={36} height={36} priority />
            </span>
            <span>
              <b>Licensed Dolphin Software</b> · Cấp phép cho Công ty TNHH Đại Á Âu
            </span>
          </div>
        </section>
        <section className="login-card">
          <span className="record-eyebrow">Đăng nhập</span>
          <h2>Đăng nhập hệ thống</h2>
          <form className="login-form" onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="login-account">Tài khoản</label>
              <input
                id="login-account"
                value={account}
                onChange={(e) => {
                  setAccount(e.target.value);
                  if (error) setError("");
                }}
                placeholder="ceo@daiaau.vn"
                autoComplete="username"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "login-error" : undefined}
              />
            </div>
            <div className="field">
              <label htmlFor="login-password">Mật khẩu</label>
              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError("");
                }}
                placeholder="demo123"
                autoComplete="current-password"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "login-error" : undefined}
              />
            </div>
            {error ? (
              <p className="login-error" id="login-error" role="alert">
                {error}
              </p>
            ) : null}
            <button type="submit" className="btn-primary login-submit">
              <LogIn size={16} aria-hidden /> Đăng nhập
            </button>
          </form>
          <div className="login-demo">
            <div className="login-demo-head">
              <div>
                <strong>Tài khoản test theo vai trò</strong>
                <span>Checklist tạm thời — bấm dòng để điền, hoặc đăng nhập nhanh.</span>
              </div>
              <span className="chip">Demo</span>
            </div>
            <ul className="login-checklist">
              {ROLES.map((r) => (
                <li key={r.id} className={selected === r.id ? "on" : ""}>
                  <button type="button" className="login-check-main" onClick={() => fill(r)}>
                    <span className="login-check-icon" aria-hidden>
                      {selected === r.id ? <CheckCircle2 size={16} /> : <span className="login-dot" />}
                    </span>
                    <span className="login-check-copy">
                      <b>{r.label}</b>
                      <em>
                        {r.demo.username} · {r.demo.password}
                      </em>
                    </span>
                  </button>
                  <button type="button" className="login-quick" onClick={() => onLogin(r.id)}>
                    Vào ngay
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
