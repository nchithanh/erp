"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { CheckCircle2, Plus } from "lucide-react";
import { useId, useState } from "react";
import { SearchSelect } from "./SearchSelect";

export type ActionField = {
  name: string;
  label: string;
  type?: "text" | "select" | "textarea" | "date";
  options?: string[];
  placeholder?: string;
  defaultValue?: string;
};

export function ActionButton({
  label,
  title,
  desc,
  fields = [],
  confirmLabel = "Lưu (demo)",
  note,
  variant = "primary",
}: {
  label: string;
  title?: string;
  desc?: string;
  fields?: ActionField[];
  confirmLabel?: string;
  note?: string;
  variant?: "primary" | "default" | "ghost";
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const initSelects = () =>
    Object.fromEntries(
      fields.filter((f) => f.type === "select").map((f) => [f.name, f.defaultValue ?? f.options?.[0] ?? ""]),
    );
  const [selects, setSelects] = useState<Record<string, string>>(initSelects);
  const btnClass = variant === "primary" ? "btn-primary" : variant === "ghost" ? "btn-ghost" : "btn";

  return (
    <>
      <button
        type="button"
        className={btnClass}
        onClick={() => {
          setSelects(initSelects());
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
          setOpen(next);
          if (!next) setDone(false);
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
              <form
                className="dialog-form-body"
                onSubmit={(e) => {
                  e.preventDefault();
                  setDone(true);
                }}
              >
                <div className="form-stack">
                  {fields.map((f, i) => {
                    const id = `${uid}-${i}`;
                    return (
                      <div className="field" key={f.name}>
                        <label htmlFor={id}>{f.label}</label>
                        {f.type === "select" ? (
                          <SearchSelect
                            id={id}
                            name={f.name}
                            ariaLabel={f.label}
                            value={selects[f.name] ?? ""}
                            options={f.options ?? []}
                            onChange={(next) => setSelects((s) => ({ ...s, [f.name]: next }))}
                          />
                        ) : f.type === "textarea" ? (
                          <textarea id={id} name={f.name} defaultValue={f.defaultValue} placeholder={f.placeholder} rows={3} />
                        ) : (
                          <input
                            id={id}
                            name={f.name}
                            type={f.type === "date" ? "date" : "text"}
                            defaultValue={f.defaultValue}
                            placeholder={f.placeholder}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
                {note ? <p className="form-note">{note}</p> : null}
                <div className="dialog-actions">
                  <Dialog.Close asChild>
                    <button type="button" className="btn">
                      Hủy
                    </button>
                  </Dialog.Close>
                  <button type="submit" className="btn-primary">
                    {confirmLabel}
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
