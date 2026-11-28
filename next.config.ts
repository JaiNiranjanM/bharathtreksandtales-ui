import type { NextConfig } from "next";

const r2Hosts = (() => {
  try {
    const u = new URL(process.env.R2_PUBLIC_URL ?? "");
    return [{ protocol: u.protocol.replace(":", "") as "https" | "http", hostname: u.hostname }];
  } catch {
    return [];
  }
})();

const nextConfig: NextConfig = {
  // `npm run dev` writes to its own folder so it can never wipe the production build in `.next`
  // (which would make `npm start` fail with "Could not find a production build").
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  // The dev server also gets its own tsconfig, so its generated types never mix with the production ones.
  typescript: {
    tsconfigPath: process.env.NODE_ENV === "development" ? "tsconfig.dev.json" : "tsconfig.json",
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      // Older trip photos uploaded to Firebase Storage.
      { protocol: "https", hostname: "firebasestorage.googleapis.com" },
      // Trip photos uploaded from the admin panel now live on Cloudflare R2 (your media domain).
      ...r2Hosts,
    ],
  },
  // firebase-admin and mammoth are Node-only; keep them out of the bundler.
  serverExternalPackages: ["firebase-admin", "mammoth"],
};

export default nextConfig;
