"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BOOKING_CATEGORIES, NOTE_KINDS, prettyDate, type BookingDoc, type PlanNoteDoc } from "@/lib/captain/core";
import { api } from "@/lib/captain/client";
import { formatINR } from "@/lib/utils";
import { Field, Section, inputClass } from "./fields";

const EMPTY_BOOKING = { category: "stay", vendor: "", phone: "", totalCost: "", advancePaid: "", date: "", note: "" };
const EMPTY_NOTE = { kind: "quotation", title: "", contactName: "", phone: "", amount: "", details: "" };

const num = (v: string) => (v.trim() === "" ? null : Number(v));

/** BTT's own planning records for a trip: advances paid to vendors, and quotations / enquiry notes. */
export function PlanningAdmin({
  batchId,
  bookings,
  notes,
}: {
  batchId: string;
  bookings: BookingDoc[];
  notes: PlanNoteDoc[];
}) {
  const router = useRouter();
  const url = `/api/admin/batches/${batchId}/planning`;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [booking, setBooking] = useState<{ id?: string; v: typeof EMPTY_BOOKING } | null>(null);
  const [note, setNote] = useState<{ id?: string; v: typeof EMPTY_NOTE } | null>(null);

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

  const paid = bookings.reduce((n, b) => n + b.advancePaid, 0);
  const total = bookings.reduce((n, b) => n + (b.totalCost ?? 0), 0);
  const knownTotals = bookings.filter((b) => b.totalCost !== null);
  const toPay = knownTotals.reduce((n, b) => n + Math.max(0, (b.totalCost ?? 0) - b.advancePaid), 0);

  async function saveBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!booking) return;
    const v = booking.v;
    const payload = { ...v, totalCost: num(v.totalCost), advancePaid: Number(v.advancePaid) };
    const ok = await run(booking.id ? { action: "updateBooking", id: booking.id, booking: payload } : { action: "addBooking", booking: payload });
    if (ok) setBooking(null);
  }

  async function saveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!note) return;
    const payload = { ...note.v, amount: num(note.v.amount) };
    const ok = await run(note.id ? { action: "updateNote", id: note.id, note: payload } : { action: "addNote", note: payload });
    if (ok) setNote(null);
  }

  const setB = (k: keyof typeof EMPTY_BOOKING) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setBooking((c) => (c ? { ...c, v: { ...c.v, [k]: e.target.value } } : c));
  const setN = (k: keyof typeof EMPTY_NOTE) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setNote((c) => (c ? { ...c, v: { ...c.v, [k]: e.target.value } } : c));

  return (
    <div className="space-y-8">
      {error && <p className="rounded-xl bg-saffron/10 p-4 text-sm text-saffron">{error}</p>}

      <Section
        title="Bookings & advances paid"
        description="What BTT has booked for this trip and the advance paid to each: stay, van, travel and so on. Only you can see this."
      >
        {bookings.length > 0 && (
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <span>
              Advance paid: <strong className="tabular-nums">{formatINR(paid)}</strong>
            </span>
            {knownTotals.length > 0 && (
              <>
                <span>
                  Agreed total: <strong className="tabular-nums">{formatINR(total)}</strong>
                </span>
                <span>
                  Still to pay: <strong className="tabular-nums">{formatINR(toPay)}</strong>
                </span>
              </>
            )}
          </div>
        )}
        <Button size="sm" onClick={() => setBooking({ v: EMPTY_BOOKING })} disabled={busy}>
          <Plus size={14} /> Add booking
        </Button>

        {booking && (
          <form onSubmit={saveBooking} className="space-y-4 rounded-xl border border-royal/30 p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">{booking.id ? "Edit booking" : "Add booking"}</h3>
              <button type="button" onClick={() => setBooking(null)} aria-label="Close" className="cursor-pointer opacity-60 hover:opacity-100">
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="What is booked">
                <select value={booking.v.category} onChange={setB("category")} className={inputClass}>
                  {BOOKING_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Booked with (hotel, van owner…)">
                <input required value={booking.v.vendor} onChange={setB("vendor")} className={inputClass} />
              </Field>
              <Field label="Their phone">
                <input type="tel" value={booking.v.phone} onChange={setB("phone")} className={inputClass} />
              </Field>
              <Field label="Agreed total cost (₹, if known)">
                <input type="number" min={0} value={booking.v.totalCost} onChange={setB("totalCost")} className={inputClass} />
              </Field>
              <Field label="Advance paid (₹)" hint="Enter 0 if nothing is paid yet.">
                <input required type="number" min={0} value={booking.v.advancePaid} onChange={setB("advancePaid")} className={inputClass} />
              </Field>
              <Field label="Date paid">
                <input type="date" value={booking.v.date} onChange={setB("date")} className={inputClass} />
              </Field>
            </div>
            <Field label="Note (how it was paid, balance due date…)">
              <input value={booking.v.note} onChange={setB("note")} className={inputClass} />
            </Field>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
            </Button>
          </form>
        )}

        {bookings.length === 0 ? (
          <p className="text-sm opacity-60">No bookings recorded yet.</p>
        ) : (
          <ul className="divide-y divide-foreground/10 rounded-xl border border-foreground/10">
            {bookings.map((b) => (
              <li key={b.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">
                    {BOOKING_CATEGORIES.find((c) => c.id === b.category)?.label ?? b.category} · {b.vendor}
                  </p>
                  <p className="text-xs opacity-60">
                    {[b.phone, b.date && `paid ${prettyDate(b.date)}`, b.note].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <div className="mr-2 text-right tabular-nums">
                    <p className="font-semibold">{formatINR(b.advancePaid)}</p>
                    {b.totalCost !== null && <p className="text-xs opacity-60">of {formatINR(b.totalCost)}</p>}
                  </div>
                  <button
                    onClick={() =>
                      setBooking({
                        id: b.id,
                        v: { ...EMPTY_BOOKING, ...b, totalCost: b.totalCost === null ? "" : String(b.totalCost), advancePaid: String(b.advancePaid) },
                      })
                    }
                    aria-label="Edit"
                    className="cursor-pointer rounded-md p-1.5 opacity-60 hover:bg-foreground/5 hover:opacity-100"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={() => confirm(`Remove the ${b.vendor} booking?`) && run({ action: "deleteBooking", id: b.id })}
                    aria-label="Remove"
                    className="cursor-pointer rounded-md p-1.5 opacity-60 hover:bg-foreground/5 hover:opacity-100"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        title="Quotations, enquiries & notes"
        description="Quotes received, who you spoke to, and anything else gathered while planning this trip. Only you can see this."
      >
        <Button size="sm" onClick={() => setNote({ v: EMPTY_NOTE })} disabled={busy}>
          <Plus size={14} /> Add note
        </Button>

        {note && (
          <form onSubmit={saveNote} className="space-y-4 rounded-xl border border-royal/30 p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">{note.id ? "Edit note" : "Add note"}</h3>
              <button type="button" onClick={() => setNote(null)} aria-label="Close" className="cursor-pointer opacity-60 hover:opacity-100">
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Type">
                <select value={note.v.kind} onChange={setN("kind")} className={inputClass}>
                  {NOTE_KINDS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Title">
                <input required value={note.v.title} onChange={setN("title")} placeholder="e.g. Van quote, Hotel near the temple" className={inputClass} />
              </Field>
              <Field label="Person or company">
                <input value={note.v.contactName} onChange={setN("contactName")} className={inputClass} />
              </Field>
              <Field label="Phone">
                <input type="tel" value={note.v.phone} onChange={setN("phone")} className={inputClass} />
              </Field>
              <Field label="Quoted amount (₹)">
                <input type="number" min={0} value={note.v.amount} onChange={setN("amount")} className={inputClass} />
              </Field>
            </div>
            <Field label="Details">
              <textarea rows={4} value={note.v.details} onChange={setN("details")} className={inputClass} />
            </Field>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
            </Button>
          </form>
        )}

        {notes.length === 0 ? (
          <p className="text-sm opacity-60">No notes yet.</p>
        ) : (
          <ul className="space-y-3">
            {notes.map((n) => (
              <li key={n.id} className="rounded-xl border border-foreground/10 p-4 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      <span className="mr-2 rounded-full bg-royal/10 px-2 py-0.5 text-[11px] font-semibold text-royal-light">
                        {NOTE_KINDS.find((k) => k.id === n.kind)?.label ?? n.kind}
                      </span>
                      {n.title}
                      {n.amount !== null && <span className="ml-2 tabular-nums">{formatINR(n.amount)}</span>}
                    </p>
                    {(n.contactName || n.phone) && (
                      <p className="mt-0.5 text-xs opacity-70">
                        {n.contactName} {n.phone && <a href={`tel:${n.phone}`} className="underline">{n.phone}</a>}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      onClick={() => setNote({ id: n.id, v: { ...EMPTY_NOTE, ...n, amount: n.amount === null ? "" : String(n.amount) } })}
                      aria-label="Edit"
                      className="cursor-pointer rounded-md p-1.5 opacity-60 hover:bg-foreground/5 hover:opacity-100"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => confirm(`Remove "${n.title}"?`) && run({ action: "deleteNote", id: n.id })}
                      aria-label="Remove"
                      className="cursor-pointer rounded-md p-1.5 opacity-60 hover:bg-foreground/5 hover:opacity-100"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                {n.details && <p className="mt-2 whitespace-pre-wrap opacity-85">{n.details}</p>}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
