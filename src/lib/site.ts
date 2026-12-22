/** The public address of the site, used in the sitemap, share previews and structured data. */
export const SITE_URL = (process.env.SITE_URL || "https://bharathtreksandtales.com").replace(/\/$/, "");

/** A path or an already-full address as a full address. */
export const absoluteUrl = (pathOrUrl: string) =>
  /^https?:\/\//.test(pathOrUrl) ? pathOrUrl : `${SITE_URL}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;

/** Where happy travellers are sent to leave a Google review (set GOOGLE_REVIEW_URL). Empty means "not set up". */
export const GOOGLE_REVIEW_URL = process.env.GOOGLE_REVIEW_URL ?? "";
