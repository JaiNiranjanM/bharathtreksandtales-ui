import { Star } from "lucide-react";
import type { ReviewDoc } from "@/lib/reviews";

const month = (ymd: string) =>
  new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= Math.round(value) ? "fill-gold text-gold" : "text-foreground/25"} />
      ))}
    </span>
  );
}

/** What travellers said about a trip. Only reviews BTT approved are passed in. */
export function ReviewsSection({ reviews, rating, count }: { reviews: ReviewDoc[]; rating: number; count: number }) {
  if (reviews.length === 0) return null;
  return (
    <section>
      <h2 className="border-b border-foreground/10 pb-3 text-sm font-bold uppercase tracking-[0.25em] text-saffron">Traveller reviews</h2>
      <p className="mt-4 flex items-center gap-2 text-sm">
        <Stars value={rating} size={18} />
        <span className="font-semibold">{rating}</span>
        <span className="opacity-60">from {count} {count === 1 ? "review" : "reviews"}</span>
      </p>
      <ul className="mt-4 space-y-4">
        {reviews.map((r) => (
          <li key={r.id} className="rounded-2xl border border-foreground/10 bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">{r.authorName}</p>
              <Stars value={r.rating} />
            </div>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed opacity-80">{r.text}</p>
            <p className="mt-2 text-xs opacity-50">Travelled {month(r.tripDate)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
