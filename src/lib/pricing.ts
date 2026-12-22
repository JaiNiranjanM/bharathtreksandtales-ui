import { couponDiscount, type CouponKind } from "./coupons";
import { gstOn } from "./utils";

/** An optional extra a traveller can add to a trip (single room, extra meals...). Set by the admin on each trip. */
export interface AddOn {
  id: string;
  label: string;
  /** Rupees. */
  price: number;
  /** true: charged for every traveller. false: charged once per booking. */
  perPerson: boolean;
}

/** The offers and payment terms the admin sets while posting a trip. Every part is optional. */
export interface PricingRules {
  /** Percent off the trip rate for bookings made on or before `until` (YYYY-MM-DD). */
  earlyBird?: { percent: number; until: string } | null;
  /** Percent off when a booking has at least `minSeats` travellers. The best matching tier applies. */
  groupDiscounts?: { minSeats: number; percent: number }[];
  addOns?: AddOn[];
  /** Pay this percent now to confirm the trip and the rest later. 0 or missing means pay in full. */
  advancePercent?: number;
  /** The balance is due this many days before departure. */
  balanceDueDays?: number;
}

export const DEFAULT_BALANCE_DUE_DAYS = 7;

/** Today in India (YYYY-MM-DD). */
export const todayIST = () => new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);

const DAY = 24 * 60 * 60 * 1000;
const utc = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`);

export const addDaysYmd = (ymd: string, days: number) => new Date(utc(ymd) + days * DAY).toISOString().slice(0, 10);
export const daysBetween = (fromYmd: string, toYmd: string) => Math.round((utc(toYmd) - utc(fromYmd)) / DAY);

export interface PriceLine {
  label: string;
  /** Rupees; negative for a discount. */
  amount: number;
}

export interface PriceBreakdown {
  seats: number;
  rate: number;
  /** Seats x rate, before any offer. */
  base: number;
  earlyBirdPercent: number;
  earlyBird: number;
  groupPercent: number;
  group: number;
  addOnLines: PriceLine[];
  addOns: number;
  /** After offers and add-ons, before any coupon. */
  subtotal: number;
  coupon: number;
  gst: number;
  /** Everything the customer pays across the whole booking, GST included. */
  total: number;
  /** Charged now. Equal to `total` unless an advance applies. */
  payNow: number;
  balance: number;
  /** When the balance is due (YYYY-MM-DD), or null if there is no balance. */
  balanceDueDate: string | null;
  /** True when only an advance is taken now. */
  isAdvance: boolean;
}

/** Add-ons the admin defined, limited to the ids the customer picked. Unknown ids are ignored. */
export function pickAddOns(rules: PricingRules | undefined | null, ids: string[]): AddOn[] {
  const wanted = new Set(ids);
  return (rules?.addOns ?? []).filter((a) => wanted.has(a.id));
}

/**
 * The one place a booking's price is worked out. The browser uses it to show a price and the server uses it to charge,
 * so what the customer sees is what they pay. Order: offers off the rate, then add-ons, then the coupon, then GST.
 */
export function priceBooking(input: {
  rate: number;
  seats: number;
  /** Departure date (YYYY-MM-DD). */
  date: string;
  today?: string;
  rules?: PricingRules | null;
  addOnIds?: string[];
  coupon?: { kind: CouponKind; value: number } | null;
}): PriceBreakdown {
  const { rate, seats, date, rules } = input;
  const today = input.today ?? todayIST();

  const base = rate * seats;

  const eb = rules?.earlyBird;
  const earlyBirdPercent = eb && eb.percent > 0 && today <= eb.until ? eb.percent : 0;
  const earlyBird = Math.round((base * earlyBirdPercent) / 100);

  const tier = (rules?.groupDiscounts ?? [])
    .filter((g) => seats >= g.minSeats && g.percent > 0)
    .sort((a, b) => b.percent - a.percent)[0];
  const groupPercent = tier?.percent ?? 0;
  const group = Math.round(((base - earlyBird) * groupPercent) / 100);

  const addOnLines = pickAddOns(rules, input.addOnIds ?? []).map((a) => ({
    label: a.perPerson ? `${a.label} x ${seats}` : a.label,
    amount: a.price * (a.perPerson ? seats : 1),
  }));
  const addOns = addOnLines.reduce((n, l) => n + l.amount, 0);

  const subtotal = base - earlyBird - group + addOns;
  const coupon = input.coupon ? couponDiscount(input.coupon.kind, input.coupon.value, subtotal) : 0;
  const gst = gstOn(subtotal - coupon);
  const total = subtotal - coupon + gst;

  // An advance only makes sense while the balance is still some way off; otherwise the whole amount is taken now.
  const pct = rules?.advancePercent ?? 0;
  const dueDays = rules?.balanceDueDays ?? DEFAULT_BALANCE_DUE_DAYS;
  const dueDate = addDaysYmd(date, -dueDays);
  const isAdvance = pct >= 1 && pct <= 99 && total > 0 && today < dueDate;
  const payNow = isAdvance ? Math.max(1, Math.round((total * pct) / 100)) : total;

  return {
    seats,
    rate,
    base,
    earlyBirdPercent,
    earlyBird,
    groupPercent,
    group,
    addOnLines,
    addOns,
    subtotal,
    coupon,
    gst,
    total,
    payNow,
    balance: total - payNow,
    balanceDueDate: isAdvance ? dueDate : null,
    isAdvance,
  };
}
