import type { Metadata } from "next";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { WishlistGrid } from "@/components/packages/WishlistGrid";
import { getAllPackages } from "@/lib/trips";

export const metadata: Metadata = { title: "My wishlist | Bharath Treks & Tales" };

export default async function WishlistPage() {
  const packages = await getAllPackages();
  return (
    <>
      <Header />
      <main className="flex-1 pt-28 pb-20">
        <div className="mx-auto max-w-7xl px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-saffron">Saved trips</p>
          <h1 className="mt-2 font-heading text-3xl font-bold">My wishlist</h1>
          <p className="mt-1 text-sm opacity-60">Tap the heart on any trip to save it here. Sign in to keep your list on every device.</p>
          <WishlistGrid packages={packages} />
        </div>
      </main>
      <Footer />
    </>
  );
}
