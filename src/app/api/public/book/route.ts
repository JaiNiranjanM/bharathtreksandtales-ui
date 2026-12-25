import { after, NextResponse } from "next/server";
import { fail, siteOrigin, zodMessage } from "@/lib/captain/http";
import { clientIp, rateLimited } from "@/lib/captain/rateLimit";
import { RegistrationError, batchForBooking, registerTravellers } from "@/lib/captain/registration";
import { bookSubmitSchema } from "@/lib/captain/schemas";
import { getCustomerSession } from "@/lib/customer/auth";
import { addCustomerBooking } from "@/lib/customer/store";
import { CouponError, redeemCoupon, releaseCoupon, type CouponDoc } from "@/lib/coupons-store";
import { type CreditPart, ReferralError, checkReferral, isReferralCode, reserveCredit, restoreCredit } from "@/lib/referrals";
import { isFirebaseConfigured } from "@/lib/firebase/admin";
import { notifyRegistration } from "@/lib/notify";
import { isCashfreeConfigured } from "@/lib/payments/cashfree";
import { startPayment, type PaymentSession } from "@/lib/payments/store";
import { pickAddOns, priceBooking, todayIST } from "@/lib/pricing";
import { getTrip } from "@/lib/trips";
import { pricingOf } from "@/lib/trip-doc";

/** A booking made on a trip page. Saved against that trip's batch for the chosen date, as pending until BTT confirms. */
export async function POST(request: Request) {
  if (rateLimited(`book:${clientIp(request)}`, 10, 60 * 60 * 1000)) {
    return fail("Too many attempts. Please try again in a while.", 429);
  }

  const raw = await request.json().catch(() => null);
  if (raw && typeof raw === "object" && "website" in raw && raw.website) return NextResponse.json({ ref: "000000" });

  const parsed = bookSubmitSchema.safeParse(raw);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const { tripId, date, contact, travellers, coupon: couponInput, addOns: addOnIds, signature } = parsed.data;

  // Malformed and bot submissions were turned away above without touching the database.
  if (!isFirebaseConfigured()) return fail("Booking is not available right now. Please contact BTT.", 503);

  // Only a published trip and one of its listed future dates can take bookings.
  const trip = await getTrip(tripId);
  if (!trip || trip.status !== "published" || !(trip.departures ?? []).includes(date) || date < todayIST()) {
    return fail("This date is not open for booking. Please choose another date or contact BTT.", 400);
  }

  // A coupon only matters when the booking is paid online. It is used up now, before seats are saved, so the amount
  // the customer sees is the amount they pay; it is given back if the booking or the payment does not go through.
  const rate = trip.discountPrice || trip.price || 0;
  let me: Awaited<ReturnType<typeof getCustomerSession>> = null;
  try {
    me = await getCustomerSession();
  } catch {
    /* a guest booking is fine */
  }
  let coupon: CouponDoc | null = null;
  let referral: Awaited<ReturnType<typeof checkReferral>> | null = null;
  if (couponInput && isReferralCode(couponInput) && isCashfreeConfigured() && rate > 0) {
    // A friend's referral code takes the place of a coupon. It needs a signed-in customer on their first booking.
    if (!me) return fail("Please sign in to use a referral code.", 401);
    try {
      referral = await checkReferral(couponInput, me.uid);
    } catch (err) {
      if (err instanceof ReferralError) return fail(err.message, 400);
      console.error("Referral failed", err);
      return fail("Could not check the referral code. Please try again.", 500);
    }
  } else if (couponInput && isCashfreeConfigured() && rate > 0) {
    try {
      coupon = await redeemCoupon(couponInput, `${contact.name} ${contact.phone}`.slice(0, 80));
    } catch (err) {
      if (err instanceof CouponError) return fail(err.message, 400);
      console.error("Coupon failed", err);
      return fail("Could not check the coupon. Please try again.", 500);
    }
  }
  let couponKept = false;

  try {
    const batch = await batchForBooking(trip, date);
    if (batch.settledAt) return fail("Booking for this date has closed. Please contact BTT.", 409);
    const rules = pricingOf(trip);
    const chosenAddOns = pickAddOns(rules, addOnIds);
    const result = await registerTravellers(batch.id, {
      source: "website",
      contact,
      travellers,
      addOns: chosenAddOns.map((a) => a.label),
      signature,
      ip: clientIp(request),
    });
    const { submissionId, ...publicResult } = result;
    let payment: PaymentSession | null = null;
    if (result.added > 0) {
      const customerUid = me?.uid ?? null;

      // Online payment: the amount is worked out here from the trip's rate, never taken from the browser.
      // If payment cannot be set up, the booking still stands as a request and BTT follows up.
      if (isCashfreeConfigured() && rate > 0) {
        let creditUsed = 0;
        let creditParts: CreditPart[] = [];
        try {
          const quote = (discount: { kind: "flat"; value: number } | { kind: "percent" | "flat"; value: number } | null) =>
            priceBooking({ rate, seats: result.added, date, rules, addOnIds, coupon: discount });
          let discount: { kind: "percent" | "flat"; value: number } | null = coupon
            ? { kind: coupon.kind, value: coupon.value }
            : referral
              ? { kind: "flat", value: referral.off }
              : null;
          // With no coupon or referral code, a customer's referral credit is used up on this booking.
          if (!discount && customerUid) {
            const reserved = await reserveCredit(customerUid, quote(null).subtotal - 1);
            creditUsed = reserved.total;
            creditParts = reserved.parts;
            if (creditUsed > 0) discount = { kind: "flat", value: creditUsed };
          }
          const price = quote(discount);
          payment = await startPayment({
            ref: result.ref,
            batchId: batch.id,
            submissionId,
            tripId: trip.id,
            tripTitle: batch.tripTitle,
            date: batch.startDate,
            seats: result.added,
            price,
            couponCode: coupon?.code ?? referral?.code ?? null,
            referrerUid: referral?.referrerUid ?? null,
            creditUsed,
            creditParts,
            addOns: chosenAddOns.map((a) => a.label),
            contact,
            customerUid,
          });
          couponKept = coupon !== null;
        } catch (err) {
          console.error("Could not start payment", err);
          if (creditParts.length && customerUid) await restoreCredit(customerUid, creditParts).catch(() => {});
        }
      }

      // A signed-in customer also gets the booking on their account page. Never let this hold up the booking.
      if (customerUid) {
        try {
          await addCustomerBooking(customerUid, {
            ref: result.ref,
            tripId: trip.id,
            tripTitle: batch.tripTitle,
            date: batch.startDate,
            travellers: result.added,
            createdAt: Date.now(),
            ...(payment
              ? {
                  orderId: payment.orderId,
                  amount: payment.amount,
                  paid: false,
                  ...(payment.kind === "advance"
                    ? { total: payment.amount + payment.balance, balance: payment.balance, ...(payment.balanceDueDate ? { balanceDueDate: payment.balanceDueDate } : {}) }
                    : {}),
                }
              : {}),
          });
        } catch (err) {
          console.error("Could not save booking to customer account", err);
        }
      }
      // Tell BTT after the visitor has their answer, so a slow email or WhatsApp never holds them up.
      const adminUrl = `${siteOrigin(request)}/admin/batches/${batch.id}`;
      after(() =>
        notifyRegistration({
          source: "website",
          tripTitle: batch.tripTitle,
          date: batch.startDate,
          count: result.added,
          contactName: contact.name,
          ref: result.ref,
          seatsLeft: result.seatsLeft,
          adminUrl,
        })
      );
    }
    return NextResponse.json({ ...publicResult, payment });
  } catch (err) {
    if (err instanceof RegistrationError) return fail(err.message, 409);
    console.error("Booking failed", err);
    return fail("Could not save your booking. Please try again.", 500);
  } finally {
    if (coupon && !couponKept) await releaseCoupon(coupon.code);
  }
}
