"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { CheckCircle2, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { SearchSelect, type SearchSelectOption } from "./SearchSelect";

export type ActionField = {
  name: string;
  label: string;
  type?: "text" | "select" | "textarea" | "date";
  options?: SearchSelectOption[];
  placeholder?: string;
  defaultValue?: string;
  section?: string;
  required?: boolean;
  optional?: boolean;
  hint?: string;
  unit?: string;
};

function isRequired(f: ActionField) {
  if (f.required !== undefined) return f.required;
  if (f.optional) return false;
  if (f.type === "textarea") return false;
  if (/(ghi chú|lý do|mô tả|diễn giải|nội dung|thông tin thêm|nếu có|nếu mua|nếu khác|chứng từ gốc|người nhận \/ xe|hóa đơn \/ po)/i.test(f.label)) return false;
  return true;
}

function isNumericField(f: ActionField) {
  if (f.unit) return true;
  if (/(số lượng|sản lượng|số tiền|đơn giá|giá trị|hạn mức|tỷ lệ|số kg|\bkg\b|số ngày|số bản|số hóa đơn)/i.test(f.label)) return true;
  return /^(qty|quantity|planKg|actualKg|amount|price|unitPrice|stock|days|limit|percent|rate)$/.test(f.name);
}

function isValidNumber(raw: string) {
  const compact = raw.replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(compact);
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
}: {
  label: string;
  title?: string;
  desc?: string;
  fields?: ActionField[];
  confirmLabel?: string;
  note?: string;
  nextStep?: string;
  variant?: "primary" | "default" | "ghost";
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const timerRef = useRef<number | null>(null);
  const btnClass = variant === "primary" ? "btn-primary" : variant === "ghost" ? "btn-ghost" : "btn";

  const initValues = () =>
    Object.fromEntries(
      fields.map((f) => {
        const first = f.options?.[0];
        const firstValue = typeof first === "string" ? first : first?.value ?? "";
        return [f.name, f.defaultValue ?? (f.type === "select" ? firstValue : "")];
      }),
    );

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  function closeDialog() {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setOpen(false);
    setDone(false);
    setSubmitting(false);
    setErrors({});
  }

  function setValue(name: string, next: string) {
    setValues((prev) => ({ ...prev, [name]: next }));
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const copy = { ...prev };
      delete copy[name];
      return copy;
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const nextErrors: Record<string, string> = {};
    for (const f of fields) {
      const raw = String(values[f.name] ?? "").trim();
      const required = isRequired(f);
      if (required && !raw) {
        nextErrors[f.name] =
          f.type === "select" ? `Vui lòng chọn ${f.label.toLowerCase()}.` : `Vui lòng nhập ${f.label.toLowerCase()}.`;
        continue;
      }
      if (raw && f.type !== "select" && f.type !== "date" && isNumericField(f) && !isValidNumber(raw)) {
        nextErrors[f.name] = `${f.label}: nhập số hợp lệ${f.unit ? ` (${f.unit})` : ""}.`;
      }
    }
    setErrors(nextErrors);
    const firstError = fields.find((f) => nextErrors[f.name]);
    if (firstError) {
      requestAnimationFrame(() => document.getElementById(`${uid}-${firstError.name}`)?.focus());
      return;
    }
    setSubmitting(true);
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

  return (
    <>
      <button
        type="button"
        className={btnClass}
        onClick={() => {
          if (timerRef.current !== null) window.clearTimeout(timerRef.current);
          setValues(initValues());
          setErrors({});
          setSubmitting(false);
          setDone(false);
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
          <Dialog.Content className="dialog dialog-form">
            <Dialog.Title asChild>
              <h2>{done ? "Đã ghi nhận (demo)" : title ?? label}</h2>
            </Dialog.Title>
            <Dialog.Description asChild>
              <p>
                {done
                  ? "Thao tác minh họa trên dữ liệu seed — chưa ghi vào backend."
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
              <form className="dialog-form-body" onSubmit={submit} noValidate>
                {hasRequired ? (
                  <p className="form-required-note">
                    Trường có dấu <span className="field-req">*</span> là bắt buộc.
                  </p>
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
                          const hintId = f.hint ? `${id}-hint` : undefined;
                          const errorId = error ? `${id}-error` : undefined;
                          const describedBy = errorId ?? hintId;
                          const numeric = isNumericField(f);
                          const textInputMode = numeric ? "decimal" : undefined;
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
                                  ) : null}
                                </label>
                                {f.unit ? <span className="field-unit">{f.unit}</span> : null}
                              </div>
                              {f.type === "select" ? (
                                <SearchSelect
                                  id={id}
                                  name={f.name}
                                  ariaLabel={f.label}
                                  value={values[f.name] ?? ""}
                                  options={f.options ?? []}
                                  onChange={(next) => setValue(f.name, next)}
                                />
                              ) : f.type === "textarea" ? (
                                <textarea
                                  id={id}
                                  name={f.name}
                                  rows={3}
                                  value={values[f.name] ?? ""}
                                  placeholder={f.placeholder}
                                  aria-invalid={error ? true : undefined}
                                  aria-describedby={describedBy}
                                  onChange={(e) => setValue(f.name, e.target.value)}
                                />
                              ) : (
                                <input
                                  id={id}
                                  name={f.name}
                                  type={f.type === "date" ? "date" : "text"}
                                  value={values[f.name] ?? ""}
                                  placeholder={f.placeholder}
                                  inputMode={textInputMode}
                                  aria-invalid={error ? true : undefined}
                                  aria-describedby={describedBy}
                                  onChange={(e) => setValue(f.name, e.target.value)}
                                />
                              )}
                              {f.hint ? (
                                <div className="field-hint" id={hintId}>
                                  {f.hint}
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
