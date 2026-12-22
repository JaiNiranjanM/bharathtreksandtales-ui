import { NextResponse } from "next/server";
import { z } from "zod";
import { adminOnly, fail } from "@/lib/captain/http";
import { setEnquiryStatus } from "@/lib/enquiries";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await adminOnly();
  if (denied) return denied;
  const parsed = z.object({ status: z.enum(["new", "contacted", "closed"]) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Invalid status");
  await setEnquiryStatus((await params).id, parsed.data.status);
  return NextResponse.json({ ok: true });
}
