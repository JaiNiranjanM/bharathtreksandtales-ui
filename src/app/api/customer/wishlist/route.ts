import { NextResponse } from "next/server";
import { z } from "zod";
import { fail } from "@/lib/captain/http";
import { getCustomerSession } from "@/lib/customer/auth";
import { getWishlist, saveWishlist } from "@/lib/customer/store";

/** The signed-in customer's saved trips. Guests keep theirs on their own device. */
export async function GET() {
  const me = await getCustomerSession();
  if (!me) return fail("Not signed in", 401);
  return NextResponse.json({ ids: await getWishlist(me.uid) });
}

export async function PUT(request: Request) {
  const me = await getCustomerSession();
  if (!me) return fail("Not signed in", 401);
  const parsed = z.object({ ids: z.array(z.string().min(1).max(80)).max(100) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Invalid list");
  await saveWishlist(me.uid, parsed.data.ids);
  return NextResponse.json({ ok: true });
}
