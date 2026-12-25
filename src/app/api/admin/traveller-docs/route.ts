import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { DOC_KEY_PATTERN } from "@/lib/captain/docs";
import { signedReadUrl } from "@/lib/storage/r2";

/** Opens one traveller document for the signed-in admin through a short-lived link. */
export async function GET(request: Request) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!DOC_KEY_PATTERN.test(key)) return NextResponse.json({ error: "Invalid file" }, { status: 400 });
  const url = await signedReadUrl("private", key, 5 * 60);
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store" } });
}
