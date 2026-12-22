import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Phone, Users } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { AccountClient } from "@/components/customer/AccountClient";
import { BalancePanel } from "@/components/payments/BalancePanel";
import { PaymentPanel } from "@/components/payments/PaymentPanel";
import { requireCustomerPage } from "@/lib/customer/auth";
import { listCustomerBookings } from "@/lib/customer/store";
import { formatINR } from "@/lib/utils";

export const metadata: Metadata = { title: "My account | Bharath Treks & Tales" };

const prettyDate = (ymd: string) =>
  new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default async function AccountPage() {
  const me = await requireCustomerPage();
  const bookings = await listCustomerBookings(me.uid).catch(() => []);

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
