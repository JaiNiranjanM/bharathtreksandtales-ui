import type { Metadata } from "next";
import { CalendarDays, MapPin } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ConsentSignForm } from "@/components/registration/ConsentSignForm";
import { Button } from "@/components/ui/button";
import { prettyDate } from "@/lib/captain/core";
import { getConsentRequest } from "@/lib/captain/consentSign";
import { WHATSAPP_NUMBER } from "@/lib/contact";
import { isFirebaseConfigured } from "@/lib/firebase/admin";

export const metadata: Metadata = {
  title: "Sign your consent | Bharath Treks & Tales",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** The page behind a consent link BTT sends to a traveller they added themselves. */
export default async function ConsentPage({ params }: { params: Promise<{ batch: string; traveller: string; secret: string }> }) {
  const { batch: batchId, traveller: travellerId, secret } = await params;
  const req = isFirebaseConfigured() ? await getConsentRequest(batchId, travellerId, secret) : { state: "invalid" as const };

  return (
    <>
      <Header />
      <main className="flex-1 pt-28 pb-20">
        <div className="mx-auto max-w-3xl px-6">
          {req.state !== "ok" ? (
            <div className="rounded-2xl border border-foreground/10 bg-surface p-8">
              <h1 className="font-heading text-2xl font-bold">
                {req.state === "signed" ? "Your consent is already signed" : "This consent link is not valid"}
              </h1>
              <p className="mt-2 text-sm opacity-70">
                {req.state === "signed"
                  ? "Thank you. Nothing more is needed from you."
                  : "It may have been replaced by a newer link. Please contact BTT and we will send you a new one."}
              </p>
              <Button asChild variant="saffron" className="mt-5">
                <a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noopener noreferrer">
                  Message BTT on WhatsApp
                </a>
              </Button>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-foreground/10 bg-surface p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-saffron">Participant consent</p>
                <h1 className="mt-1 font-heading text-2xl font-bold sm:text-3xl">{req.batch.tripTitle}</h1>
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm opacity-70">
                  <span className="flex items-center gap-1">
                    <CalendarDays size={14} /> {prettyDate(req.batch.startDate)}
                    {req.batch.endDate !== req.batch.startDate && ` to ${prettyDate(req.batch.endDate)}`}
                  </span>
                  {req.batch.location && (
                    <span className="flex items-center gap-1">
                      <MapPin size={14} /> {req.batch.location}
                    </span>
                  )}
                </p>
                <p className="mt-3 text-sm">
                  Consent for <strong>{req.traveller.name}</strong>. BTT has already entered your other details; please read the consent and sign.
                </p>
              </div>
              <div className="mt-6">
                <ConsentSignForm batch={batchId} traveller={travellerId} secret={secret} defaultName={req.traveller.name} />
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
