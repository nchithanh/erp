"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { CheckCircle2, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { SearchSelect, type SearchSelectOption } from "./SearchSelect";

export type ActionValues = Record<string, string>;

export type ActionField = {
  name: string;
  label: string;
  type?: "text" | "select" | "textarea" | "date";
  options?: SearchSelectOption[] | ((values: ActionValues) => SearchSelectOption[]);
  placeholder?: string | ((values: ActionValues) => string);
  defaultValue?: string;
  section?: string;
  required?: boolean;
  optional?: boolean;
  /** Field is optional in the base schema but conditionally required by `validate`. */
  conditional?: boolean;
  hint?: string | ((values: ActionValues) => string);
  unit?: string | ((values: ActionValues) => string);
  /** Recompute options (and reset value if needed) when these fields change. */
  dependsOn?: string[];
};

/** Parse vi-VN number input: accepts 1.200 (thousands), 1,5 or 1.5 (decimal); rejects negatives / garbage. */
export function parseViNumber(raw: string | null | undefined): number | null {
  const s = String(raw ?? "").trim().replace(/\s/g, "");
  if (!s) return null;
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ""));
  if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s)) return Number(s.replace(/\./g, "").replace(",", "."));
  if (/^\d+([.,]\d+)?$/.test(s)) return Number(s.replace(",", "."));
  return null;
}

export function formatViNumber(value: number) {
  return Number.isInteger(value) ? value.toLocaleString("vi-VN") : value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
}

function isRequired(f: ActionField) {
  if (f.required !== undefined) return f.required;
  if (f.optional || f.conditional) return false;
  if (f.type === "textarea") return false;
  if (/(ghi chú|lý do|mô tả|diễn giải|nội dung|thông tin thêm|nếu có|nếu mua|nếu khác|chứng từ gốc|người nhận \/ xe|hóa đơn \/ po)/i.test(f.label)) return false;
  return true;
}

function isNumericField(f: ActionField) {
  if (f.unit) return true;
  if (/(số lượng|sản lượng|số tiền|đơn giá|giá trị|hạn mức|tỷ lệ|số kg|\bkg\b|số ngày|số bản|số hóa đơn)/i.test(f.label)) return true;
  return /^(qty|quantity|planKg|actualKg|amount|price|unitPrice|stock|days|limit|percent|rate)$/.test(f.name);
}

function resolveOptions(f: ActionField, values: ActionValues): SearchSelectOption[] {
  return typeof f.options === "function" ? f.options(values) : f.options ?? [];
}

function optionValue(o: SearchSelectOption) {
  return typeof o === "string" ? o : o.value;
}

/** Scroll the form to the first field with an error and move keyboard focus there. */
function focusField(uid: string, name?: string) {
  if (!name) return;
  const el = document.getElementById(`${uid}-${name}`) as HTMLElement | null;
  if (!el) return;
  el.scrollIntoView({ block: "center" });
  el.focus();
}

export function ActionButton({
  label,
  title,
  desc,
  fields = [],
  confirmLabel = "Lưu (demo)",
  note,
  nextStep,
  variant = "primary",
  validate,
  summary,
  submit,
}: {
  label: string;
  title?: string;
  desc?: string;
  fields?: ActionField[];
  confirmLabel?: string;
  note?: string;
  nextStep?: string;
  variant?: "primary" | "default" | "ghost";
  validate?: (values: ActionValues) => Record<string, string>;
  summary?: (values: ActionValues) => React.ReactNode;
  submit?: (values: ActionValues) => Promise<void> | void;
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [values, setValues] = useState<ActionValues>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitError, setSubmitError] = useState("");
  const timerRef = useRef<number | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const btnClass = variant === "primary" ? "btn-primary" : variant === "ghost" ? "btn-ghost" : "btn";

  function buildInitialValues(): ActionValues {
    const next: ActionValues = {};
    for (const f of fields) {
      if (f.defaultValue !== undefined) {
        next[f.name] = f.defaultValue;
        continue;
      }
      if (f.type === "select") {
        const opts = resolveOptions(f, next);
        next[f.name] = opts.length ? optionValue(opts[0]) : "";
      } else {
        next[f.name] = "";
      }
    }
    return next;
  }

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (!open || done) return;
    const t = window.setTimeout(() => {
      const first = contentRef.current?.querySelector<HTMLElement>(
        ".dialog-form-body input, .dialog-form-body textarea, .dialog-form-body .sselect-trigger",
      );
      first?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(t);
  }, [open, done]);

  function closeDialog() {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setOpen(false);
    setDone(false);
    setSubmitting(false);
    setErrors({});
    setTouched({});
    setSubmitError("");
  }

  function fieldError(f: ActionField, all: ActionValues): string {
    const raw = String(all[f.name] ?? "").trim();
    const required = isRequired(f);
    if (required && !raw) {
      return f.type === "select" ? `Vui lòng chọn ${f.label.toLowerCase()}.` : `Vui lòng nhập ${f.label.toLowerCase()}.`;
    }
    if (raw && f.type !== "select" && f.type !== "date" && isNumericField(f) && parseViNumber(raw) === null) {
      const unit = typeof f.unit === "function" ? f.unit(all) : f.unit;
      return `${f.label}: nhập số hợp lệ${unit ? ` (${unit})` : ""}, không âm.`;
    }
    return "";
  }

  function computeErrors(all: ActionValues): Record<string, string> {
    const nextErrors: Record<string, string> = {};
    for (const f of fields) {
      const err = fieldError(f, all);
      if (err) nextErrors[f.name] = err;
    }
    if (validate) {
      const custom = validate(all);
      for (const [key, msg] of Object.entries(custom)) {
        if (msg) nextErrors[key] = msg;
      }
    }
    return nextErrors;
  }

  function setValue(name: string, rawNext: string) {
    setSubmitError("");
    const next: ActionValues = { ...values, [name]: rawNext };
    const changed = new Set<string>([name]);
    // Cascade dependent selects in declaration order (e.g. type -> sku -> lot, stage -> machine).
    let pass = 0;
    let dirty = true;
    while (dirty && pass < fields.length + 1) {
      dirty = false;
      pass += 1;
      for (const f of fields) {
        if (f.type !== "select" || !f.dependsOn?.some((d) => changed.has(d))) continue;
        const opts = resolveOptions(f, next);
        const current = next[f.name] ?? "";
        if (opts.some((o) => optionValue(o) === current)) continue;
        if (f.defaultValue === "" && current === "") continue;
        const fallback = opts.length ? optionValue(opts[0]) : "";
        if (fallback !== current) {
          next[f.name] = fallback;
          changed.add(f.name);
          dirty = true;
        }
      }
    }
    setValues(next);
    // Live feedback: re-validate fields already touched or showing errors.
    setErrors((prev) => {
      const merged: Record<string, string> = {};
      const fresh = computeErrors(next);
      for (const f of fields) {
        if (touched[f.name] || prev[f.name]) {
          if (fresh[f.name]) merged[f.name] = fresh[f.name];
        }
      }
      return merged;
    });
  }

  function markTouched(f: ActionField) {
    setTouched((prev) => (prev[f.name] ? prev : { ...prev, [f.name]: true }));
    setErrors((prev) => {
      const fresh = computeErrors(values);
      const next = { ...prev };
      if (fresh[f.name]) next[f.name] = fresh[f.name];
      else delete next[f.name];
      return next;
    });
  }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const nextErrors = computeErrors(values);
    setErrors(nextErrors);
    const allTouched = Object.fromEntries(fields.map((f) => [f.name, true]));
    setTouched(allTouched);
    const firstError = fields.find((f) => nextErrors[f.name]);
    if (firstError) {
      requestAnimationFrame(() => focusField(uid, firstError.name));
      return;
    }
    setSubmitError("");
    setSubmitting(true);
    if (submit) {
      try {
        await submit(values);
        setSubmitting(false);
        setDone(true);
      } catch (err) {
        setSubmitting(false);
        setSubmitError(err instanceof Error ? err.message : "Không lưu được. Vui lòng thử lại — dữ liệu đã nhập vẫn được giữ.");
      }
      return;
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setSubmitting(false);
      setDone(true);
    }, 260);
  }

  const sections: { name: string; fields: ActionField[] }[] = [];
  for (const f of fields) {
    const key = f.section ?? "";
    let entry = sections.find((s) => s.name === key);
    if (!entry) {
      entry = { name: key, fields: [] };
      sections.push(entry);
    }
    entry.fields.push(f);
  }
  const hasRequired = fields.some(isRequired);
  const multiSection = sections.length > 1;
  const summaryNode = open && summary ? summary(values) : null;

  return (
    <>
      <button
        type="button"
        className={btnClass}
        onClick={() => {
          if (timerRef.current !== null) window.clearTimeout(timerRef.current);
          setValues(buildInitialValues());
          setErrors({});
          setTouched({});
          setSubmitting(false);
          setDone(false);
          setSubmitError("");
          setOpen(true);
        }}
      >
        {variant === "primary" ? <Plus size={15} aria-hidden /> : null}
        {label}
      </button>
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          if (!next) {
            if (submitting) return;
            closeDialog();
          } else {
            setOpen(true);
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-backdrop" />
          <Dialog.Content ref={contentRef} className="dialog dialog-form">
            <Dialog.Title asChild>
              <h2>{done ? (submit ? "Đã lưu" : "Đã ghi nhận (demo)") : title ?? label}</h2>
            </Dialog.Title>
            <Dialog.Description asChild>
              <p>
                {done
                  ? submit
                    ? "Thao tác đã hoàn tất."
                    : "Thao tác minh họa trên dữ liệu seed — chưa ghi vào backend."
                  : desc ?? "Biểu mẫu demo theo khảo sát nghiệp vụ nhà máy."}
              </p>
            </Dialog.Description>
            {done ? (
              <>
                <div className="dialog-success">
                  <CheckCircle2 size={16} aria-hidden />
                  <span>{note ?? "Đã mô phỏng thao tác. Kết nối dữ liệu thật sẽ ghi theo phân quyền."}</span>
                </div>
                <div className="dialog-actions">
                  <Dialog.Close asChild>
                    <button type="button" className="btn-primary">
                      Đóng
                    </button>
                  </Dialog.Close>
                </div>
              </>
            ) : (
              <form className="dialog-form-body" onSubmit={submitForm} noValidate>
                {hasRequired ? (
                  <p className="form-required-note">
                    Trường có dấu <span className="field-req">*</span> là bắt buộc. Trường còn lại không bắt buộc.
                  </p>
                ) : null}
                {submitError ? (
                  <div className="form-error-banner" role="alert">
                    {submitError}
                  </div>
                ) : null}
                <div className="form-stack">
                  {sections.map((section, si) => (
                    <section className="form-section" key={section.name || si}>
                      {multiSection ? (
                        <div className="form-section-title">{section.name || "Thông tin chung"}</div>
                      ) : null}
                      <div className="form-grid-2">
                        {section.fields.map((f) => {
                          const id = `${uid}-${f.name}`;
                          const required = isRequired(f);
                          const error = errors[f.name];
                          const hintText = typeof f.hint === "function" ? f.hint(values) : f.hint;
                          const placeholder = typeof f.placeholder === "function" ? f.placeholder(values) : f.placeholder;
                          const unit = typeof f.unit === "function" ? f.unit(values) : f.unit;
                          const hintId = hintText ? `${id}-hint` : undefined;
                          const errorId = error ? `${id}-error` : undefined;
                          const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;
                          const numeric = isNumericField(f);
                          const textInputMode = numeric ? "decimal" : undefined;
                          const opts = f.type === "select" ? resolveOptions(f, values) : [];
                          return (
                            <div
                              className={`field${f.type === "textarea" ? " span-2" : ""}${error ? " has-error" : ""}`}
                              key={f.name}
                            >
                              <div className="field-head">
                                <label htmlFor={id}>
                                  {f.label}
                                  {required ? (
                                    <span className="field-req" aria-hidden>
                                      {" "}
                                      *
                                    </span>
                                  ) : f.conditional ? (
                                    <span className="field-conditional"> · có điều kiện</span>
                                  ) : (
                                    <span className="field-optional"> · không bắt buộc</span>
                                  )}
                                </label>
                                {unit ? <span className="field-unit">{unit}</span> : null}
                              </div>
                              {f.type === "select" ? (
                                <SearchSelect
                                  id={id}
                                  name={f.name}
                                  ariaLabel={f.label}
                                  value={values[f.name] ?? ""}
                                  options={opts}
                                  placeholder={placeholder ?? "Chọn…"}
                                  onChange={(next) => setValue(f.name, next)}
                                  invalid={Boolean(error)}
                                  describedBy={describedBy}
                                  required={required}
                                />
                              ) : f.type === "textarea" ? (
                                <textarea
                                  id={id}
                                  name={f.name}
                                  rows={3}
                                  value={values[f.name] ?? ""}
                                  placeholder={placeholder}
                                  aria-invalid={error ? true : undefined}
                                  aria-describedby={describedBy}
                                  aria-required={required || undefined}
                                  onChange={(e) => setValue(f.name, e.target.value)}
                                  onBlur={() => markTouched(f)}
                                />
                              ) : (
                                <input
                                  id={id}
                                  name={f.name}
                                  type={f.type === "date" ? "date" : "text"}
                                  value={values[f.name] ?? ""}
                                  placeholder={placeholder}
                                  inputMode={textInputMode}
                                  aria-invalid={error ? true : undefined}
                                  aria-describedby={describedBy}
                                  aria-required={required || undefined}
                                  onChange={(e) => setValue(f.name, e.target.value)}
                                  onBlur={() => markTouched(f)}
                                />
                              )}
                              {hintText ? (
                                <div className="field-hint" id={hintId}>
                                  {hintText}
                                </div>
                              ) : null}
                              {error ? (
                                <div className="field-error" id={errorId} role="alert">
                                  {error}
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                </div>
                {summaryNode ? (
                  <div className="form-summary" aria-live="polite">
                    {summaryNode}
                  </div>
                ) : null}
                {note ? <p className="form-note">{note}</p> : null}
                {nextStep ? <p className="form-next">Sau khi lưu: {nextStep}</p> : null}
                <div className="dialog-actions">
                  <Dialog.Close asChild>
                    <button type="button" className="btn" disabled={submitting}>
                      Hủy
                    </button>
                  </Dialog.Close>
                  <button type="submit" className="btn-primary" disabled={submitting}>
                    {submitting ? "Đang lưu…" : confirmLabel}
                  </button>
                </div>
              </form>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
