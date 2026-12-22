"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { FileDown, Minus, Phone, Plus, ShieldCheck, Tag } from "lucide-react";
import Link from "next/link";
import { getDepartureOptions, type TravelPackage } from "@/lib/data";
import { formatINR, GST_RATE, cn } from "@/lib/utils";
import { couponLabel, prettyCode, type CouponKind } from "@/lib/coupons";
import { priceBooking } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/icons/SocialIcons";
import { CONTACT_PHONE_DISPLAY, CONTACT_PHONE_E164, whatsappLink } from "@/lib/contact";

export function BookingSidebar({ pkg }: { pkg: TravelPackage }) {
  const options = getDepartureOptions(pkg);
  const dates = options.map((o) => o.label);
  const noDates = options.length === 0;
  const [selectedDate, setSelectedDate] = useState(dates[0]);
  const [pickup, setPickup] = useState(pkg.pickupLocations[0]);
  const [seats, setSeats] = useState(1);
  const [seatsMap, setSeatsMap] = useState<Record<string, number | null>>({});

  // Live seat counts for each date (the page itself is cached, so these are fetched fresh).
  useEffect(() => {
    if (!options.some((o) => o.iso)) return;
    fetch(`/api/public/trips/${pkg.id}/seats`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setSeatsMap(d.seats ?? {}))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pkg.id]);
  const [addOnIds, setAddOnIds] = useState<string[]>([]);
  const [coupon, setCoupon] = useState("");
  const [couponInfo, setCouponInfo] = useState<{ code: string; kind: CouponKind; value: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [checking, setChecking] = useState(false);

  // Coupons are made by BTT for one person and checked on the server; nothing here decides a discount.
  async function applyCoupon() {
    setCouponMsg("");
    setCouponInfo(null);
    if (!coupon.trim()) return;
    setChecking(true);
    try {
      const res = await fetch("/api/coupons/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: coupon }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setCouponMsg(data.error ?? "That coupon could not be used.");
      else setCouponInfo({ code: data.code, kind: data.kind, value: data.value });
    } catch {
      setCouponMsg("Could not check the coupon. Please try again.");
    } finally {
      setChecking(false);
    }
  }

  // Trips with real departure dates take bookings online; the older sample trips send an enquiry instead.
  const selectedIso = options.find((o) => o.label === selectedDate)?.iso ?? null;
  // Seats left on a date: the live count when we have one, otherwise the trip's seat count. null = no limit.
  const leftOn = (iso: string | null) => (iso && iso in seatsMap ? seatsMap[iso] : pkg.seatsLeft);
  const left = leftOn(selectedIso);
  const maxSeats = Math.max(1, Math.min(left ?? 8, 8));
  const rules = pkg.pricing;
  const priced = Boolean(selectedIso);
  const price = priceBooking({
    rate: pkg.discountPrice,
    seats,
    date: selectedIso ?? "9999-12-31",
    rules,
    addOnIds,
    coupon: couponInfo ? { kind: couponInfo.kind, value: couponInfo.value } : null,
  });
  const discount = (pkg.price - pkg.discountPrice) * seats;
  const offers = rules?.addOns ?? [];
  const tiers = [...(rules?.groupDiscounts ?? [])].sort((a, b) => a.minSeats - b.minSeats);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="sticky top-28 rounded-2xl border border-foreground/10 bg-surface p-5 shadow-lg"
    >
      <div className="flex items-baseline justify-between">
        <div>
          <span className="text-xs opacity-50 line-through mr-1.5">{formatINR(pkg.price)}</span>
          <span className="font-heading text-2xl font-bold">{formatINR(pkg.discountPrice)}</span>
        </div>
        <span className="text-xs opacity-60">/person</span>
      </div>

      {left !== null && left <= 6 && (
        <p className="mt-1 text-xs font-medium text-saffron">
          {left === 0 ? "Sold out for this date" : `Only ${left} ${left === 1 ? "seat" : "seats"} left!`}
        </p>
      )}

      <div className="mt-5">
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide opacity-60">
          Select Date
        </label>
        {noDates && <p className="text-sm opacity-70">No dates are open right now. Message us and we will tell you the next one.</p>}
        <div className="flex flex-wrap gap-2">
          {dates.map((d) => (
            <button
              key={d}
              onClick={() => {
                setSelectedDate(d);
                const cap = leftOn(options.find((o) => o.label === d)?.iso ?? null);
                setSeats((s) => Math.max(1, Math.min(s, cap ?? 8, 8)));
              }}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                selectedDate === d
                  ? "border-royal bg-royal text-white"
                  : "border-foreground/15 hover:bg-foreground/5"
              )}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5">
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide opacity-60">
          Pickup Point
        </label>
        <select
          value={pickup}
          onChange={(e) => setPickup(e.target.value)}
          className="w-full rounded-lg border border-foreground/15 bg-transparent px-3 py-2 text-sm focus:outline-none"
        >
          {pkg.pickupLocations.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5">
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide opacity-60">
          Seats
        </label>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSeats((s) => Math.max(1, s - 1))}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-foreground/15 hover:bg-foreground/5 cursor-pointer"
          >
            <Minus size={14} />
          </button>
          <span className="w-6 text-center text-sm font-semibold">{seats}</span>
          <button
            onClick={() => setSeats((s) => Math.min(maxSeats, s + 1))}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-foreground/15 hover:bg-foreground/5 cursor-pointer"
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      {(tiers.length > 0 || (rules?.earlyBird && priced && price.earlyBirdPercent > 0)) && (
        <div className="mt-4 space-y-1 rounded-lg bg-forest-light/10 p-2.5 text-xs text-forest-light">
          {rules?.earlyBird && priced && price.earlyBirdPercent > 0 && (
            <p>Early-bird: {rules.earlyBird.percent}% off if you book by {rules.earlyBird.until}.</p>
          )}
          {tiers.map((t) => (
            <p key={t.minSeats}>
              Groups of {t.minSeats}+ get {t.percent}% off.
            </p>
          ))}
        </div>
      )}

      {offers.length > 0 && (
        <div className="mt-5">
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wide opacity-60">Add-ons</label>
          <div className="space-y-2">
            {offers.map((a) => (
              <label key={a.id} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={addOnIds.includes(a.id)}
                  onChange={(e) => setAddOnIds((cur) => (e.target.checked ? [...cur, a.id] : cur.filter((x) => x !== a.id)))}
                />
                <span className="flex-1">{a.label}</span>
                <span className="text-xs opacity-70">
                  +{formatINR(a.price)}
                  {a.perPerson ? " /person" : ""}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5">
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide opacity-60">
          Coupon Code
        </label>
        <div className="flex gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-foreground/15 px-3 py-2">
            <Tag size={14} className="opacity-50" />
            <input
              value={coupon}
              onChange={(e) => {
                setCoupon(e.target.value.toUpperCase());
                setCouponInfo(null);
                setCouponMsg("");
              }}
              placeholder="BTT-XXXXXX or REF-XXXXXX"
              className="w-full bg-transparent text-sm focus:outline-none"
            />
          </div>
          <button
            onClick={applyCoupon}
            disabled={checking || !coupon.trim()}
            className="rounded-lg bg-forest px-3 text-xs font-semibold text-white cursor-pointer disabled:cursor-default disabled:opacity-50"
          >
            {checking ? "Checking" : "Apply"}
          </button>
        </div>
        {couponInfo && (
          <p className="mt-1.5 text-xs text-forest-light">
            Coupon {prettyCode(couponInfo.code)} applied: {couponLabel(couponInfo.kind, couponInfo.value)}. It works once, so book now.
          </p>
        )}
        {couponMsg && <p className="mt-1.5 text-xs text-saffron">{couponMsg}</p>}
      </div>

      <div className="mt-5 space-y-2 border-t border-foreground/10 pt-4 text-sm">
        <div className="flex justify-between opacity-70">
          <span>
            {formatINR(pkg.discountPrice)} x {seats}
          </span>
          <span>{formatINR(price.base)}</span>
        </div>
        {discount > 0 && (
          <div className="flex justify-between text-forest-light">
            <span>Package discount</span>
            <span>-{formatINR(discount)}</span>
          </div>
        )}
        {price.earlyBird > 0 && (
          <div className="flex justify-between text-forest-light">
            <span>Early-bird offer ({price.earlyBirdPercent}%)</span>
            <span>-{formatINR(price.earlyBird)}</span>
          </div>
        )}
        {price.group > 0 && (
          <div className="flex justify-between text-forest-light">
            <span>Group discount ({price.groupPercent}%)</span>
            <span>-{formatINR(price.group)}</span>
          </div>
        )}
        {price.addOnLines.map((l) => (
          <div key={l.label} className="flex justify-between opacity-70">
            <span>{l.label}</span>
            <span>+{formatINR(l.amount)}</span>
          </div>
        ))}
        {couponInfo && price.coupon > 0 && (
          <div className="flex justify-between text-forest-light">
            <span>Coupon discount</span>
            <span>-{formatINR(price.coupon)}</span>
          </div>
        )}
        <div className="flex justify-between opacity-70">
          <span>GST ({GST_RATE * 100}%)</span>
          <span>+{formatINR(price.gst)}</span>
        </div>
        <div className="flex justify-between border-t border-foreground/10 pt-2 font-heading text-base font-bold">
          <span>Total (incl. GST)</span>
          <span>{formatINR(price.total)}</span>
        </div>
        {priced && price.isAdvance && (
          <div className="rounded-lg bg-saffron/10 p-2.5 text-xs">
            <p className="flex justify-between font-semibold">
              <span>Pay now to confirm</span>
              <span>{formatINR(price.payNow)}</span>
            </p>
            <p className="mt-1 opacity-70">
              Balance {formatINR(price.balance)} is paid later, by {price.balanceDueDate}.
            </p>
          </div>
        )}
      </div>

      {noDates ? (
        <Button asChild variant="saffron" size="lg" className="mt-5 w-full">
          <a
            href={whatsappLink(`Hi Bharath Treks & Tales, when is the next date for "${pkg.title}"?`)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Ask for the next date
          </a>
        </Button>
      ) : left === 0 ? (
        <Button asChild variant="outline" size="lg" className="mt-5 w-full">
          <a
            href={whatsappLink(`Hi Bharath Treks & Tales, "${pkg.title}" on ${selectedDate} is sold out. Please add me to the waiting list.`)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Sold out · Join the waiting list
          </a>
        </Button>
      ) : (
        <Button asChild variant="saffron" size="lg" className="mt-5 w-full">
          {selectedIso ? (
            <Link href={`/packages/${pkg.slug}/book?date=${selectedIso}&seats=${seats}${couponInfo ? `&coupon=${couponInfo.code}` : ""}${addOnIds.length ? `&addons=${addOnIds.join(",")}` : ""}`}>Book Now</Link>
          ) : (
            <a
              href={whatsappLink(
                `Hi Bharath Treks & Tales, I'd like to book "${pkg.title}" on ${selectedDate} for ${seats} ${seats === 1 ? "person" : "people"}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              Book Now
            </a>
          )}
        </Button>
      )}

      <div className="mt-3 space-y-2.5">
        <a
          href={whatsappLink(
            `Hi Bharath Treks & Tales, I'd like to enquire about "${pkg.title}"${
              pkg.duration ? ` (${pkg.duration})` : ""
            }${selectedDate ? ` on ${selectedDate}` : ""} for ${seats} ${seats === 1 ? "person" : "people"}.`
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] text-sm font-semibold text-white shadow-lg shadow-[#25D366]/25 transition-all hover:-translate-y-0.5 hover:brightness-105"
        >
          <WhatsAppIcon size={18} /> Enquire on WhatsApp
        </a>
        <a
          href={`tel:${CONTACT_PHONE_E164}`}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-foreground/15 text-sm font-semibold transition-colors hover:bg-foreground/5"
        >
          <Phone size={16} /> {CONTACT_PHONE_DISPLAY}
        </a>
        <a
          href={`/api/packages/${pkg.slug}/itinerary`}
          download
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-foreground/25 text-sm font-semibold opacity-80 transition-all hover:bg-foreground/5 hover:opacity-100"
        >
          <FileDown size={16} /> Download Itinerary
        </a>
      </div>

      <Link
        href={`/private-trips?trip=${encodeURIComponent(pkg.title)}`}
        className="mt-3 block text-center text-xs font-medium text-royal-light hover:underline"
      >
        Going as a private group? Plan a custom trip
      </Link>

      <p className="mt-3 flex items-center justify-center gap-1.5 text-xs opacity-60">
        <ShieldCheck size={13} /> Secure payments via UPI, Cards & Netbanking
      </p>
    </motion.div>
  );
}
