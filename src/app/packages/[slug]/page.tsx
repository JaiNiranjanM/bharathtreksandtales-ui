import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { PackageDetailView } from "@/components/packages/PackageDetailView";
import { getRelatedPackages } from "@/lib/data";
import { getAllPackages, getPackageBySlug } from "@/lib/trips";
import { isFirebaseConfigured } from "@/lib/firebase/admin";
import { getApprovedReviews } from "@/lib/reviews";
import { SITE_URL, absoluteUrl } from "@/lib/site";

// New trips published from the admin panel render on first visit and are then cached.
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await getAllPackages()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const pkg = await getPackageBySlug((await params).slug);
  if (!pkg) return {};
  const description = pkg.overview || pkg.highlights.slice(0, 3).join(" · ");
  return {
    title: `${pkg.title} | Bharath Treks & Tales`,
    description,
    alternates: { canonical: `/packages/${pkg.slug}` },
    openGraph: {
      type: "website",
      title: pkg.title,
      description,
      url: `/packages/${pkg.slug}`,
      images: pkg.image ? [{ url: absoluteUrl(pkg.image), alt: pkg.title }] : undefined,
    },
    twitter: { card: "summary_large_image", title: pkg.title, description },
  };
}

export default async function PackageDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const all = await getAllPackages();
  const pkg = all.find((p) => p.slug === slug);
  if (!pkg) notFound();

  const reviews = isFirebaseConfigured() ? await getApprovedReviews(pkg.id).catch(() => []) : [];

  // Structured data so Google can show the trip with its price, dates and rating.
  const tripLd = {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name: pkg.title,
    description: pkg.overview || pkg.highlights.slice(0, 3).join(". "),
    url: `${SITE_URL}/packages/${pkg.slug}`,
    image: [pkg.image, ...pkg.gallery].filter(Boolean).map(absoluteUrl),
    touristType: pkg.category,
    provider: { "@type": "TravelAgency", name: "Bharath Treks & Tales", url: SITE_URL },
    ...(pkg.discountPrice > 0
      ? {
          offers: {
            "@type": "Offer",
            price: pkg.discountPrice,
            priceCurrency: "INR",
            availability: pkg.seatsLeft > 0 ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
            url: `${SITE_URL}/packages/${pkg.slug}`,
          },
        }
      : {}),
    ...(pkg.reviewCount > 0
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: pkg.rating, reviewCount: pkg.reviewCount } }
      : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(tripLd).replace(/</g, "\\u003c") }} />
      <Header />
      <main className="flex-1">
        <PackageDetailView pkg={pkg} related={getRelatedPackages(pkg, all)} reviews={reviews} />
      </main>
      <Footer />
    </>
  );
}
