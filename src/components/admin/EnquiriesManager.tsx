"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Phone, Users } from "lucide-react";
import { cn } from "@/lib/utils";

interface Enquiry {
  id: string;
  name: string;
  phone: string;
  email: string;
  destination: string;
  groupSize: number;
  dates: string;
  budget: string;
  notes: string;
  status: "new" | "contacted" | "closed";
  createdAt: number;
}

const when = (ms: number) =>
  new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });

const STATUSES = [
  ["new", "New"],
  ["contacted", "Contacted"],
  ["closed", "Closed"],
] as const;

export function EnquiriesManager({ enquiries }: { enquiries: Enquiry[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  async function setStatus(id: string, status: Enquiry["status"]) {
    setBusy(id);
    await fetch(`/api/admin/enquiries/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).catch(() => null);
    setBusy(null);
    router.refresh();
  }

  if (enquiries.length === 0) {
    return <p className="rounded-2xl border border-dashed border-foreground/15 p-6 text-center text-sm opacity-70">No requests yet.</p>;
  }

  return (
    <ul className="space-y-3">
      {enquiries.map((e) => {
        const digits = e.phone.replace(/\D/g, "").slice(-10);
        const wa = `https://wa.me/91${digits}?text=${encodeURIComponent(
          `Hi ${e.name}, this is Bharath Treks & Tales about your private trip request for ${e.destination}.`
        )}`;
        return (
          <li key={e.id} className={cn("rounded-2xl border bg-surface p-4", e.status === "new" ? "border-saffron/40" : "border-foreground/10")}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">
                  {e.name} <span className="text-xs font-normal opacity-50">· {when(e.createdAt)}</span>
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <a href={`tel:${e.phone}`} className="flex items-center gap-1 hover:underline">
                    <Phone size={13} /> {e.phone}
                  </a>
                  {e.email && <span className="opacity-70">{e.email}</span>}
                  <span className="flex items-center gap-1 opacity-70">
                    <Users size={13} /> {e.groupSize} people
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a href={wa} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white">
                  WhatsApp
                </a>
                <select
                  value={e.status}
                  disabled={busy === e.id}
                  onChange={(ev) => setStatus(e.id, ev.target.value as Enquiry["status"])}
                  className="rounded-lg border border-foreground/15 bg-transparent px-2 py-1.5 text-xs"
                >
                  {STATUSES.map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="mt-3 text-sm">
              <span className="font-semibold">{e.destination}</span>
              {e.dates && <span className="opacity-70"> · {e.dates}</span>}
              {e.budget && <span className="opacity-70"> · budget {e.budget}</span>}
            </p>
            {e.notes && <p className="mt-1 whitespace-pre-line text-sm opacity-70">{e.notes}</p>}
          </li>
        );
      })}
    </ul>
  );
}
