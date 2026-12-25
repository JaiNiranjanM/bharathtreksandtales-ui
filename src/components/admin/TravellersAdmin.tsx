"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCheck, Download, FileUp, Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SOURCE_LABEL, consentKeyOf, type TravellerDoc } from "@/lib/captain/core";
import { api } from "@/lib/captain/client";
import { CSV_TEMPLATE, travellersFromCsv, type CsvImportResult } from "@/lib/captain/csv";
import { ID_TYPES } from "@/lib/captain/docs";
import { DocUpload } from "@/components/registration/DocUpload";
import { cn } from "@/lib/utils";
import { Field, Section, inputClass } from "./fields";

const EMPTY = {
  name: "", phone: "", age: "", gender: "", pickupPoint: "", emergencyName: "", emergencyPhone: "", medicalNotes: "", notes: "",
  idProofType: "Aadhaar", advanceAmount: "",
};
type Values = typeof EMPTY & { idProofKey?: string; photoKey?: string; advanceProofKey?: string };

const docLink = (key: string) => `/api/admin/traveller-docs?key=${encodeURIComponent(key)}`;

/** A WhatsApp message that reminds a traveller of the trip and gives them the captain's number. */
function reminderLink(
  t: TravellerDoc,
  r: { trip: string; date: string; captains: { name: string; phone: string }[]; meet: string }
) {
  const digits = (t.contactPhone || t.phone).replace(/\D/g, "").slice(-10);
  const who = t.contactName || t.name;
  const captain = r.captains.length
    ? ` Your captain: ${r.captains.map((c) => `${c.name}${c.phone ? ` ${c.phone}` : ""}`).join(", ")}.`
    : "";
  const text = `Hi ${who}, a reminder from Bharath Treks & Tales: ${r.trip} starts on ${r.date}.${r.meet ? ` ${r.meet}` : ""}${captain} See you there!`;
  return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
}

const toPayload = ({ advanceAmount, ...v }: Values) => ({
  ...v,
  age: v.age.trim() === "" ? null : Number(v.age),
  ...(advanceAmount.trim() !== "" ? { advanceAmount: Number(advanceAmount) } : {}),
});

/** The traveller list for a batch: add, edit, delete, or import from a CSV file. */
export function TravellersAdmin({
  batchId,
  travellers,
  consentIds = [],
  reminder,
}: {
  batchId: string;
  /** Registrations that have a signed consent on file. */
  consentIds?: string[];
  travellers: TravellerDoc[];
  /** What a trip reminder says: the trip, the start date and the captain(s) travellers can call. */
  reminder?: { trip: string; date: string; captains: { name: string; phone: string }[]; meet: string };
}) {
  const router = useRouter();
  const url = `/api/admin/batches/${batchId}/travellers`;
  const [editing, setEditing] = useState<{ id?: string; values: Values } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState<{ name: string; url: string; phone: string; copied: boolean } | null>(null);

  async function makeConsentLink(t: TravellerDoc) {
    setError("");
    setBusy(true);
    try {
      const res = await api<{ path: string }>(url, "POST", { action: "consentLink", id: t.id });
      const full = `${window.location.origin}${res.path}`;
      let copied = false;
      try {
        await navigator.clipboard.writeText(full);
        copied = true;
      } catch {
        // Clipboard can be blocked; the link is shown below to copy by hand.
      }
      setLink({ name: t.name, url: full, phone: (t.contactPhone || t.phone).replace(/\D/g, "").slice(-10), copied });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  const pending = travellers.filter((t) => t.status === "pending");

  const [csvText, setCsvText] = useState("");
  const [csv, setCsv] = useState<CsvImportResult | null>(null);
  const [showImport, setShowImport] = useState(false);

  async function run(body: Record<string, unknown>) {
    setError("");
    setBusy(true);
    try {
      await api(url, "POST", body);
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const ok = await run(
      editing.id
        ? { action: "update", id: editing.id, traveller: toPayload(editing.values) }
        : { action: "add", traveller: toPayload(editing.values) }
    );
    if (ok) setEditing(null);
  }

  async function remove(t: TravellerDoc) {
    if (t.paid || t.advancePaid) {
      alert(`${t.name} has paid for this trip. Money has to be refunded in Cashfree first, so they can't be removed here.`);
      return;
    }
    // A website booking is cancelled as a whole: everyone in it shares one payment, which is closed so it can't be paid later.
    const group = t.submissionId ? travellers.filter((x) => x.submissionId === t.submissionId).length : 1;
    if (t.submissionId) {
      if (confirm(`Cancel this unpaid booking (${group} ${group === 1 ? "person" : "people"}, ref ${t.submissionId.slice(0, 6).toUpperCase()})? The seats are freed and the payment link stops working.`)) {
        await run({ action: "cancel", id: t.id });
      }
      return;
    }
    if (confirm(`Remove ${t.name} from this trip?`)) await run({ action: "delete", id: t.id });
  }

  function readCsv(text: string) {
    setCsvText(text);
    setCsv(text.trim() ? travellersFromCsv(text) : null);
  }

  async function importCsv() {
    if (!csv || csv.rows.length === 0) return;
    if (await run({ action: "import", rows: csv.rows })) {
      setCsv(null);
      setCsvText("");
      setShowImport(false);
    }
  }

  function downloadTemplate() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: "text/csv" }));
    a.download = "travellers-template.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const set = (key: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setEditing((cur) => (cur ? { ...cur, values: { ...cur.values, [key]: e.target.value } } : cur));

  return (
    <Section
      title={`Travellers (${travellers.length})`}
      description="Add them yourself, import a file, or let them register through a booking or your registration link. Captains see only Confirmed travellers, and only while their access is open. Medical notes are shown to captains too."
    >
      {pending.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-saffron/10 p-4 text-sm">
          <p className="text-saffron">
            <strong>{pending.length}</strong> {pending.length === 1 ? "person has" : "people have"} registered and {pending.length === 1 ? "is" : "are"} waiting for you to confirm.
          </p>
          <Button size="sm" disabled={busy} onClick={() => confirm(`Confirm all ${pending.length} pending travellers?`) && run({ action: "confirmAll" })}>
            <CheckCheck size={14} /> Confirm all
          </Button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setEditing({ values: EMPTY })} disabled={busy}>
          <Plus size={14} /> Add traveller
        </Button>
        <Button size="sm" variant="outline" onClick={() => setShowImport((v) => !v)}>
          <FileUp size={14} /> Import from CSV
        </Button>
        {travellers.some((t) => t.idProofKey || t.photoKey) && (
          <Button
            size="sm"
            variant="ghost"
            className="text-saffron"
            disabled={busy}
            onClick={() =>
              confirm(
                "Delete every traveller's ID proof and photo for this trip from storage? Use this after the trip. Payment proofs, signed consents and contact details are kept. This cannot be undone."
              ) && run({ action: "clearDocuments" })
            }
          >
            <Trash2 size={14} /> Delete ID proofs &amp; photos
          </Button>
        )}
        {consentIds.length > 0 && (
          <a
            href={`/api/admin/batches/${batchId}/consents`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-foreground/20 px-3 text-sm font-medium hover:bg-foreground/5"
          >
            <Download size={14} /> Download all consents
          </a>
        )}
      </div>

      {showImport && (
        <div className="space-y-3 rounded-xl border border-foreground/10 p-4">
          <p className="text-sm opacity-80">
            Paste rows from Excel or Google Sheets, or choose a CSV file (in Excel: File, Save As, CSV). The first row must be headers, with at least a{" "}
            <strong>Name</strong> column.
          </p>
          <div className="flex flex-wrap gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-foreground/15 px-3 py-2 text-xs font-medium hover:bg-foreground/5">
              <FileUp size={14} /> Choose file
              <input
                type="file"
                accept=".csv,text/csv,text/plain"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) readCsv(await f.text());
                  e.target.value = "";
                }}
              />
            </label>
            <Button size="sm" variant="ghost" onClick={downloadTemplate}>
              <Download size={14} /> Download template
            </Button>
          </div>
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => readCsv(e.target.value)}
            placeholder="Name,Phone,Age,Pickup point…"
            className={`${inputClass} font-mono text-xs`}
          />
          {csv && (
            <div className="space-y-2 text-sm">
              <p className={csv.rows.length ? "text-forest-light" : "text-saffron"}>
                {csv.rows.length} traveller{csv.rows.length === 1 ? "" : "s"} ready to import.
              </p>
              {csv.ignoredColumns.length > 0 && <p className="text-xs opacity-60">Ignored columns: {csv.ignoredColumns.join(", ")}</p>}
              {csv.problems.length > 0 && (
                <ul className="list-disc pl-5 text-xs text-saffron">
                  {csv.problems.slice(0, 8).map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                  {csv.problems.length > 8 && <li>…and {csv.problems.length - 8} more</li>}
                </ul>
              )}
              <Button size="sm" onClick={importCsv} disabled={busy || csv.rows.length === 0}>
                {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Import {csv.rows.length}
              </Button>
            </div>
          )}
        </div>
      )}

      {editing && (
        <form onSubmit={save} className="space-y-4 rounded-xl border border-royal/30 p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-medium">{editing.id ? "Edit traveller" : "Add traveller"}</h3>
            <button type="button" onClick={() => setEditing(null)} aria-label="Close" className="opacity-60 hover:opacity-100 cursor-pointer">
              <X size={16} />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Name">
              <input required value={editing.values.name} onChange={set("name")} className={inputClass} />
            </Field>
            <Field label="Phone">
              <input value={editing.values.phone} onChange={set("phone")} className={inputClass} />
            </Field>
            <Field label="Age">
              <input type="number" min={0} max={120} value={editing.values.age} onChange={set("age")} className={inputClass} />
            </Field>
            <Field label="Gender">
              <input value={editing.values.gender} onChange={set("gender")} className={inputClass} />
            </Field>
            <Field label="Pickup point">
              <input value={editing.values.pickupPoint} onChange={set("pickupPoint")} className={inputClass} />
            </Field>
            <div />
            <Field label="Emergency contact name">
              <input value={editing.values.emergencyName} onChange={set("emergencyName")} className={inputClass} />
            </Field>
            <Field label="Emergency contact phone">
              <input value={editing.values.emergencyPhone} onChange={set("emergencyPhone")} className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="ID proof type">
              <select value={editing.values.idProofType} onChange={(e) => setEditing((cur) => (cur ? { ...cur, values: { ...cur.values, idProofType: e.target.value } } : cur))} className={inputClass}>
                {ID_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <DocUpload
              kind="id"
              label="ID proof (Aadhaar, PAN, passport…)"
              hint="Photo or PDF, up to 5 MB. Private to BTT."
              value={editing.values.idProofKey}
              onChange={(k) => setEditing((cur) => (cur ? { ...cur, values: { ...cur.values, idProofKey: k } } : cur))}
            />
            <DocUpload
              kind="photo"
              label="Passport-size photo"
              hint="A clean, clear photo of the face."
              value={editing.values.photoKey}
              onChange={(k) => setEditing((cur) => (cur ? { ...cur, values: { ...cur.values, photoKey: k } } : cur))}
            />
            <div className="space-y-4">
              <Field label="Advance paid (₹)" hint="Money received outside the website, such as cash or UPI.">
                <input type="number" min={0} value={editing.values.advanceAmount} onChange={set("advanceAmount")} className={inputClass} />
              </Field>
              {editing.values.advanceAmount.trim() !== "" && (
                <DocUpload
                  kind="advance"
                  label="Payment screenshot (optional)"
                  value={editing.values.advanceProofKey}
                  onChange={(k) => setEditing((cur) => (cur ? { ...cur, values: { ...cur.values, advanceProofKey: k } } : cur))}
                />
              )}
            </div>
          </div>
          <Field label="Medical notes" hint="Allergies, conditions, medicines. Visible to the captain.">
            <textarea rows={2} value={editing.values.medicalNotes} onChange={set("medicalNotes")} className={inputClass} />
          </Field>
          <Field label="Other notes">
            <textarea rows={2} value={editing.values.notes} onChange={set("notes")} className={inputClass} />
          </Field>
          <Button type="submit" size="sm" disabled={busy}>
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} {editing.id ? "Save" : "Add"}
          </Button>
        </form>
      )}

      {error && <p className="rounded-lg bg-saffron/10 p-3 text-sm text-saffron">{error}</p>}

      {link && (
        <div className="space-y-2 rounded-xl border border-forest-light/40 bg-forest-light/10 p-4 text-sm">
          <div className="flex items-start justify-between gap-3">
            <p>
              Consent link for <strong>{link.name}</strong>
              {link.copied ? " (copied). Send it to them:" : ". Copy it and send it to them:"}
            </p>
            <button type="button" onClick={() => setLink(null)} aria-label="Close" className="cursor-pointer opacity-60 hover:opacity-100">
              <X size={15} />
            </button>
          </div>
          <input readOnly value={link.url} onFocus={(e) => e.currentTarget.select()} className={`${inputClass} font-mono text-xs`} />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(link.url).then(() => setLink({ ...link, copied: true }))}>
              Copy link
            </Button>
            <a
              href={`https://wa.me/${link.phone ? "91" + link.phone : ""}?text=${encodeURIComponent(`Hi ${link.name}, please read and sign your Bharath Treks & Tales participant consent here: ${link.url}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center rounded-lg bg-[#25D366] px-3 text-sm font-semibold text-white"
            >
              Send on WhatsApp
            </a>
          </div>
        </div>
      )}

      {travellers.length === 0 ? (
        <p className="text-sm opacity-60">No travellers added yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide opacity-60">
              <tr>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Age</th>
                <th className="py-2 pr-3">Phone</th>
                <th className="py-2 pr-3">Pickup</th>
                <th className="py-2 pr-3">Emergency</th>
                <th className="py-2 pr-3">Medical</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-foreground/10">
              {travellers.map((t) => (
                <tr key={t.id} className="align-top">
                  <td className="py-2 pr-3 font-medium">
                    {t.name}
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-normal">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 font-semibold",
                          t.status === "pending" ? "bg-saffron/15 text-saffron" : "bg-forest-light/15 text-forest-light"
                        )}
                      >
                        {t.status === "pending" ? "Pending" : "Confirmed"}
                      </span>
                      {t.paid && <span className="rounded-full bg-forest-light/15 px-2 py-0.5 font-semibold text-forest-light">Paid online</span>}
                      {!t.paid && t.advancePaid && (
                        <span className="rounded-full bg-saffron/15 px-2 py-0.5 font-semibold text-saffron">
                          Advance paid · balance ₹{t.balanceDue ?? 0}
                          {t.balanceDueDate ? ` due ${t.balanceDueDate}` : ""}
                        </span>
                      )}
                      {reminder && (t.contactPhone || t.phone) && (
                        <a
                          href={reminderLink(t, reminder)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full bg-[#25D366] px-2 py-0.5 font-semibold text-white"
                        >
                          Remind
                        </a>
                      )}
                      {consentIds.includes(consentKeyOf(t)) ? (
                        <a
                          href={`/api/admin/batches/${batchId}/consents?traveller=${t.id}`}
                          className="rounded-full border border-forest-light/50 px-2 py-0.5 font-semibold text-forest-light hover:bg-forest-light/10"
                        >
                          Consent PDF
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => makeConsentLink(t)}
                          disabled={busy}
                          className="cursor-pointer rounded-full border border-saffron/50 px-2 py-0.5 font-semibold text-saffron hover:bg-saffron/10"
                        >
                          Get consent link
                        </button>
                      )}
                      {t.advanceAmount ? (
                        <span className="rounded-full bg-royal/10 px-2 py-0.5 font-semibold text-royal-light">Advance ₹{t.advanceAmount}</span>
                      ) : null}
                      {[
                        t.idProofKey && { label: t.idProofType || "ID", key: t.idProofKey },
                        t.photoKey && { label: "Photo", key: t.photoKey },
                        t.advanceProofKey && { label: "Payment proof", key: t.advanceProofKey },
                      ]
                        .filter((d): d is { label: string; key: string } => Boolean(d))
                        .map((d) => (
                          <a
                            key={d.key}
                            href={docLink(d.key)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-full border border-foreground/20 px-2 py-0.5 font-semibold hover:bg-foreground/5"
                          >
                            {d.label}
                          </a>
                        ))}
                      {t.addOns?.map((a) => (
                        <span key={a} className="rounded-full bg-royal/10 px-2 py-0.5 font-semibold text-royal-light">
                          {a}
                        </span>
                      ))}
                      <span className="opacity-60">
                        {SOURCE_LABEL[t.source]}
                        {t.submissionId && ` · ref ${t.submissionId.slice(0, 6).toUpperCase()}`}
                      </span>
                    </div>
                    {t.contactName && t.contactName !== t.name && (
                      <div className="mt-0.5 text-[11px] font-normal opacity-60">
                        Booked by {t.contactName} {t.contactPhone}
                      </div>
                    )}
                  </td>
                  <td className="py-2 pr-3">{t.age ?? ""}</td>
                  <td className="py-2 pr-3">{t.phone}</td>
                  <td className="py-2 pr-3">{t.pickupPoint}</td>
                  <td className="py-2 pr-3 text-xs">
                    {t.emergencyName} {t.emergencyPhone}
                  </td>
                  <td className="py-2 pr-3 text-xs">{t.medicalNotes}</td>
                  <td className="py-2 text-right whitespace-nowrap">
                    {t.status === "pending" && (
                      <button
                        onClick={() => run({ action: "confirm", id: t.id })}
                        disabled={busy}
                        aria-label={`Confirm ${t.name}`}
                        title="Confirm"
                        className="rounded-md p-1.5 text-forest-light hover:bg-forest-light/10 cursor-pointer"
                      >
                        <Check size={15} />
                      </button>
                    )}
                    <button
                      onClick={() =>
                        setEditing({
                          id: t.id,
                          values: {
                            ...EMPTY,
                            ...t,
                            age: t.age === null ? "" : String(t.age),
                            idProofType: t.idProofType || "Aadhaar",
                            advanceAmount: t.advanceAmount == null ? "" : String(t.advanceAmount),
                          },
                        })
                      }
                      aria-label={`Edit ${t.name}`}
                      className="rounded-md p-1.5 opacity-60 hover:bg-foreground/5 hover:opacity-100 cursor-pointer"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => remove(t)}
                      aria-label={`Remove ${t.name}`}
                      className="rounded-md p-1.5 opacity-60 hover:bg-foreground/5 hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}
