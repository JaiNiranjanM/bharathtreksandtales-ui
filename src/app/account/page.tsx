import type { Metadata } from "next";
import Link from "next/link";
import { Backpack, CalendarDays, MapPin, Phone, Users } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { AccountClient } from "@/components/customer/AccountClient";
import { BalancePanel } from "@/components/payments/BalancePanel";
import { PaymentPanel } from "@/components/payments/PaymentPanel";
import { requireCustomerPage } from "@/lib/customer/auth";
import { listCustomerBookings } from "@/lib/customer/store";
import { ReviewForm } from "@/components/reviews/ReviewForm";
import { getUpcomingTripInfo, type UpcomingTripInfo } from "@/lib/customer/tripInfo";
import { daysBetween, todayIST } from "@/lib/pricing";
import { reviewsByCustomer } from "@/lib/reviews";
import { GOOGLE_REVIEW_URL, SITE_URL } from "@/lib/site";
import { REFERRAL_NEW_OFF, REFERRAL_REWARD, getReferralInfo, prettyReferral } from "@/lib/referrals";
import { formatINR } from "@/lib/utils";

export const metadata: Metadata = { title: "My account | Bharath Treks & Tales" };

const prettyDate = (ymd: string) =>
  new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default async function AccountPage() {
  const me = await requireCustomerPage();
  const bookings = await listCustomerBookings(me.uid).catch(() => []);
  const today = todayIST();
  const referral = await getReferralInfo(me.uid).catch(() => null);
  // Trips the customer has actually taken: the date has passed and the booking was not cancelled.
  const tripsDone = bookings.filter((b) => !b.cancelled && b.date < today).length;
  const reviewed = await reviewsByCustomer(me.uid).catch(() => ({}) as Record<string, string>);
  // Trip details (captain, meeting point, packing list) are shown in the week before a trip.
  const soon = bookings.filter((b) => !b.cancelled && b.date >= today && daysBetween(today, b.date) <= 7);
  const looked = await Promise.all(
    soon.map(async (b) => [b.ref, await getUpcomingTripInfo(b.tripId, b.date).catch(() => null)] as const)
  );
  const info: Record<string, UpcomingTripInfo> = Object.fromEntries(
    looked.filter((x): x is readonly [string, UpcomingTripInfo] => x[1] !== null)
  );

  return (
    <>
      <Header />
      <main className="flex-1 pt-24">
        <div className="mx-auto max-w-2xl space-y-8 px-6 py-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-saffron">My account</p>
            <h1 className="mt-2 font-heading text-3xl font-bold">{me.name ? `Hello, ${me.name}` : "Welcome"}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-sm opacity-70">
              <Phone size={14} /> {me.phone}
            </p>
          </div>

          <section className="rounded-2xl border border-foreground/10 bg-surface p-6">
            <AccountClient initialName={me.name} />
          </section>

          {referral && (
            <section className="rounded-2xl border border-foreground/10 bg-surface p-5">
              <h2 className="font-heading text-lg font-bold">Refer a friend</h2>
              <p className="mt-1 text-sm opacity-70">
                Your friend gets ₹{REFERRAL_NEW_OFF} off their first booking with your code, and you get ₹{REFERRAL_REWARD} credit for each friend who books.
              </p>
              <p className="mt-3 font-mono text-2xl font-bold tracking-widest">{prettyReferral(referral.code)}</p>
              <p className="mt-2 text-sm">
                Credit: <span className="font-semibold text-forest-light">{formatINR(referral.credit)}</span>
                <span className="opacity-60"> · {referral.friends} {referral.friends === 1 ? "friend" : "friends"} booked</span>
              </p>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `Join me on a trek with Bharath Treks & Tales! Use my code ${prettyReferral(referral.code)} for ₹${REFERRAL_NEW_OFF} off your first booking: ${SITE_URL}/packages`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block rounded-full bg-[#25D366] px-4 py-2 text-sm font-semibold text-white"
              >
                Share on WhatsApp
              </a>
              <p className="mt-2 text-xs opacity-60">
                Your credit is taken off your next booking automatically. Each reward is valid for 1 year
                {referral.nextExpiry ? `; the next to expire runs out on ${new Date(referral.nextExpiry).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}` : ""}.
              </p>
            </section>
          )}

          {tripsDone > 0 && (
            <section className="rounded-2xl border border-gold/40 bg-gold/10 p-5">
              <p className="font-heading text-xl font-bold">
                {tripsDone} {tripsDone === 1 ? "trip" : "trips"} done with BTT
              </p>
              <p className="mt-1 text-sm opacity-70">Thank you for travelling with us. Every trip you finish adds to your count.</p>
            </section>
          )}

          <section>
            <h2 className="font-heading text-xl font-bold">My booking requests</h2>
            {bookings.length === 0 ? (
              <p className="mt-3 rounded-2xl border border-dashed border-foreground/15 p-6 text-center text-sm opacity-70">
                No bookings yet while signed in.{" "}
                <Link href="/packages" className="font-semibold text-royal-light underline-offset-2 hover:underline">
                  Explore trips
                </Link>
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {bookings.map((b) => (
                  <li key={b.ref} className="rounded-2xl border border-foreground/10 bg-surface p-4">
                    <p className="font-semibold">{b.tripTitle}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs opacity-70">
                      <span className="flex items-center gap-1">
                        <CalendarDays size={12} /> {prettyDate(b.date)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users size={12} /> {b.travellers} {b.travellers === 1 ? "traveller" : "travellers"}
                      </span>
                      <span>Ref {b.ref}</span>
                      {b.cancelled && <span className="font-semibold text-saffron">Cancelled</span>}
                      {b.amount != null && !b.cancelled && (
                        <span className={b.paid || b.advancePaid ? "font-semibold text-forest-light" : "font-semibold text-saffron"}>
                          {b.paid
                            ? `Paid ${formatINR(b.total ?? b.amount)}`
                            : b.advancePaid
                              ? `Advance paid ${formatINR(b.amount)}`
                              : `${b.balance ? "Advance" : "Payment"} pending ${formatINR(b.amount)}`}
                        </span>
                      )}
                    </p>
                    {info[b.ref] && (
                      <div className="mt-3 space-y-2 rounded-xl bg-royal/10 p-3 text-sm">
                        <p className="font-semibold">
                          Your trip is {daysBetween(today, b.date) === 0 ? "today" : `in ${daysBetween(today, b.date)} ${daysBetween(today, b.date) === 1 ? "day" : "days"}`}
                        </p>
                        {info[b.ref].captains.length > 0 ? (
                          info[b.ref].captains.map((c) => (
                            <p key={c.name} className="flex items-center gap-1.5">
                              <Phone size={13} /> Captain {c.name}
                              {c.phone && (
                                <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="font-semibold text-royal-light hover:underline">
                                  {c.phone}
                                </a>
                              )}
                            </p>
                          ))
                        ) : (
                          <p className="opacity-70">Your captain will be shared with you before the trip.</p>
                        )}
                        {(info[b.ref].departure || info[b.ref].pickups.length > 0) && (
                          <p className="flex items-start gap-1.5">
                            <MapPin size={13} className="mt-0.5 shrink-0" />
                            <span>
                              {info[b.ref].departure && <>Departure: {info[b.ref].departure}. </>}
                              {info[b.ref].pickups.length > 0 && <>Pickup: {info[b.ref].pickups.join(", ")}.</>}
                            </span>
                          </p>
                        )}
                        {info[b.ref].carry.length > 0 && (
                          <p className="flex items-start gap-1.5">
                            <Backpack size={13} className="mt-0.5 shrink-0" />
                            <span>Pack: {info[b.ref].carry.join(", ")}.</span>
                          </p>
                        )}
                      </div>
                    )}
                    {!b.cancelled && b.date < today && (
                      <div className="mt-3">
                        {reviewed[b.ref] ? (
                          <p className="text-sm opacity-70">
                            {reviewed[b.ref] === "approved" ? "Thank you for your review." : "Thank you! Your review will appear once BTT has read it."}
                            {GOOGLE_REVIEW_URL && (
                              <>
                                {" "}
                                <a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-royal-light hover:underline">
                                  Also review us on Google
                                </a>
                              </>
                            )}
                          </p>
                        ) : (
                          <ReviewForm bookingRef={b.ref} />
                        )}
                      </div>
                    )}
                    {b.advancePaid && !b.paid && !b.cancelled && b.balance ? (
                      <div className="mt-3 space-y-2">
                        <p className="text-sm">
                          Balance <span className="font-semibold">{formatINR(b.balance)}</span>
                          {b.balanceDueDate ? ` is due by ${prettyDate(b.balanceDueDate)}.` : " is still to pay."} Your seats are confirmed.
                        </p>
                        <BalancePanel bookingRef={b.ref} balance={b.balance} />
                      </div>
                    ) : null}
                    {b.orderId && b.amount != null && !b.paid && !b.advancePaid && !b.cancelled && (
                      <div className="mt-3">
                        <PaymentPanel orderId={b.orderId} amount={b.amount} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs opacity-60">BTT confirms each request by phone. Your seats are held until then.</p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
