"use client";

import { Bell, ChevronDown, ChevronRight, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { NavGlyph } from "./icons";
import { NoticeItem } from "./ui";
import { findNavLabel, navForRole } from "@/lib/nav";
import { go } from "@/lib/hash";
import { roleById } from "@/lib/roles";
import { customers, lots, notices, orders, productName, products } from "@/lib/seed";
import type { NavGroup, RoleId } from "@/lib/types";

const SIDEBAR_KEY = "erp-daiaau-sidebar";

function pathOf(hash: string) {
  return hash.replace(/^#/, "") || "/";
}

function pathMatches(path: string, hrefPath: string) {
  return path === hrefPath || (hrefPath !== "/" && path.startsWith(hrefPath + "/"));
}

function itemActive(path: string, href: string, allHrefs: string[]) {
  const hrefPath = href.replace(/^#/, "") || "/";
  if (!pathMatches(path, hrefPath)) return false;
  return !allHrefs.some((other) => other !== hrefPath && other.length > hrefPath.length && pathMatches(path, other));
}

export function Shell({
  role,
  hash,
  onLogout,
  children,
}: {
  role: RoleId;
  hash: string;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [q, setQ] = useState("");
  const [notifyOpen, setNotifyOpen] = useState(false);
  const groups = useMemo(() => navForRole(role), [role]);
  const allHrefs = useMemo(
    () => groups.flatMap((g) => g.items.map((item) => item.href.replace(/^#/, "") || "/")),
    [groups],
  );
  const crumb = findNavLabel(hash);
  const path = pathOf(hash);
  const roleMeta = roleById(role);
  const mainGroups = groups.filter((g) => g.id !== "quan-tri");
  const other = groups.find((g) => g.id === "quan-tri");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setCollapsed(window.localStorage.getItem(SIDEBAR_KEY) === "1");
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!notifyOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNotifyOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [notifyOpen]);

  useEffect(() => {
    const active = groups
      .filter((g) => g.items.some((item) => itemActive(path, item.href, allHrefs)))
      .map((g) => g.id);
    if (active.length === 0) return;
    setExpanded((prev) => {
      if (active.every((id) => prev[id])) return prev;
      return { ...prev, ...Object.fromEntries(active.map((id) => [id, true])) };
    });
  }, [path, groups, allHrefs]);

  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    const out: { label: string; href: string }[] = [];
    for (const o of orders) {
      const itemProducts = (o.items ?? []).map((it) => `${it.productId} ${productName(it.productId)}`).join(" ");
      const hay = `${o.id} ${o.productId} ${itemProducts}`.toLowerCase();
      if (hay.includes(s)) {
        out.push({ label: `${o.id} · ${o.stage}`, href: `#/don-hang/${o.id}` });
      }
    }
    for (const p of products) {
      if (p.id.toLowerCase().includes(s) || p.name.toLowerCase().includes(s)) {
        out.push({ label: `${p.id} · ${p.name}`, href: `#/mat-hang/${p.id}` });
      }
    }
    for (const c of customers) {
      if (c.name.toLowerCase().includes(s) || c.id.toLowerCase().includes(s)) {
        out.push({ label: `${c.id} · ${c.name}`, href: `#/khach-hang/${c.id}` });
      }
    }
    for (const l of lots) {
      if (l.id.toLowerCase().includes(s)) {
        out.push({ label: `${l.id} · ${l.sku}`, href: `#/kho/lo` });
      }
    }
    return out.slice(0, 8);
  }, [q]);

  function toggleCollapsed() {
    setCollapsed((v) => {
      const next = !v;
      window.localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
      return next;
    });
  }

  function goItem(href: string) {
    go(href);
    setOpen(false);
    setNotifyOpen(false);
  }

  function renderGroup(g: NavGroup, nested: boolean) {
    if (!nested || g.items.length === 1) {
      return g.items.map((item) => (
        <button
          key={item.href}
          type="button"
          className={`nav-link${itemActive(path, item.href, allHrefs) ? " active" : ""}`}
          title={item.label}
          onClick={() => goItem(item.href)}
        >
          <NavGlyph name={item.icon} />
          <span className="nav-text">{item.label}</span>
        </button>
      ));
    }
    const groupActive = g.items.some((item) => itemActive(path, item.href, allHrefs));
    const isOpen = expanded[g.id] ?? groupActive;
    return (
      <div key={g.id} className={`nav-group${groupActive ? " has-active" : ""}`}>
        <button
          type="button"
          className={`nav-parent${groupActive ? " active" : ""}`}
          title={g.label}
          onClick={() => {
            if (collapsed) {
              goItem(g.items[0].href);
              return;
            }
            setExpanded((s) => ({ ...s, [g.id]: !isOpen }));
          }}
        >
          <NavGlyph name={g.items[0].icon} />
          <span className="nav-text">{g.label}</span>
          <span className="nav-caret">{isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</span>
        </button>
        {isOpen && !collapsed ? (
          <div className="nav-sub">
            {g.items.map((item) => {
              const active = itemActive(path, item.href, allHrefs);
              return (
                <button
                  key={item.href}
                  type="button"
                  className={`nav-link${active ? " active" : groupActive ? " sibling" : ""}`}
                  onClick={() => goItem(item.href)}
                >
                  <span className="nav-text">{item.label}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className={`shell${collapsed ? " collapsed" : ""}`}>
      {open ? <div className="sidebar-backdrop" onClick={() => setOpen(false)} aria-hidden /> : null}
      <aside id="app-sidebar" className={`sidebar${open ? " open" : ""}`}>
        <div className="brand">
          <span className="brand-logo">
            <Image src="/brand/dai-aau-logo.png" alt="Đại Á Âu" width={160} height={111} priority />
          </span>
          <div className="brand-copy">
            <strong>Đại Á Âu</strong>
            <span>Điều hành nhà máy bao bì</span>
          </div>
        </div>
        <nav className="nav-scroll">
          <div className="nav-label">NGHIỆP VỤ</div>
          {mainGroups.map((g) =>
            g.id === "tong-quan" ? <div key={g.id}>{renderGroup(g, false)}</div> : <div key={g.id}>{renderGroup(g, true)}</div>,
          )}
          {other ? (
            <>
              <div className="nav-label">HỆ THỐNG</div>
              {renderGroup(other, true)}
            </>
          ) : null}
        </nav>
        <div className="sidebar-foot">
          <button
            type="button"
            className="btn collapse-btn"
            onClick={toggleCollapsed}
            style={{ width: "100%", justifyContent: "center" }}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            <span className="nav-text">{collapsed ? "Mở rộng" : "Thu gọn"}</span>
          </button>
          <div className="profile-card">
            <div className="avatar" aria-hidden>
              {roleMeta.label.slice(0, 1)}
            </div>
            <div className="profile-copy">
              <strong>{roleMeta.label}</strong>
              <span>Vai trò đăng nhập</span>
            </div>
          </div>
          <button type="button" className="btn logout-btn" onClick={onLogout} title="Đăng xuất">
            <LogOut size={15} aria-hidden />
            <span className="nav-text">Đăng xuất</span>
          </button>
          <div className="license-badge" title="Licensed Dolphin Software — cấp phép cho Đại Á Âu">
            <span className="dolphin-logo">
              <Image src="/brand/dolphin-logo.png" alt="Dolphin Software" width={64} height={64} />
            </span>
            <div className="license-copy">
              <strong>Licensed Dolphin Software</strong>
              <span>Cấp phép cho Đại Á Âu</span>
            </div>
          </div>
        </div>
      </aside>
      <div className="main">
        <header className="header">
          <button
            type="button"
            className="icon-btn menu-btn"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Đóng menu" : "Mở menu"}
            aria-controls="app-sidebar"
            aria-expanded={open}
          >
            <Menu size={18} />
          </button>
          <div className="header-title">
            <h1>{crumb.label}</h1>
            <p>
              {crumb.group} › {crumb.label}
            </p>
          </div>
          <div className="header-spacer" />
          <span className="license-chip" title="Licensed Dolphin Software">
            <span className="dolphin-logo sm">
              <Image src="/brand/dolphin-logo.png" alt="" width={36} height={36} />
            </span>
            <span>
              Licensed <b>Dolphin Software</b>
            </span>
          </span>
          <div className="search-wrap">
            <Search className="search-icon" size={15} />
            <input
              className="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm PO, mã hàng, mã lô, tên khách"
              aria-label="Tìm nhanh"
            />
            {hits.length > 0 ? (
              <div className="search-hits">
                {hits.map((h) => (
                  <button
                    key={h.href + h.label}
                    type="button"
                    onClick={() => {
                      go(h.href);
                      setQ("");
                    }}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <button type="button" className="icon-btn" aria-label="Thông báo" onClick={() => setNotifyOpen((v) => !v)}>
            <Bell size={17} />
            {notices.length > 0 ? <span className="notify-dot" /> : null}
          </button>
        </header>
        {notifyOpen ? (
          <>
            <div className="popover-backdrop" onClick={() => setNotifyOpen(false)} aria-hidden />
            <div className="popover">
            <h3>Thông báo</h3>
            <ul className="timeline">
              {notices.map((n) => (
                <NoticeItem key={n.id} title={n.title} meta={n.dept} time={n.time} tone={n.tone} />
              ))}
            </ul>
            <div style={{ padding: "0.6rem 0.9rem 0.8rem" }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  go("#/thong-bao");
                  setNotifyOpen(false);
                }}
              >
                Xem tất cả thông báo
              </button>
            </div>
          </div>
          </>
        ) : null}
        <div className="content">{children}</div>
      </div>
    </div>
  );
}

export function roleHome(role: RoleId) {
  return roleById(role).home;
}
