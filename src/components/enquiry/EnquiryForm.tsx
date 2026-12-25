"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/captain/client";

const input =
  "w-full rounded-lg border border-foreground/15 bg-transparent px-3 py-2 text-sm focus:border-royal focus:outline-none";

/** "Plan a private group trip": a short request that goes to BTT, who call back with a plan and a price. */
export function EnquiryForm({ defaultDestination = "" }: { defaultDestination?: string }) {
  const [v, setV] = useState({
    name: "",
    phone: "",
    email: "",
    destination: defaultDestination,
    groupSize: "",
    dates: "",
    budget: "",
    notes: "",
    website: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setV((cur) => ({ ...cur, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/api/public/enquiry", "POST", { ...v, groupSize: Number(v.groupSize) });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-forest-light/40 bg-forest-light/10 p-8 text-center">
        <CheckCircle2 size={40} className="mx-auto text-forest-light" />
        <h2 className="mt-3 font-heading text-2xl font-bold">Request received</h2>
        <p className="mx-auto mt-2 max-w-md text-sm opacity-80">
          Thank you! The BTT team will call you soon with a plan and a price for your group.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-foreground/10 bg-surface p-6">
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={v.website} onChange={set("website")} />
        </label>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block font-medium">Your name</span>
          <input required value={v.name} onChange={set("name")} className={input} autoComplete="name" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">Phone</span>
          <input required value={v.phone} onChange={set("phone")} className={input} inputMode="tel" autoComplete="tel" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">Email (optional)</span>
          <input type="email" value={v.email} onChange={set("email")} className={input} autoComplete="email" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">Where do you want to go?</span>
          <input required value={v.destination} onChange={set("destination")} className={input} placeholder="Trek, temple circuit, place..." />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">How many people?</span>
          <input required type="number" min={2} value={v.groupSize} onChange={set("groupSize")} className={input} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">Preferred dates</span>
          <input value={v.dates} onChange={set("dates")} className={input} placeholder="e.g. a weekend in March" />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium">Budget per person (optional)</span>
          <input value={v.budget} onChange={set("budget")} className={input} placeholder="e.g. around 5,000" />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium">Anything else we should know</span>
          <textarea
            value={v.notes}
            onChange={set("notes")}
            rows={4}
            className={input}
            placeholder="Age group, fitness level, food needs, a company or college group..."
          />
        </label>
      </div>
      {error && <p className="text-sm text-saffron">{error}</p>}
      <Button type="submit" variant="saffron" size="lg" disabled={busy}>
        {busy ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
        Send request
      </Button>
    </form>
  );
}
