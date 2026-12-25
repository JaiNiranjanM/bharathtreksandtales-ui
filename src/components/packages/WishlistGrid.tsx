"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import type { TravelPackage } from "@/lib/data";
import { useAppStore } from "@/lib/store";
import { PackageCard } from "./PackageCard";

/** The trips saved with the heart button. Waits for the browser's saved list before showing anything. */
export function WishlistGrid({ packages }: { packages: TravelPackage[] }) {
  const wishlist = useAppStore((s) => s.wishlist);
  // False while rendering on the server, true in the browser, so the saved list never causes a hydration mismatch.
  const ready = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  if (!ready) return null;

  const saved = packages.filter((p) => wishlist.includes(p.id));
  if (saved.length === 0) {
    return (
      <p className="mt-8 rounded-2xl border border-dashed border-foreground/15 p-8 text-center text-sm opacity-70">
        Nothing saved yet.{" "}
        <Link href="/packages" className="font-semibold text-royal-light underline-offset-2 hover:underline">
          Explore trips
        </Link>
      </p>
    );
  }
  return (
    <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {saved.map((p, i) => (
        <PackageCard key={p.id} pkg={p} index={i} />
      ))}
    </div>
  );
}
