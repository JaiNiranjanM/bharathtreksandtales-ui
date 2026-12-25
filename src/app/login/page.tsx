import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { PhoneLogin } from "@/components/customer/PhoneLogin";
import { getCustomerSession, safeNext } from "@/lib/customer/auth";

export const metadata: Metadata = { title: "Sign in | Bharath Treks & Tales" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCustomerSession()) redirect(next);
  return (
    <>
      <Header />
      <main className="flex min-h-screen flex-1 items-center justify-center bg-surface-muted px-4 pb-12 pt-28">
        <PhoneLogin next={next} />
      </main>
    </>
  );
}
