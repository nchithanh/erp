"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type SearchSelectOption = string | { value: string; label: string };

function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function SearchSelect({
  value,
  onChange,
  options,
  placeholder = "Chọn…",
  ariaLabel,
  id,
  name,
  className = "",
  disabled,
  invalid,
  describedBy,
  required,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SearchSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  id?: string;
  name?: string;
  className?: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  required?: boolean;
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{
    left: number;
    width: number;
    top?: number;
    bottom?: number;
    maxList: number;
    dialog: boolean;
  }>({
    left: 0,
    width: 240,
    top: 0,
    maxList: 224,
    dialog: false,
  });
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const normalized = useMemo(
    () =>
      options.map((o) => (typeof o === "string" ? { value: o, label: o } : o)),
    [options],
  );
  const selected = normalized.find((o) => o.value === value);

  const filtered = useMemo(() => {
    const needle = normalize(q);
    if (!needle) return normalized;
    return normalized.filter((o) => normalize(o.label).includes(needle) || normalize(o.value).includes(needle));
  }, [normalized, q]);

  function place() {
    const r = triggerRef.current?.getBoundingClientRect();
    if (!r) return;
    const dialog = wrapRef.current?.closest('[role="dialog"]') as HTMLElement | null;
    if (dialog) {
      const d = dialog.getBoundingClientRect();
      const width = Math.min(Math.max(r.width, 220), Math.max(180, d.width - 16));
      const left = Math.min(Math.max(4, r.left - d.left), Math.max(4, d.width - width - 4));
      const spaceBelow = d.bottom - r.bottom - 14;
      const spaceAbove = r.top - d.top - 14;
      const openUp = spaceBelow < 240 && spaceAbove > spaceBelow;
      const available = Math.max(140, openUp ? spaceAbove : spaceBelow);
      setPos({
        left,
        width,
        top: openUp ? undefined : r.bottom - d.top + 6,
        bottom: openUp ? d.bottom - r.top + 6 : undefined,
        maxList: Math.min(224, Math.max(96, available - 52)),
        dialog: true,
      });
      return;
    }
    const width = Math.max(r.width, 220);
    const left = Math.min(Math.max(8, r.left), Math.max(8, window.innerWidth - width - 8));
    const spaceBelow = window.innerHeight - r.bottom - 14;
    const spaceAbove = r.top - 14;
    const openUp = spaceBelow < 260 && spaceAbove > spaceBelow;
    const available = Math.max(140, openUp ? spaceAbove : spaceBelow);
    setPos({
      left,
      width,
      top: openUp ? undefined : r.bottom + 6,
      bottom: openUp ? window.innerHeight - r.top + 6 : undefined,
      maxList: Math.min(224, Math.max(96, available - 52)),
      dialog: false,
    });
  }

  function close(focusTrigger = false) {
    setOpen(false);
    setQ("");
    if (focusTrigger) window.setTimeout(() => triggerRef.current?.focus(), 0);
  }

  function show() {
    if (disabled) return;
    place();
    setQ("");
    const idx = normalized.findIndex((o) => o.value === value);
    setActive(idx >= 0 ? idx : 0);
    setOpen(true);
  }

  function choose(next: string) {
    onChange(next);
    close(true);
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (wrapRef.current?.contains(target) || popRef.current?.contains(target)) return;
      close();
    };
    const onResize = () => close();
    const onScroll = (e: Event) => {
      if (popRef.current?.contains(e.target as Node)) return;
      close();
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const focusInput = () => inputRef.current?.focus({ preventScroll: true });
    focusInput();
    const raf = window.requestAnimationFrame(focusInput);
    const timer = window.setTimeout(focusInput, 30);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [open]);

  const listId = `${uid}-list`;
  const inputId = `${uid}-search`;
  const dialogHost =
    open && pos.dialog && typeof document !== "undefined"
      ? (wrapRef.current?.closest('[role="dialog"]') as HTMLElement | null)
      : null;
  const portalTarget = dialogHost ?? (typeof document !== "undefined" ? document.body : null);

  return (
    <div ref={wrapRef} className={`sselect${open ? " open" : ""}${className ? ` ${className}` : ""}`}>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        name={name}
        className="sselect-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-required={required || undefined}
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            show();
          }
        }}
      >
        <span className={`sselect-value${selected ? "" : " placeholder"}`}>{selected ? selected.label : placeholder}</span>
        <ChevronDown size={15} className="sselect-chev" aria-hidden />
      </button>
      {open && portalTarget
        ? createPortal(
            <div
              ref={popRef}
              className="sselect-pop"
              style={{
                position: pos.dialog ? "absolute" : "fixed",
                left: pos.left,
                top: pos.top,
                bottom: pos.bottom,
                width: pos.width,
              }}
            >
              <div className="sselect-search">
                <Search size={14} aria-hidden />
                <input
                  ref={inputRef}
                  id={inputId}
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setActive(0);
                  }}
                  placeholder="Tìm…"
                  aria-label="Tìm trong danh sách"
                  aria-controls={listId}
                  role="combobox"
                  aria-expanded="true"
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setActive((i) => Math.min(filtered.length - 1, i + 1));
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setActive((i) => Math.max(0, i - 1));
                    } else if (e.key === "Enter") {
                      e.preventDefault();
                      const pick = filtered[active];
                      if (pick) choose(pick.value);
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      close(true);
                    }
                  }}
                />
              </div>
              <div className="sselect-list" id={listId} role="listbox" style={{ maxHeight: `${pos.maxList}px` }}>
                {filtered.length === 0 ? (
                  <div className="sselect-empty">Không có lựa chọn phù hợp.</div>
                ) : (
                  filtered.map((o, i) => (
                    <button
                      key={`${o.value}-${i}`}
                      type="button"
                      role="option"
                      aria-selected={o.value === value}
                      className={`sselect-option${o.value === value ? " on" : ""}${i === active ? " hl" : ""}`}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => choose(o.value)}
                    >
                      <span>{o.label}</span>
                      {o.value === value ? <Check size={14} aria-hidden /> : null}
                    </button>
                  ))
                )}
              </div>
            </div>,
            portalTarget,
          )
        : null}
    </div>
  );
}
