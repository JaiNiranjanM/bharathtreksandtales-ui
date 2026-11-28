"use client";

import type { UploadedFileRef } from "../trip-schema";

/**
 * Admin uploads go to Cloudflare R2. The server (admin only) hands out a short-lived upload link,
 * then the browser sends the file straight to R2.
 */
interface Presigned {
  uploadUrl: string;
  path: string;
  contentType: string;
  url: string | null;
}

async function upload(kind: "photo" | "source", tripId: string, file: File): Promise<Presigned> {
  const res = await fetch("/api/admin/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, tripId, name: file.name, contentType: file.type, size: file.size }),
  });
  if (res.status === 401) throw new Error("Your login session expired. Please sign in again.");
  const data = (await res.json().catch(() => ({}))) as Partial<Presigned> & { error?: string };
  if (!res.ok || !data.uploadUrl || !data.path || !data.contentType) {
    throw new Error(data.error ?? "Could not start the upload");
  }

  let put: Response;
  try {
    put = await fetch(data.uploadUrl, { method: "PUT", headers: { "Content-Type": data.contentType }, body: file });
  } catch {
    // A blocked browser request almost always means the bucket's CORS rule is missing.
    throw new Error("The upload was blocked. Check the CORS settings on the R2 bucket (see docs/setup-guide.md).");
  }
  if (!put.ok) throw new Error(`Upload failed (${put.status}). Please try again.`);
  return data as Presigned;
}

/** Uploads an itinerary file for AI processing (kept private, read by the server). */
export async function uploadSourceFile(tripId: string, file: File): Promise<UploadedFileRef> {
  const done = await upload("source", tripId, file);
  return { path: done.path, name: file.name, contentType: done.contentType };
}

/** Uploads a trip photo and returns its public address. */
export async function uploadPhoto(tripId: string, file: File): Promise<string> {
  const done = await upload("photo", tripId, file);
  if (!done.url) throw new Error("Upload finished but no address came back.");
  return done.url;
}

export function newTripId() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 20);
}
