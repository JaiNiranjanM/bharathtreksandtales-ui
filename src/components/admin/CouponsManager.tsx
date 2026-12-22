"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Loader2, Plus, Ticket, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/captain/client";
import { COUPON_MINUTES, MAX_COUPON_PERCENT, couponLabel, prettyCode, type CouponKind } from "@/lib/coupons";
import { cn } from "@/lib/utils";
import { Field, Section, inputClass } from "./fields";

interface Coupon {
  code: string;
  kind: CouponKind;
  value: number;
  note: string;
  createdAt: number;
  expiresAt: number;
  usedAt: number | null;
  usedBy: string;
}

const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });

function statusOf(c: Coupon, now: number) {
  if (c.usedAt) return { text: `Used${c.usedBy ? ` by ${c.usedBy}` : ""}`, tone: "used" as const };
  if (now > c.expiresAt) return { text: "Expired", tone: "expired" as const };
  return { text: `Active · ${Math.max(1, Math.ceil((c.expiresAt - now) / 60000))} min left`, tone: "active" as const };
}

export function CouponsManager({ coupons }: { coupons: Coupon[] }) {
  const router = useRouter();
  const [kind, setKind] = useState<CouponKind>("percent");
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [fresh, setFresh] = useState<Coupon | null>(null);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Keeps "minutes left" honest while the page stays open.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy("create");
    try {
      const c = await api<Coupon>("/api/admin/coupons", "POST", { kind, value: Number(value), note });
      setFresh(c);
      setValue("");
      setNote("");
      setNow(Date.now());
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not make the coupon");
    } finally {
      setBusy(null);
    }
  }

  async function revoke(c: Coupon) {
    if (!confirm(`Cancel coupon ${prettyCode(c.code)}? It will stop working straight away.`)) return;
    setBusy(c.code);
    try {
      await api(`/api/admin/coupons/${c.code}`, "DELETE");
      if (fresh?.code === c.code) setFresh(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel the coupon");
    } finally {
      setBusy(null);
    }
  }

  async function copy(text: string) {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const shareText = (c: Coupon) =>
    `Your Bharath Treks & Tales coupon: ${prettyCode(c.code)} (${couponLabel(c.kind, c.value)}). Enter it on the trip page before you press Book Now. It works once and expires at ${clock(c.expiresAt)} today.`;

  return (
    <div className="space-y-6">
      {fresh && (
        <div className="rounded-2xl border border-forest-light/40 bg-forest-light/10 p-5">
          <p className="text-sm font-medium">
            Coupon ready{fresh.note ? ` for ${fresh.note}` : ""}: {couponLabel(fresh.kind, fresh.value)}
          </p>
          <p className="mt-2 font-mono text-3xl font-bold tracking-widest">{prettyCode(fresh.code)}</p>
          <p className="mt-1 text-sm opacity-80">
            Works once. Expires at <strong>{clock(fresh.expiresAt)}</strong> ({COUPON_MINUTES} minutes from now), so share it now.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => copy(shareText(fresh))}>
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy message"}
            </Button>
            <Button asChild size="sm" variant="outline">
              <a href={`https://wa.me/?text=${encodeURIComponent(shareText(fresh))}`} target="_blank" rel="noopener noreferrer">
                WhatsApp
              </a>
            </Button>
          </div>
        </div>
      )}

      <Section
        title="Make a coupon"
        description={`For one person. It works once and expires ${COUPON_MINUTES} minutes after you make it, so create it when you are ready to share it.`}
      >
        <form onSubmit={create} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Type">
              <select value={kind} onChange={(e) => setKind(e.target.value as CouponKind)} className={inputClass}>
                <option value="percent">Percentage off</option>
                <option value="flat">Rupees off</option>
              </select>
            </Field>
            <Field
              label={kind === "percent" ? "Percent off" : "Rupees off"}
              hint={kind === "percent" ? `1 to ${MAX_COUPON_PERCENT}. GST is added after the discount.` : "Taken off the booking total before GST."}
            >
              <input
                required
                type="number"
                inputMode="numeric"
                min={1}
                max={kind === "percent" ? MAX_COUPON_PERCENT : 100000}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Who is it for (optional)" hint="Only for your own reference.">
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} className={inputClass} />
            </Field>
          </div>
          {error && <p className="rounded-lg bg-saffron/10 p-3 text-sm text-saffron">{error}</p>}
          <Button type="submit" disabled={busy === "create"}>
            {busy === "create" ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Make coupon
          </Button>
        </form>
      </Section>

      <Section title={`Recent coupons (${coupons.length})`}>
        {coupons.length === 0 ? (
          <p className="text-sm opacity-60">No coupons yet.</p>
        ) : (
          <ul className="divide-y divide-foreground/10">
            {coupons.map((c) => {
              const st = statusOf(c, now);
              return (
                <li key={c.code} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      <Ticket size={14} className="opacity-50" />
                      <span className="font-mono tracking-wider">{prettyCode(c.code)}</span>
                      <span className="text-sm font-normal opacity-70">{couponLabel(c.kind, c.value)}</span>
                    </p>
                    <p className="text-xs opacity-60">
                      {[c.note, `made ${clock(c.createdAt)}`].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-xs font-semibold",
                        st.tone === "active" && "bg-forest-light/15 text-forest-light",
                        st.tone === "used" && "bg-royal/15 text-royal-light",
                        st.tone === "expired" && "bg-foreground/10 opacity-70"
                      )}
                    >
                      {st.text}
                    </span>
                    {st.tone === "active" && (
                      <Button size="sm" variant="ghost" className="text-saffron" disabled={busy !== null} onClick={() => revoke(c)}>
                        {busy === c.code ? <Loader2 size={13} className="animate-spin" /> : <X size={13} />} Cancel
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </div>
  );
}
