"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/captain/client";
import { ConsentDialog } from "./ConsentDialog";

const input =
  "w-full rounded-lg border border-foreground/20 bg-transparent px-3 py-2.5 text-sm focus:border-royal-light focus:outline-none";

/** Read, agree and sign the consent for one traveller whose details BTT already filled in. */
export function ConsentSignForm({ batch, traveller, secret, defaultName }: { batch: string; traveller: string; secret: string; defaultName?: string }) {
  const [consent, setConsent] = useState(false);
  const [showConsent, setShowConsent] = useState(false);
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/api/public/consent", "POST", { batch, traveller, secret, consent, signature: { name, relationship } });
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
        <h2 className="mt-3 font-heading text-2xl font-bold">Consent signed</h2>
        <p className="mx-auto mt-2 max-w-md text-sm opacity-80">Thank you. Your signed consent is saved with Bharath Treks &amp; Tales. You do not need to do anything else.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="space-y-3 rounded-2xl bg-foreground/5 p-5 text-sm">
        <p className="opacity-80">
          If the traveller is <strong>under 18</strong>, a parent or guardian must sign for them.
        </p>
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => (e.target.checked ? setShowConsent(true) : setConsent(false))}
            className="mt-1 h-4 w-4 shrink-0"
          />
          <span className="opacity-90">I have read and I agree to the Participant Consent &amp; Declaration of Bharath Treks &amp; Tales.</span>
        </label>
        <p className="pl-7">
          <button type="button" onClick={() => setShowConsent(true)} className="cursor-pointer font-semibold text-royal-light underline">
            Read the full Participant Consent &amp; Declaration
          </button>
        </p>
        {consent && (
          <div className="grid grid-cols-1 gap-4 pl-7 sm:grid-cols-2">
            <label className="block">
              <span className="block text-xs font-semibold uppercase tracking-wide opacity-60">
                Sign: type your full name <span className="text-saffron">*</span>
              </span>
              <input required className={`${input} mt-1.5`} placeholder={defaultName} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold uppercase tracking-wide opacity-60">Relationship (only if signing for a child under 18)</span>
              <input className={`${input} mt-1.5`} value={relationship} onChange={(e) => setRelationship(e.target.value)} />
            </label>
          </div>
        )}
      </div>
      {error && <p className="rounded-xl bg-saffron/10 p-4 text-sm text-saffron">{error}</p>}
      <Button type="submit" variant="saffron" size="lg" disabled={busy || !consent || name.trim().length < 2}>
        {busy ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />} Sign and send
      </Button>
      <ConsentDialog
        open={showConsent}
        onClose={() => setShowConsent(false)}
        onAgree={() => {
          setConsent(true);
          setShowConsent(false);
        }}
      />
    </form>
  );
}
