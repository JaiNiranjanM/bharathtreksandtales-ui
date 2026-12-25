import "server-only";
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * File storage on Cloudflare R2 (S3 compatible). Two buckets:
 *  - "public":  trip photos, served from R2_PUBLIC_URL (your media domain)
 *  - "private": itinerary uploads and captain bills, only reachable through short-lived signed links
 */
export type Area = "public" | "private";

export const R2_ENV_NAMES = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET_PHOTOS",
  "R2_BUCKET_PRIVATE",
  "R2_PUBLIC_URL",
] as const;

export function r2Configured() {
  return R2_ENV_NAMES.every((n) => Boolean(process.env[n]?.trim()));
}

function assertConfigured() {
  const missing = R2_ENV_NAMES.filter((n) => !process.env[n]?.trim());
  if (missing.length) {
    throw new Error(`File storage (Cloudflare R2) is not set up. Missing: ${missing.join(", ")}.`);
  }
}

let cached: S3Client | null = null;
function client() {
  assertConfigured();
  cached ??= new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
    // Newer SDK versions add checksum headers that break browser uploads to presigned links.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return cached;
}

const bucketOf = (area: Area) => (area === "public" ? process.env.R2_BUCKET_PHOTOS! : process.env.R2_BUCKET_PRIVATE!);

/** The address a public photo is served from. */
export function publicUrl(key: string) {
  const base = (process.env.R2_PUBLIC_URL ?? "").trim().replace(/\/+$/, "");
  return `${base}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

/** A short-lived link the browser can PUT one file to. The file type must match what is signed. */
export async function presignUpload(area: Area, key: string, contentType: string, expiresInSec = 600) {
  return getSignedUrl(client(), new PutObjectCommand({ Bucket: bucketOf(area), Key: key, ContentType: contentType }), {
    expiresIn: expiresInSec,
    // Sign the content type so a link can't be reused for another kind of file.
    signableHeaders: new Set(["content-type"]),
  });
}

export async function putObject(area: Area, key: string, body: Buffer, contentType: string) {
  await client().send(
    new PutObjectCommand({
      Bucket: bucketOf(area),
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: area === "public" ? "public, max-age=31536000, immutable" : "private, max-age=0",
    })
  );
}

export async function getObjectBuffer(area: Area, key: string): Promise<Buffer> {
  const res = await client().send(new GetObjectCommand({ Bucket: bucketOf(area), Key: key }));
  if (!res.Body) throw new Error(`File not found: ${key}`);
  return Buffer.from(await res.Body.transformToByteArray());
}

/** A link that lets someone read one private file for a short time. */
export async function signedReadUrl(area: Area, key: string, expiresInSec = 20 * 60) {
  return getSignedUrl(client(), new GetObjectCommand({ Bucket: bucketOf(area), Key: key }), { expiresIn: expiresInSec });
}

export async function deleteKeys(area: Area, keys: string[]) {
  for (let i = 0; i < keys.length; i += 1000) {
    await client().send(
      new DeleteObjectsCommand({
        Bucket: bucketOf(area),
        Delete: { Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })), Quiet: true },
      })
    );
  }
}

/** Deletes everything whose key starts with the prefix, in one bucket. */
export async function deletePrefix(area: Area, prefix: string) {
  let token: string | undefined;
  do {
    const page = await client().send(
      new ListObjectsV2Command({ Bucket: bucketOf(area), Prefix: prefix, ContinuationToken: token })
    );
    const keys = (page.Contents ?? []).map((o) => o.Key!).filter(Boolean);
    if (keys.length) await deleteKeys(area, keys);
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
}
