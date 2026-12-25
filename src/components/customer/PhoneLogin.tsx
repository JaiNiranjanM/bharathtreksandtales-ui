"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut,
  type ConfirmationResult,
} from "firebase/auth";
import { Loader2, Smartphone, ShieldCheck } from "lucide-react";
import { clientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";
import { Button } from "@/components/ui/button";

const RESEND_SECONDS = 30;

function friendly(err: unknown) {
  const code = (err as { code?: string }).code;
  switch (code) {
    case "auth/invalid-phone-number":
      return "That mobile number doesn't look right.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a while and try again.";
    case "auth/invalid-verification-code":
      return "That code is incorrect. Please check and try again.";
    case "auth/code-expired":
      return "That code has expired. Please ask for a new one.";
    case "auth/captcha-check-failed":
    case "auth/missing-recaptcha-token":
      return "We couldn't verify you're human. Please refresh and try again.";
    case "auth/quota-exceeded":
    case "auth/billing-not-enabled":
      return "We can't send OTPs right now. Please try again later or contact BTT.";
    case "auth/operation-not-allowed":
      return "Mobile sign-in isn't switched on yet. Please contact BTT.";
    case "auth/network-request-failed":
      return "Network problem. Check your connection and try again.";
    default:
      return err instanceof Error && !code ? err.message : "Something went wrong. Please try again.";
  }
}

/** Mobile number + OTP sign-in (Firebase phone authentication) that ends in a BTT customer session. */
export function PhoneLogin({ next }: { next: string }) {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [digits, setDigits] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);
  const verifier = useRef<RecaptchaVerifier | null>(null);
  const confirmation = useRef<ConfirmationResult | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  useEffect(() => () => verifier.current?.clear(), []);

  const valid = /^[6-9]\d{9}$/.test(digits);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    if (!valid) return setError("Enter a 10-digit Indian mobile number.");
    setError("");
    setBusy(true);
    try {
      // A fresh invisible reCAPTCHA each time; it can only be used once.
      verifier.current?.clear();
      verifier.current = new RecaptchaVerifier(clientAuth(), "recaptcha-container", { size: "invisible" });
      confirmation.current = await signInWithPhoneNumber(clientAuth(), `+91${digits}`, verifier.current);
      setStep("code");
      setCode("");
      setWait(RESEND_SECONDS);
    } catch (err) {
      verifier.current?.clear();
      verifier.current = null;
      setError(friendly(err));
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (code.length !== 6 || !confirmation.current) return setError("Enter the 6-digit code.");
    setError("");
    setBusy(true);
    try {
      const cred = await confirmation.current.confirm(code);
      const res = await fetch("/api/customer/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: await cred.user.getIdToken() }),
      });
      // The server keeps its own session; the browser's Firebase login isn't needed afterwards.
      await signOut(clientAuth()).catch(() => {});
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Sign-in failed");
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(friendly(err));
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-2xl border border-foreground/10 bg-surface p-8 shadow-xl">
      <div className="flex flex-col items-center text-center">
        <Image src="/btt_logo_icon.webp" alt="" width={40} height={57} className="h-12 w-auto" />
        <h1 className="mt-4 font-heading text-2xl font-bold">Sign in</h1>
        <p className="mt-1 text-sm opacity-60">
          {step === "phone" ? "Use your mobile number. We'll text you a code." : `Enter the code sent to +91 ${digits}`}
        </p>
      </div>

      {!isFirebaseClientConfigured && (
        <p className="mt-6 rounded-lg bg-saffron/10 p-3 text-xs text-saffron">
          Firebase is not configured. Add the NEXT_PUBLIC_FIREBASE_* values to .env.local.
        </p>
      )}

      {step === "phone" ? (
        <form onSubmit={sendCode}>
          <label htmlFor="mobile" className="mt-6 block text-xs font-semibold uppercase tracking-wide opacity-60">
            Mobile number
          </label>
          <div className="mt-1.5 flex items-stretch overflow-hidden rounded-lg border border-foreground/15 focus-within:border-royal-light">
            <span className="flex items-center border-r border-foreground/15 px-3 text-sm opacity-70">+91</span>
            <input
              id="mobile"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              autoFocus
              maxLength={10}
              placeholder="98765 43210"
              value={digits}
              onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").slice(0, 10))}
              suppressHydrationWarning
              className="w-full bg-transparent px-3 py-2.5 text-sm tracking-wider focus:outline-none"
            />
          </div>
          {error && <p className="mt-4 text-sm text-saffron">{error}</p>}
          <Button type="submit" className="mt-6 w-full" disabled={busy || !valid}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Smartphone size={16} />}
            Send OTP
          </Button>
        </form>
      ) : (
        <form onSubmit={verify}>
          <label htmlFor="otp" className="mt-6 block text-xs font-semibold uppercase tracking-wide opacity-60">
            6-digit code
          </label>
          <input
            id="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            suppressHydrationWarning
            className="mt-1.5 w-full rounded-lg border border-foreground/15 bg-transparent px-3 py-2.5 text-center text-lg tracking-[0.5em] focus:border-royal-light focus:outline-none"
          />
          {error && <p className="mt-4 text-sm text-saffron">{error}</p>}
          <Button type="submit" className="mt-6 w-full" disabled={busy || code.length !== 6}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
            Verify &amp; sign in
          </Button>
          <div className="mt-4 flex items-center justify-between text-xs opacity-70">
            <button
              type="button"
              onClick={() => {
                setStep("phone");
                setError("");
              }}
              className="cursor-pointer hover:opacity-100"
            >
              Change number
            </button>
            <button
              type="button"
              disabled={wait > 0 || busy}
              onClick={() => sendCode()}
              className="cursor-pointer enabled:hover:opacity-100 disabled:cursor-default disabled:opacity-50"
            >
              {wait > 0 ? `Resend in ${wait}s` : "Resend code"}
            </button>
          </div>
        </form>
      )}

      <div id="recaptcha-container" />
      <p className="mt-6 text-center text-[11px] opacity-50">
        By continuing you agree to be contacted by BTT about your bookings. Standard SMS rates may apply.
      </p>
    </div>
  );
}
