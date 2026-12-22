import { after, NextResponse } from "next/server";
import { fail, siteOrigin, zodMessage } from "@/lib/captain/http";
import { clientIp, rateLimited } from "@/lib/captain/rateLimit";
import { createEnquiry, enquirySchema } from "@/lib/enquiries";
import { isFirebaseConfigured } from "@/lib/firebase/admin";
import { notifyAdmin } from "@/lib/notify";

/** A request for a private or customised group trip. Saved for the admin, who is told straight away. */
export async function POST(request: Request) {
  if (rateLimited(`enquiry:${clientIp(request)}`, 5, 60 * 60 * 1000)) return fail("Too many requests. Please try again in a while.", 429);
  const raw = await request.json().catch(() => null);
  if (raw && typeof raw === "object" && "website" in raw && raw.website) return NextResponse.json({ ok: true });

  const parsed = enquirySchema.safeParse(raw);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  if (!isFirebaseConfigured()) return fail("This form is not available right now. Please call or WhatsApp us.", 503);

  try {
    await createEnquiry(parsed.data);
  } catch (err) {
    console.error("Enquiry failed", err);
    return fail("Could not send your request. Please try again.", 500);
  }
  const d = parsed.data;
  const link = `${siteOrigin(request)}/admin/enquiries`;
  after(() =>
    notifyAdmin(
      `Private trip enquiry: ${d.destination}`,
      `New private trip enquiry from ${d.name} (${d.phone}): ${d.destination}, ${d.groupSize} people${d.dates ? `, ${d.dates}` : ""}${
        d.budget ? `, budget ${d.budget}` : ""
      }. See it here: ${link}`
    )
  );
  return NextResponse.json({ ok: true });
}
