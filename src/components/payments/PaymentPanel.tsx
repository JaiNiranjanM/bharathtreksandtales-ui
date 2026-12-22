"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, CreditCard, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/captain/client";
import { formatINR } from "@/lib/utils";

export interface PaymentSessionInfo {
  orderId: string;
  paymentSessionId: string;
  mode: "sandbox" | "production";
  amount: number;
  /** "advance" when only the first part of the booking is charged. */
  kind?: "full" | "advance" | "balance";
  balance?: number;
  balanceDueDate?: string | null;
}

interface CashfreeCheckoutResult {
  error?: { message?: string };
  paymentDetails?: unknown;
}
interface CashfreeSdk {
  checkout: (opts: { paymentSessionId: string; redirectTarget: "_modal" }) => Promise<CashfreeCheckoutResult | undefined>;
}
declare global {
  interface Window {
    Cashfree?: (opts: { mode: "sandbox" | "production" }) => CashfreeSdk;
  }
}

const SDK_SRC = "https://sdk.cashfree.com/js/v3/cashfree.js";

function loadSdk(): Promise<void> {
  if (window.Cashfree) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SDK_SRC}"]`);
    const script = existing ?? document.createElement("script");
    script.addEventListener("load", () => resolve());
    script.addEventListener("error", () => reject(new Error("Could not load the payment window. Check your connection and try again.")));
    if (!existing) {
      script.src = SDK_SRC;
      document.head.appendChild(script);
    }
  });
}

/**
 * Pay for a booking with Cashfree. Opens Cashfree's checkout, then asks our server whether the order is paid
 * (the server checks with Cashfree; nothing the browser says counts). Pass `session` to open straight away,
 * or only `orderId` to fetch a fresh session first (for "Pay now" after a closed window).
 */
export function PaymentPanel({
  orderId,
  amount,
  session,
  autoStart = false,
  onPaid,
}: {
  orderId: string;
  amount: number;
  session?: PaymentSessionInfo;
  autoStart?: boolean;
  onPaid?: () => void;
}) {
  const [state, setState] = useState<"idle" | "busy" | "paid">("idle");
  const [error, setError] = useState("");
  const first = useRef<PaymentSessionInfo | undefined>(session);
  const started = useRef(false);

  async function pay() {
    setError("");
    setState("busy");
    try {
      const s = first.current ?? (await api<PaymentSessionInfo>("/api/payments/session", "POST", { orderId }));
      first.current = undefined; // a session is used once; later attempts ask for a fresh one
      await loadSdk();
      if (!window.Cashfree) throw new Error("Could not load the payment window.");
      const result = await window.Cashfree({ mode: s.mode }).checkout({
        paymentSessionId: s.paymentSessionId,
        redirectTarget: "_modal",
      });
      if (result?.error) throw new Error(result.error.message || "The payment did not go through.");

      // Whatever the window said, the server asks Cashfree.
      const check = await api<{ paid: boolean }>("/api/payments/verify", "POST", { orderId });
      if (check.paid) {
        setState("paid");
        onPaid?.();
        return;
      }
      setState("idle");
      setError("The payment was not completed. You can try again.");
    } catch (err) {
      setState("idle");
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  useEffect(() => {
    if (autoStart && !started.current) {
      started.current = true;
      void pay();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state === "paid") {
    return (
      <p className="flex items-center justify-center gap-2 text-sm font-semibold text-forest-light">
        <CheckCircle2 size={18} /> Payment received: {formatINR(amount)}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <Button type="button" variant="saffron" size="lg" onClick={pay} disabled={state === "busy"} className="w-full sm:w-auto">
        {state === "busy" ? <Loader2 size={18} className="animate-spin" /> : <CreditCard size={18} />}
        Pay {formatINR(amount)}
      </Button>
      {error && <p className="text-sm text-saffron">{error}</p>}
    </div>
  );
}
