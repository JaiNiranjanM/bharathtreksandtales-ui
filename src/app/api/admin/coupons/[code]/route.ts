import { NextResponse } from "next/server";
import { adminOnly } from "@/lib/captain/http";
import { revokeCoupon } from "@/lib/coupons-store";

/** Cancels a coupon so it can no longer be used. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const denied = await adminOnly();
  if (denied) return denied;
  await revokeCoupon((await params).code);
  return NextResponse.json({ ok: true });
}
