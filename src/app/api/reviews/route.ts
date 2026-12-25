import { NextResponse } from "next/server";
import { z } from "zod";
import { fail, zodMessage } from "@/lib/captain/http";
import { clientIp, rateLimited } from "@/lib/captain/rateLimit";
import { getCustomerSession } from "@/lib/customer/auth";
import { todayIST } from "@/lib/pricing";
import { createReview, ReviewError } from "@/lib/reviews";

const schema = z.object({
  ref: z.string().trim().min(1).max(20),
  rating: z.number().int().min(1, "Choose a star rating").max(5),
  text: z.string().trim().min(10, "Please write a few words about your trip").max(1500),
});

/** A signed-in customer reviews a trip they have taken. It is shown after BTT approves it. */
export async function POST(request: Request) {
  if (rateLimited(`review:${clientIp(request)}`, 10, 60 * 60 * 1000)) return fail("Too many attempts. Please try again later.", 429);
  const me = await getCustomerSession();
  if (!me) return fail("Please sign in to leave a review.", 401);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(zodMessage(parsed.error));
  try {
    await createReview({ uid: me.uid, name: me.name, ...parsed.data, today: todayIST() });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ReviewError) return fail(err.message, 409);
    console.error("Review failed", err);
    return fail("Could not save your review. Please try again.", 500);
  }
}
