import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, MapPin } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { getCustomerSession } from "@/lib/customer/auth";
import { RegistrationForm } from "@/components/registration/RegistrationForm";
import { Button } from "@/components/ui/button";
import { whatsappLink } from "@/lib/contact";
import { prettyDate, seatsLeft } from "@/lib/captain/core";
import { findBatchForTripDate } from "@/lib/captain/store";
import { isCashfreeConfigured } from "@/lib/payments/cashfree";
import { getPackageBySlug } from "@/lib/trips";
import { couponLabel, prettyCode, type CouponKind } from "@/lib/coupons";
import { checkReferral, getReferralInfo, isReferralCode } from "@/lib/referrals";
import { pickAddOns, priceBooking } from "@/lib/pricing";
import { checkCoupon } from "@/lib/coupons-store";
import { formatINR, GST_RATE } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Book your trip | Bharath Treks & Tales",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function BookPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ date?: string; seats?: string; coupon?: string; addons?: string }>;
}) {
  const { slug } = await params;
  const me = await getCustomerSession();
  const { date = "", seats: seatsParam, coupon: couponParam = "", addons: addonsParam = "" } = await searchParams;
  const pkg = await getPackageBySlug(slug);
  if (!pkg) notFound();

  const today = new Date().toISOString().slice(0, 10);
  const open = Boolean(pkg.departures?.includes(date)) && date >= today;
  // Seats left on this date: the batch's own count if it exists, otherwise the trip's full seat count.
  const batch = open ? await findBatchForTripDate(pkg.id, date) : null;
  const left = !open ? null : batch ? seatsLeft(batch) : pkg.seatsLeft;
  const soldOut = open && left === 0;
  const seats = Math.min(8, Math.max(1, Number(seatsParam) || 1), left ?? 8);

  // A coupon from the trip page. Looked at here only to show the price; it is checked and used again when the booking is sent.
  const payOnline = isCashfreeConfigured();
  let coupon: { code: string; kind: CouponKind; value: number } | null = null;
  let isReferral = false;
  let couponProblem = "";
  if (couponParam && payOnline) {
    try {
      if (isReferralCode(couponParam)) {
        if (!me) throw new Error("Please sign in to use a referral code.");
        const r = await checkReferral(couponParam, me.uid);
        coupon = { code: r.code, kind: "flat", value: r.off };
        isReferral = true;
      } else {
        const c = await checkCoupon(couponParam);
        coupon = { code: c.code, kind: c.kind, value: c.value };
      }
    } catch (err) {
      couponProblem = err instanceof Error ? err.message : "That coupon could not be used.";
    }
  }
  // Referral credit earned from friends is used automatically when no coupon or code is applied.
  const credit = !coupon && me && payOnline ? ((await getReferralInfo(me.uid).catch(() => null))?.credit ?? 0) : 0;
  const addOnIds = pickAddOns(pkg.pricing, addonsParam.split(",").filter(Boolean).slice(0, 10)).map((a) => a.id);
  const price = priceBooking({
    rate: pkg.discountPrice,
    seats,
    date,
    rules: pkg.pricing,
    addOnIds,
    coupon: coupon ? { kind: coupon.kind, value: coupon.value } : credit > 0 ? { kind: "flat", value: credit } : null,
  });

  return (
    <>
      <Header />
      <main className="flex-1 pt-28 pb-20">
        <div className="mx-auto max-w-3xl px-6">
          <Link href={`/packages/${slug}`} className="mb-5 inline-flex items-center gap-1.5 text-sm opacity-70 hover:opacity-100">
            <ArrowLeft size={15} /> Back to the trip
          </Link>

          {soldOut ? (
            <div className="rounded-2xl border border-foreground/10 bg-surface p-8">
              <h1 className="font-heading text-2xl font-bold">This date is sold out</h1>
              <p className="mt-2 text-sm opacity-70">
                All seats on {prettyDate(date)} are taken. You can pick another date, or message us to join the waiting list.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button asChild variant="outline">
                  <Link href={`/packages/${slug}`}>Choose another date</Link>
                </Button>
                <Button asChild variant="saffron">
                  <a
                    href={whatsappLink(`Hi Bharath Treks & Tales, "${pkg.title}" on ${prettyDate(date)} is sold out. Please add me to the waiting list.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Join the waiting list
                  </a>
                </Button>
              </div>
            </div>
          ) : !open ? (
            <div className="rounded-2xl border border-foreground/10 bg-surface p-8">
              <h1 className="font-heading text-2xl font-bold">Online booking is not open for this date yet</h1>
              <p className="mt-2 text-sm opacity-70">
                You can still book this trip by messaging us. We will confirm your seats and share the details.
              </p>
              <Button asChild variant="saffron" className="mt-5">
                <a
                  href={whatsappLink(`Hi Bharath Treks & Tales, I'd like to book "${pkg.title}"${date ? ` for ${date}` : ""}.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Book on WhatsApp
                </a>
              </Button>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-foreground/10 bg-surface p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-saffron">Booking</p>
                <h1 className="mt-1 font-heading text-2xl font-bold sm:text-3xl">{pkg.title}</h1>
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm opacity-70">
                  <span className="flex items-center gap-1">
                    <CalendarDays size={14} /> {prettyDate(date)}
                  </span>
                  {pkg.location && (
                    <span className="flex items-center gap-1">
                      <MapPin size={14} /> {pkg.location}
                    </span>
                  )}
                </p>
                <div className="mt-3 space-y-1 text-sm">
                  <p className="flex justify-between gap-4">
                    <span>
                      {seats} {seats === 1 ? "seat" : "seats"} × {formatINR(pkg.discountPrice)}
                    </span>
                    <span>{formatINR(pkg.discountPrice * seats)}</span>
                  </p>
                  {price.earlyBird > 0 && (
                    <p className="flex justify-between gap-4 text-forest-light">
                      <span>Early-bird offer ({price.earlyBirdPercent}%)</span>
                      <span>-{formatINR(price.earlyBird)}</span>
                    </p>
                  )}
                  {price.group > 0 && (
                    <p className="flex justify-between gap-4 text-forest-light">
                      <span>Group discount ({price.groupPercent}%)</span>
                      <span>-{formatINR(price.group)}</span>
                    </p>
                  )}
                  {price.addOnLines.map((l) => (
                    <p key={l.label} className="flex justify-between gap-4 opacity-70">
                      <span>{l.label}</span>
                      <span>+{formatINR(l.amount)}</span>
                    </p>
                  ))}
                  {!coupon && credit > 0 && price.coupon > 0 && (
                    <p className="flex justify-between gap-4 text-forest-light">
                      <span>Referral credit</span>
                      <span>-{formatINR(price.coupon)}</span>
                    </p>
                  )}
                  {coupon && price.coupon > 0 && (
                    <p className="flex justify-between gap-4 text-forest-light">
                      <span>
                        {isReferral ? "Referral code" : "Coupon"} {prettyCode(coupon.code)} ({couponLabel(coupon.kind, coupon.value)})
                      </span>
                      <span>-{formatINR(price.coupon)}</span>
                    </p>
                  )}
                  <p className="flex justify-between gap-4 opacity-70">
                    <span>GST ({GST_RATE * 100}%)</span>
                    <span>+{formatINR(price.gst)}</span>
                  </p>
                  <p className="flex justify-between gap-4 border-t border-foreground/10 pt-1 font-bold">
                    <span>Total (incl. GST)</span>
                    <span>{formatINR(price.total)}</span>
                  </p>
                  {payOnline && price.isAdvance && (
                    <p className="flex justify-between gap-4 rounded-lg bg-saffron/10 p-2 font-semibold">
                      <span>Pay now to confirm your seats</span>
                      <span>{formatINR(price.payNow)}</span>
                    </p>
                  )}
                </div>
                {payOnline && price.isAdvance && (
                  <p className="mt-2 text-xs opacity-70">
                    The balance of {formatINR(price.balance)} is paid later, by {prettyDate(price.balanceDueDate!)}. You can pay it from My account.
                  </p>
                )}
                {couponProblem && <p className="mt-2 text-xs font-medium text-saffron">{couponProblem} The full price applies.</p>}
                {coupon && (
                  <p className="mt-2 text-xs opacity-70">
                    {isReferral
                      ? "This welcome offer is for your first booking. It is applied when you send your details."
                      : "This coupon works once. It is used when you send your details, so finish booking now."}
                  </p>
                )}
                {left !== null && left <= 6 && (
                  <p className="mt-2 text-xs font-medium text-saffron">
                    Only {left} {left === 1 ? "seat" : "seats"} left on this date.
                  </p>
                )}
                <p className="mt-1 text-xs opacity-60">
                  {isCashfreeConfigured()
                    ? "Send your details, then pay securely online with UPI, card or net banking. Your seats are held while you pay."
                    : "Nothing is charged on this page. Send your details and BTT will contact you to confirm your seats and share how to pay."}
                </p>
              </div>

              <div className="mt-6">
                <RegistrationForm
                  endpoint="/api/public/book"
                  extra={{ tripId: pkg.id, date, addOns: addOnIds, ...(coupon ? { coupon: coupon.code } : {}) }}
                  pickupOptions={pkg.pickupLocations}
                  initialPeople={seats}
                  maxPeople={left ?? 8}
                  withContact
                  defaultContact={me ? { name: me.name, phone: me.phone.replace(/^\+91/, ""), email: "" } : undefined}
                  successText="Thank you! BTT will contact you shortly to confirm your seats and share payment details. No payment has been taken yet."
                />
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
