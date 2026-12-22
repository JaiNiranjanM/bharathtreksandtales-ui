import { NextResponse } from "next/server";
import { z } from "zod";
import { adminOnly, fail } from "@/lib/captain/http";
import { deleteReview, ReviewError, setReviewStatus } from "@/lib/reviews";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  const denied = await adminOnly();
  if (denied) return denied;
  const parsed = z.object({ status: z.enum(["pending", "approved", "rejected"]) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Invalid status");
  try {
    await setReviewStatus((await params).id, parsed.data.status);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ReviewError) return fail(err.message, 404);
    console.error("Review update failed", err);
    return fail("Could not update the review.", 500);
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const denied = await adminOnly();
  if (denied) return denied;
  await deleteReview((await params).id);
  return NextResponse.json({ ok: true });
}
