"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AccountClient({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaved(false);
    setBusy(true);
    const res = await fetch("/api/customer/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const data = (await res?.json().catch(() => ({}))) as { error?: string } | undefined;
      return setError(data?.error ?? "Could not save. Try again.");
    }
    setSaved(true);
    router.refresh();
  }

  async function signOutNow() {
    await fetch("/api/customer/session", { method: "DELETE" });
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={save}>
        <label htmlFor="name" className="block text-xs font-semibold uppercase tracking-wide opacity-60">
          Your name
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
            }}
            maxLength={80}
            autoComplete="name"
            placeholder="Full name"
            suppressHydrationWarning
            className="w-full rounded-lg border border-foreground/15 bg-transparent px-3 py-2.5 text-sm focus:border-royal-light focus:outline-none"
          />
          <Button type="submit" disabled={busy || name.trim().length < 2}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : saved ? <Check size={16} /> : null}
            {saved ? "Saved" : "Save"}
          </Button>
        </div>
        {error && <p className="mt-2 text-sm text-saffron">{error}</p>}
      </form>
      <Button variant="outline" onClick={signOutNow}>
        <LogOut size={16} /> Sign out
      </Button>
    </div>
  );
}
