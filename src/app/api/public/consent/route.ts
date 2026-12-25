import { NextResponse } from "next/server";
import { z } from "zod";
import { fail, zodMessage } from "@/lib/captain/http";
import { clientIp, rateLimited } from "@/lib/captain/rateLimit";
import { ConsentLinkError, signConsentRequest } from "@/lib/captain/consentSign";
import { isFirebaseConfigured } from "@/lib/firebase/admin";

const schema = z.object({
  batch: z.string().min(1).max(120),
  traveller: z.string().min(1).max(120),
  secret: z.string().min(16).max(64),
  consent: z.boolean().refine((v) => v === true, "Please read and agree to the consent first"),
  signature: z.object({
    name: z.string().trim().min(2, "Type your full name to sign").max(120),
    relationship: z.string().trim().max(60).default(""),
  }),
});

/** A traveller signs the consent through the link BTT sent them (for people BTT added themselves). */
export async function POST(request: Request) {
  if (rateLimited(`consent:${clientIp(request)}`, 15, 60 * 60 * 1000)) {
    return fail("Too many attempts. Please try again in a while.", 429);
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(zodMessage(parsed.error));
  if (!isFirebaseConfigured()) return fail("This is not available right now. Please contact BTT.", 503);
  const { batch, traveller, secret, signature } = parsed.data;
  try {
    await signConsentRequest(batch, traveller, secret, signature, clientIp(request));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ConsentLinkError) return fail(err.message, 409);
    console.error("Consent signing failed", err);
    return fail("Could not save your consent. Please try again.", 500);
  }
}
