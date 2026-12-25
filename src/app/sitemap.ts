import type { MetadataRoute } from "next";
import { completedTrips } from "@/lib/completedTrips";
import { SITE_URL } from "@/lib/site";
import { getAllPackages } from "@/lib/trips";

/** Every public page, so search engines find new trips as soon as they are published. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const fixed = ["", "/packages", "/past-trips", "/explore", "/private-trips"].map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: path === "" ? 1 : 0.8,
  }));
  const trips = (await getAllPackages()).map((p) => ({
    url: `${SITE_URL}/packages/${p.slug}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.9,
  }));
  const past = Array.from(new Set(completedTrips.map((t) => t.slug))).map((slug) => ({
    url: `${SITE_URL}/past-trips/${slug}`,
    lastModified: now,
    changeFrequency: "yearly" as const,
    priority: 0.5,
  }));
  return [...fixed, ...trips, ...past];
}
