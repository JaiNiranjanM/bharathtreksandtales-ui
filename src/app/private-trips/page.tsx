import type { Metadata } from "next";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { EnquiryForm } from "@/components/enquiry/EnquiryForm";

export const metadata: Metadata = {
  title: "Private group trips | Bharath Treks & Tales",
  description: "Plan a private or customised trek or pilgrimage for your family, friends, college or company group.",
};

export default async function PrivateTripsPage({ searchParams }: { searchParams: Promise<{ trip?: string }> }) {
  const { trip = "" } = await searchParams;
  return (
    <>
      <Header />
      <main className="flex-1 pt-28 pb-20">
        <div className="mx-auto max-w-3xl px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-saffron">Customised trips</p>
          <h1 className="mt-2 font-heading text-3xl font-bold sm:text-4xl">Plan a private group trip</h1>
          <p className="mt-3 text-sm leading-relaxed opacity-75">
            Going with family, friends, a college or a company team? Tell us where you want to go and who is coming. We will plan the route,
            transport, stay and food around your group, then call you with a price.
          </p>
          <div className="mt-8">
            <EnquiryForm defaultDestination={trip.slice(0, 150)} />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
