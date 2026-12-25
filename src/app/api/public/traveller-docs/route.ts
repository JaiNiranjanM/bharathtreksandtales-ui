import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth";
import { DOC_KINDS, DOC_MAX_BYTES, DOC_PREFIX, DOC_TYPES } from "@/lib/captain/docs";
import { clientIp, rateLimited } from "@/lib/captain/rateLimit";
import { presignUpload, r2Configured } from "@/lib/storage/r2";

/**
 * Gives a traveller (or the signed-in admin) a short-lived link to upload one private document straight to R2.
 * Documents are never public: BTT reads them later through signed links.
 */

const bodySchema = z.object({
  kind: z.enum(DOC_KINDS),
  name: z.string().min(1).max(300),
  contentType: z.string().max(120),
  size: z.number().int().positive(),
});

const safeName = (name: string) => name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-60) || "file";

export async function POST(request: Request) {
  const isAdmin = Boolean(await getAdminSession());
  if (!isAdmin && rateLimited(`docs:${clientIp(request)}`, 40, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many uploads. Please try again in a while." }, { status: 429 });
  }
  if (!r2Configured()) {
    return NextResponse.json({ error: "File upload is not available right now. Please contact BTT." }, { status: 503 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid upload request" }, { status: 400 });
  const { kind, name, size } = parsed.data;
  const contentType = parsed.data.contentType.toLowerCase();

  if (!DOC_TYPES[kind].includes(contentType)) {
    return NextResponse.json(
      { error: kind === "photo" ? "The photo must be a JPG, PNG or WebP image." : "Use a JPG, PNG or WebP image, or a PDF." },
      { status: 400 }
    );
  }
  if (size > DOC_MAX_BYTES) return NextResponse.json({ error: "Files can be up to 5 MB." }, { status: 400 });

  const key = `${DOC_PREFIX}${randomBytes(12).toString("base64url")}/${kind}-${Date.now()}-${safeName(name)}`;
  const uploadUrl = await presignUpload("private", key, contentType);
  return NextResponse.json({ uploadUrl, key, contentType });
}
