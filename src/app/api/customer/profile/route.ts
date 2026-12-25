import { NextResponse } from "next/server";
import { z } from "zod";
import { getCustomerSession } from "@/lib/customer/auth";
import { saveCustomerName } from "@/lib/customer/store";
import { fail } from "@/lib/captain/http";

const schema = z.object({ name: z.string().trim().min(2, "Enter your name").max(80) });

export async function PATCH(request: Request) {
  const me = await getCustomerSession();
  if (!me) return fail("Not signed in", 401);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid name");
  await saveCustomerName(me.uid, parsed.data.name);
  return NextResponse.json({ ok: true });
}
