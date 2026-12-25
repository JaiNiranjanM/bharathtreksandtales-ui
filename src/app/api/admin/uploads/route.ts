import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth";
import { presignUpload, publicUrl, r2Configured, type Area } from "@/lib/storage/r2";

/** Gives the signed-in admin a short-lived link to upload one file straight to R2. */

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const SOURCE_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];
const MB = 1024 * 1024;

const bodySchema = z.object({
  kind: z.enum(["photo", "source"]),
  tripId: z.string().regex(/^[A-Za-z0-9_-]{8,40}$/),
  name: z.string().min(1).max(300),
  contentType: z.string().max(120),
  size: z.number().int().positive(),
});

const safeName = (name: string) => name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80) || "file";

export async function POST(request: Request) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  if (!r2Configured()) {
    return NextResponse.json({ error: "File storage (Cloudflare R2) is not set up on the server." }, { status: 500 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid upload request" }, { status: 400 });
  const { kind, tripId, name, size } = parsed.data;

  // Some browsers send no type for .md / .docx files, so fall back from the extension.
  let contentType = parsed.data.contentType.toLowerCase();
  if (!contentType) {
    const lower = name.toLowerCase();
    contentType = lower.endsWith(".docx")
      ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      : lower.endsWith(".pdf")
      ? "application/pdf"
      : lower.endsWith(".md")
      ? "text/markdown"
      : "text/plain";
  }

  const allowed = kind === "photo" ? PHOTO_TYPES : SOURCE_TYPES;
  if (!allowed.includes(contentType)) {
    return NextResponse.json(
      { error: kind === "photo" ? "Photos must be JPG, PNG or WebP." : "Use a PDF, Word (.docx), text file or image." },
      { status: 400 }
    );
  }
  const maxMb = kind === "photo" ? 15 : 25;
  if (size > maxMb * MB) return NextResponse.json({ error: `Files can be up to ${maxMb} MB.` }, { status: 400 });

  const area: Area = kind === "photo" ? "public" : "private";
  const folder = kind === "photo" ? "photos" : "source";
  const path = `trips/${tripId}/${folder}/${Date.now()}-${safeName(name)}`;

  const uploadUrl = await presignUpload(area, path, contentType);
  return NextResponse.json({
    uploadUrl,
    path,
    contentType,
    url: kind === "photo" ? publicUrl(path) : null,
  });
}
