import { NextResponse } from "next/server";
import { z } from "zod";
import { adminOnly, fail, zodMessage } from "@/lib/captain/http";
import { MAX_COUPON_PERCENT } from "@/lib/coupons";
import { createCoupon } from "@/lib/coupons-store";

const schema = z
  .object({
    kind: z.enum(["percent", "flat"]),
    value: z.coerce.number().int("Enter a whole number").min(1, "Enter a discount of at least 1"),
    note: z.string().trim().max(80).default(""),
  })
  .refine((d) => d.kind !== "percent" || d.value <= MAX_COUPON_PERCENT, {
    message: `A percentage coupon can be at most ${MAX_COUPON_PERCENT}%`,
    path: ["value"],
  })
  .refine((d) => d.kind !== "flat" || d.value <= 100000, { message: "That amount is too large", path: ["value"] });

/** Makes a coupon: single use, expires 30 minutes after it is made. */
export async function POST(request: Request) {
  const denied = await adminOnly();
  if (denied) return denied;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(zodMessage(parsed.error));
  try {
    return NextResponse.json(await createCoupon(parsed.data));
  } catch (err) {
    console.error("Could not create coupon", err);
    return fail("Could not make the coupon. Please try again.", 500);
  }
}
