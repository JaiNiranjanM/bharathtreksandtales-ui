"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Loader2, Upload, X } from "lucide-react";
import { DOC_MAX_BYTES, DOC_TYPES, type DocKind } from "@/lib/captain/docs";

/** Uploads one private document straight to storage and hands back its key. */
export function DocUpload({
  kind,
  label,
  hint,
  value,
  onChange,
  required,
}: {
  kind: DocKind;
  label: string;
  hint?: string;
  value: string | undefined;
  onChange: (key: string | undefined) => void;
  required?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    if (file.size > DOC_MAX_BYTES) return setError("The file is too big. Please choose one under 5 MB.");
    setBusy(true);
    try {
      const res = await fetch("/api/public/traveller-docs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, name: file.name, contentType: file.type, size: file.size }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not upload the file. Please try again.");
      const put = await fetch(data.uploadUrl, { method: "PUT", headers: { "Content-Type": data.contentType }, body: file });
      if (!put.ok) throw new Error("Could not upload the file. Please try again.");
      setFileName(file.name);
      onChange(data.key);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload the file. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const accept = DOC_TYPES[kind].join(",");

  return (
    <div>
      <span className="block text-xs font-semibold uppercase tracking-wide opacity-60">
        {label}
        {required && <span className="text-saffron"> *</span>}
      </span>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        {value ? (
          <span className="flex items-center gap-2 rounded-lg border border-forest-light/40 bg-forest-light/10 px-3 py-2 text-sm">
            <CheckCircle2 size={15} className="text-forest-light" />
            <span className="max-w-[14rem] truncate">{fileName || "Uploaded"}</span>
            <button type="button" onClick={() => onChange(undefined)} aria-label={`Remove ${label}`} className="cursor-pointer opacity-60 hover:opacity-100">
              <X size={14} />
            </button>
          </span>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-foreground/25 px-3 py-2 text-sm font-medium hover:bg-foreground/5 disabled:opacity-60"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} {busy ? "Uploading…" : "Choose file"}
          </button>
        )}
        <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={pick} />
      </div>
      {hint && <span className="mt-1 block text-xs opacity-50">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-saffron">{error}</span>}
    </div>
  );
}
