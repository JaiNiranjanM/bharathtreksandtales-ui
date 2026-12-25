"use client";

import { Plus, X } from "lucide-react";
import { DEFAULT_BALANCE_DUE_DAYS, type AddOn } from "@/lib/pricing";
import type { TripInput } from "@/lib/trip-schema";
import { Field, Section, inputClass } from "./fields";

type Offers = Pick<TripInput, "earlyBird" | "groupDiscounts" | "addOns" | "advancePercent" | "balanceDueDays">;

const addButton =
  "inline-flex items-center gap-1 rounded-lg border border-dashed border-foreground/25 px-3 py-1.5 text-xs font-medium hover:bg-foreground/5 cursor-pointer";

/** Early-bird price, group discounts, add-ons and the advance, set by the admin while posting a trip and others. */
export function OffersEditor({ value, onChange }: { value: Offers; onChange: (patch: Partial<Offers>) => void }) {
  const groups = value.groupDiscounts ?? [];
  const addOns = value.addOns ?? [];
  const advance = value.advancePercent ?? 0;

  const setAddOn = (i: number, patch: Partial<AddOn>) =>
    onChange({ addOns: addOns.map((a, j) => (j === i ? { ...a, ...patch } : a)) });

  return (
    <Section
      title="Offers, add-ons & advance"
      description="All optional. Customers see these on the trip page and the price is worked out the same way at checkout. GST is added at the end."
    >
      <div className="rounded-lg border border-foreground/10 p-4">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={!!value.earlyBird}
            onChange={(e) =>
              onChange({ earlyBird: e.target.checked ? { percent: 10, until: "" } : null })
            }
          />
          Early-bird discount
        </label>
        {value.earlyBird && (
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Percent off the rate">
              <input
                type="number"
                min={1}
                max={90}
                value={value.earlyBird.percent}
                onChange={(e) => onChange({ earlyBird: { ...value.earlyBird!, percent: Number(e.target.value) } })}
                className={inputClass}
              />
            </Field>
            <Field label="Valid for bookings until" hint="Last day of the offer">
              <input
                type="date"
                value={value.earlyBird.until}
                onChange={(e) => onChange({ earlyBird: { ...value.earlyBird!, until: e.target.value } })}
                className={inputClass}
              />
            </Field>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-foreground/10 p-4">
        <p className="text-sm font-semibold">Group discounts</p>
        <p className="mt-0.5 text-xs opacity-60">For example 4 or more people get 5% off, 8 or more get 10% off.</p>
        <div className="mt-3 space-y-2">
          {groups.map((g, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
              <input
                type="number"
                min={2}
                value={g.minSeats}
                onChange={(e) =>
                  onChange({ groupDiscounts: groups.map((x, j) => (j === i ? { ...x, minSeats: Number(e.target.value) } : x)) })
                }
                className={`${inputClass} !w-20`}
              />
              <span>or more people get</span>
              <input
                type="number"
                min={1}
                max={90}
                value={g.percent}
                onChange={(e) =>
                  onChange({ groupDiscounts: groups.map((x, j) => (j === i ? { ...x, percent: Number(e.target.value) } : x)) })
                }
                className={`${inputClass} !w-20`}
              />
              <span>% off</span>
              <button
                type="button"
                aria-label="Remove group discount"
                onClick={() => onChange({ groupDiscounts: groups.filter((_, j) => j !== i) })}
                className="opacity-50 hover:opacity-100 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
          ))}
          {groups.length < 6 && (
            <button
              type="button"
              className={addButton}
              onClick={() => onChange({ groupDiscounts: [...groups, { minSeats: 4, percent: 5 }] })}
            >
              <Plus size={13} /> Add group discount
            </button>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-foreground/10 p-4">
        <p className="text-sm font-semibold">Add-ons</p>
        <p className="mt-0.5 text-xs opacity-60">Optional extras the customer can tick, such as a single room or extra meals.</p>
        <div className="mt-3 space-y-2">
          {addOns.map((a, i) => (
            <div key={a.id} className="flex flex-wrap items-center gap-2 text-sm">
              <input
                value={a.label}
                placeholder="e.g. Single room"
                onChange={(e) => setAddOn(i, { label: e.target.value })}
                className={`${inputClass} min-w-40 flex-1`}
              />
              <span>₹</span>
              <input
                type="number"
                min={0}
                value={a.price}
                onChange={(e) => setAddOn(i, { price: Number(e.target.value) })}
                className={`${inputClass} !w-24`}
              />
              <select
                value={a.perPerson ? "person" : "booking"}
                onChange={(e) => setAddOn(i, { perPerson: e.target.value === "person" })}
                className={`${inputClass} !w-36`}
              >
                <option value="person">per person</option>
                <option value="booking">per booking</option>
              </select>
              <button
                type="button"
                aria-label="Remove add-on"
                onClick={() => onChange({ addOns: addOns.filter((_, j) => j !== i) })}
                className="opacity-50 hover:opacity-100 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
          ))}
          {addOns.length < 10 && (
            <button
              type="button"
              className={addButton}
              onClick={() =>
                onChange({
                  addOns: [...addOns, { id: `a${Date.now().toString(36)}${addOns.length}`, label: "", price: 0, perPerson: true }],
                })
              }
            >
              <Plus size={13} /> Add an add-on
            </button>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-foreground/10 p-4">
        <p className="text-sm font-semibold">Advance to confirm the trip</p>
        <p className="mt-0.5 text-xs opacity-60">
          The customer pays this share now to hold their seats and the rest later. Leave at 0 to take the full amount upfront.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Advance (% of the total)" hint="0 = pay in full">
            <input
              type="number"
              min={0}
              max={90}
              value={advance}
              onChange={(e) => onChange({ advancePercent: Number(e.target.value) })}
              className={inputClass}
            />
          </Field>
          {advance > 0 && (
            <Field label="Balance due (days before the trip)" hint="Bookings made later than this pay in full">
              <input
                type="number"
                min={0}
                max={120}
                value={value.balanceDueDays ?? DEFAULT_BALANCE_DUE_DAYS}
                onChange={(e) => onChange({ balanceDueDays: Number(e.target.value) })}
                className={inputClass}
              />
            </Field>
          )}
        </div>
      </div>
    </Section>
  );
}
