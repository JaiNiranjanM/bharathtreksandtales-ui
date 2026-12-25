"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/** What to call a trip by how often it has been run. */
export function runsTitle(count: number) {
  if (count <= 1) return "Maiden journey";
  if (count === 2) return "Walked twice";
  if (count <= 4) return "Trail favourite";
  return "A BTT classic";
}

/** One saffron summit flag per time the trip has been run. */
function Flag({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 22" className={className} aria-hidden>
      <line x1="3" y1="2" x2="3" y2="21" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M3.8 2.5 L14.5 6.5 L3.8 11 Z" fill="currentColor" />
    </svg>
  );
}

const MAX_CARD_FLAGS = 6;

/** Compact version for trip cards: a row of flags and "Done 2×". */
export function RunsBadge({ count, className }: { count: number; className?: string }) {
  const shown = Math.min(count, MAX_CARD_FLAGS);
  return (
    <div
      className={cn("flex items-center gap-2 text-xs", className)}
      title={`We have run this trip ${count} ${count === 1 ? "time" : "times"}`}
    >
      <span className="flex items-end -space-x-0.5 text-saffron">
        {Array.from({ length: shown }).map((_, i) => (
          <Flag key={i} className="h-4 w-3" />
        ))}
        {count > shown && <span className="ml-1.5 font-semibold">+{count - shown}</span>}
      </span>
      <span className="font-semibold">{count === 1 ? "Maiden journey" : `Done ${count}×`}</span>
    </div>
  );
}

// Summit points along the ridge, tallest first, so a new run always plants a flag on the next peak.
const PEAKS: [number, number][] = [
  [250, 38],
  [430, 54],
  [80, 68],
  [520, 84],
  [340, 82],
  [160, 92],
  [585, 74],
  [20, 96],
];
const RIDGE = "M0 150 L0 104 L20 96 L80 68 L160 92 L250 38 L340 82 L430 54 L520 84 L585 74 L600 80 L600 150 Z";

/** Detail-page version: a ridge line with a flag planted on a summit for every run. */
export function TrailLog({
  count,
  dates,
}: {
  count: number;
  /** Labels for the runs we have a report for, oldest first. */
  dates: string[];
}) {
  const shown = Math.min(count, PEAKS.length);
  return (
    <div className="overflow-hidden rounded-2xl border border-foreground/10 bg-surface">
      <div className="flex flex-wrap items-end justify-between gap-3 px-6 pt-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-saffron">{runsTitle(count)}</p>
          <p className="mt-1 font-heading text-2xl font-bold">
            <span className="text-4xl text-saffron">{count}</span>{" "}
            {count === 1 ? "time" : "times"} walked by BTT trekkers
          </p>
        </div>
      </div>

      <svg viewBox="0 0 600 150" className="mt-2 block w-full" role="img" aria-label={`${count} flags on a mountain ridge, one for each time we ran this trip`}>
        <defs>
          <linearGradient id="trail-ridge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--color-forest)" stopOpacity="0.35" />
            <stop offset="1" stopColor="var(--color-forest)" stopOpacity="0.05" />
          </linearGradient>
        </defs>
        <path d={RIDGE} fill="url(#trail-ridge)" />
        <path d={RIDGE.replace(/ L600 150 Z$/, "").replace(/^M0 150 L0 104/, "M0 104")} fill="none" stroke="var(--color-forest)" strokeOpacity="0.5" strokeWidth="1.5" strokeLinejoin="round" />
        {PEAKS.slice(0, shown).map(([x, y], i) => (
          <motion.g
            key={i}
            style={{ transformOrigin: `${x}px ${y}px` }}
            className="text-saffron"
            initial={{ opacity: 0, scale: 0.2, y: 8 }}
            whileInView={{ opacity: 1, scale: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.15 * i, type: "spring", stiffness: 260, damping: 16 }}
          >
            <line x1={x} y1={y} x2={x} y2={y - 34} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d={`M${x + 1} ${y - 34} L${x + 22} ${y - 27} L${x + 1} ${y - 19} Z`} fill="currentColor" />
            <text x={x + 5} y={y - 24} fontSize="7" fontWeight="700" fill="white">
              {i + 1}
            </text>
          </motion.g>
        ))}
      </svg>
      {count > PEAKS.length && (
        <p className="px-6 pb-2 text-xs font-semibold text-saffron">+{count - PEAKS.length} more flags planted</p>
      )}

      {dates.length > 0 && (
        <ol className="flex flex-wrap gap-2 px-6 pb-5 text-xs">
          {dates.map((d, i) => (
            <li key={d} className="rounded-full border border-saffron/30 bg-saffron/5 px-3 py-1">
              <span className="font-semibold text-saffron">#{i + 1}</span> {d}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
