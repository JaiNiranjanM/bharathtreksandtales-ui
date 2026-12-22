"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/captain/client";
import { formatINR } from "@/lib/utils";
import { PaymentPanel, type PaymentSessionInfo } from "./PaymentPanel";

/** "Pay the balance" for a booking whose advance is paid. Opens the balance payment on demand. */
export function BalancePanel({ bookingRef, balance }: { bookingRef: string; balance: number }) {
  const router = useRouter();
  const [session, setSession] = useState<PaymentSessionInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function open() {
    setError("");
    setBusy(true);
    try {
      setSession(await api<PaymentSessionInfo>("/api/payments/balance", "POST", { ref: bookingRef }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (session) {
    return (
      <PaymentPanel
        orderId={session.orderId}
        amount={session.amount}
        session={session}
        autoStart
        onPaid={() => router.refresh()}
      />
    );
  }

  return (
    <div className="space-y-2">
      <Button type="button" variant="saffron" onClick={open} disabled={busy}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Wallet size={16} />}
        Pay balance {formatINR(balance)}
      </Button>
      {error && <p className="text-sm text-saffron">{error}</p>}
    </div>
  );
}
