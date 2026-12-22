"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Trash2, X } from "lucide-react";
import { Stars } from "@/components/reviews/ReviewsSection";
import { cn } from "@/lib/utils";

interface Review {
  id: string;
  tripTitle: string;
  authorName: string;
  rating: number;
  text: string;
  status: "pending" | "approved" | "rejected";
  tripDate: string;
  createdAt: number;
}

export function ReviewsManager({ reviews }: { reviews: Review[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  async function act(id: string, run: () => Promise<Response>) {
    setBusy(id);
    await run().catch(() => null);
    setBusy(null);
    router.refresh();
  }
  const setStatus = (id: string, status: Review["status"]) =>
    act(id, () =>
      fetch(`/api/admin/reviews/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) })
    );
  const remove = (id: string) => confirm("Delete this review for good?") && act(id, () => fetch(`/api/admin/reviews/${id}`, { method: "DELETE" }));

  if (reviews.length === 0) {
    return <p className="rounded-2xl border border-dashed border-foreground/15 p-6 text-center text-sm opacity-70">No reviews yet.</p>;
  }
  return (
    <ul className="space-y-3">
      {reviews.map((r) => (
        <li key={r.id} className={cn("rounded-2xl border bg-surface p-4", r.status === "pending" ? "border-saffron/40" : "border-foreground/10")}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">
                {r.authorName} <span className="font-normal opacity-60">on {r.tripTitle}</span>
              </p>
              <Stars value={r.rating} />
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 font-semibold",
                  r.status === "approved" && "bg-forest-light/15 text-forest-light",
                  r.status === "pending" && "bg-saffron/15 text-saffron",
                  r.status === "rejected" && "bg-foreground/10 opacity-70"
                )}
              >
                {r.status === "approved" ? "Shown" : r.status === "pending" ? "Waiting" : "Hidden"}
              </span>
              {r.status !== "approved" && (
                <button
                  disabled={busy === r.id}
                  onClick={() => setStatus(r.id, "approved")}
                  className="flex items-center gap-1 rounded-full bg-forest px-3 py-1.5 font-semibold text-white cursor-pointer"
                >
                  <Check size={13} /> Approve
                </button>
              )}
              {r.status !== "rejected" && (
                <button
                  disabled={busy === r.id}
                  onClick={() => setStatus(r.id, "rejected")}
                  className="flex items-center gap-1 rounded-full border border-foreground/15 px-3 py-1.5 font-semibold cursor-pointer"
                >
                  <X size={13} /> Hide
                </button>
              )}
              <button disabled={busy === r.id} onClick={() => remove(r.id)} aria-label="Delete review" className="opacity-50 hover:opacity-100 cursor-pointer">
                <Trash2 size={15} />
              </button>
            </div>
          </div>
          <p className="mt-2 whitespace-pre-line text-sm opacity-80">{r.text}</p>
        </li>
      ))}
    </ul>
  );
}
