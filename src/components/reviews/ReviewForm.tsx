"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/captain/client";
import { cn } from "@/lib/utils";

/** Rate a trip you have taken. BTT reads it before it goes on the trip page. */
export function ReviewForm({ bookingRef }: { bookingRef: string }) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/api/reviews", "POST", { ref: bookingRef, rating, text });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm font-semibold">How was your trip?</p>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} stars`} onClick={() => setRating(n)} className="cursor-pointer">
            <Star size={26} className={cn(n <= rating ? "fill-gold text-gold" : "text-foreground/25")} />
          </button>
        ))}
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        maxLength={1500}
        placeholder="Tell other travellers what it was like"
        className="w-full rounded-lg border border-foreground/15 bg-transparent px-3 py-2 text-sm focus:border-royal focus:outline-none"
      />
      {error && <p className="text-sm text-saffron">{error}</p>}
      <Button type="submit" size="sm" variant="saffron" disabled={busy || rating === 0 || text.trim().length < 10}>
        {busy && <Loader2 size={14} className="animate-spin" />} Send review
      </Button>
    </form>
  );
}
