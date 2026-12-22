import { requireAdminPage } from "@/lib/auth";
import { isFirebaseConfigured } from "@/lib/firebase/admin";
import { listBalances } from "@/lib/payments/store";
import { todayIST } from "@/lib/pricing";
import { formatINR } from "@/lib/utils";
import Link from "next/link";

export const dynamic = "force-dynamic";

const pretty = (ymd: string | null) =>
  ymd ? new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "-";

/** A WhatsApp message to the customer about the balance they owe. */
const reminder = (phone: string, name: string, trip: string, amount: number, due: string | null) => {
  const digits = phone.replace(/\D/g, "").slice(-10);
  const text = `Hi ${name}, this is Bharath Treks & Tales. Your seats for ${trip} are confirmed. The balance of ${formatINR(amount)} is due${
    due ? ` by ${pretty(due)}` : ""
  }. You can pay it from My account on our website (bharathtreksandtales.com/account).`;
  return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
};

export default async function BalancesPage() {
  await requireAdminPage();
  const rows = isFirebaseConfigured() ? await listBalances().catch(() => []) : [];
  const open = rows.filter((r) => !r.settled);
  const done = rows.filter((r) => r.settled);
  const owed = open.reduce((n, r) => n + r.remaining, 0);
  const today = todayIST();

  return (
    <div>
      <h1 className="font-heading text-3xl font-bold">Balances due</h1>
      <p className="mt-1 mb-6 text-sm opacity-60">
        Bookings that paid an advance to confirm their seats: how much is paid and how much is left. To cancel an unpaid booking and free its
        seats, open the batch and use the bin icon next to the traveller.
      </p>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:max-w-md">
        <div className="rounded-xl border border-foreground/10 bg-surface p-4">
          <p className="text-xs opacity-60">Still to collect</p>
          <p className="font-heading text-2xl font-bold text-saffron">{formatINR(owed)}</p>
        </div>
        <div className="rounded-xl border border-foreground/10 bg-surface p-4">
          <p className="text-xs opacity-60">Bookings with a balance</p>
          <p className="font-heading text-2xl font-bold">{open.length}</p>
        </div>
      </div>

      {open.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-foreground/15 p-6 text-center text-sm opacity-70">No balances are due right now.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-foreground/10 bg-surface">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-foreground/10 text-xs uppercase tracking-wide opacity-60">
              <tr>
                <th className="p-3">Customer</th>
                <th className="p-3">Trip</th>
                <th className="p-3 text-right">Total</th>
                <th className="p-3 text-right">Paid</th>
                <th className="p-3 text-right">Remaining</th>
                <th className="p-3">Due</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {open.map((r) => {
                const overdue = r.dueDate !== null && r.dueDate < today;
                return (
                  <tr key={r.orderId} className="border-b border-foreground/5 last:border-0">
                    <td className="p-3">
                      <p className="font-semibold">{r.name}</p>
                      <a href={`tel:${r.phone}`} className="text-xs opacity-70 hover:underline">
                        {r.phone}
                      </a>
                      <p className="text-xs opacity-50">
                        Ref {r.ref} · {r.seats} {r.seats === 1 ? "seat" : "seats"}
                      </p>
                    </td>
                    <td className="p-3">
                      <Link href={`/admin/batches/${r.batchId}`} className="hover:underline">
                        {r.tripTitle}
                      </Link>
                      <p className="text-xs opacity-60">{pretty(r.date)}</p>
                    </td>
                    <td className="p-3 text-right">{formatINR(r.total)}</td>
                    <td className="p-3 text-right text-forest-light">{formatINR(r.paid)}</td>
                    <td className="p-3 text-right font-semibold text-saffron">{formatINR(r.remaining)}</td>
                    <td className={overdue ? "p-3 font-semibold text-saffron" : "p-3"}>
                      {pretty(r.dueDate)}
                      {overdue && <p className="text-xs">Overdue</p>}
                    </td>
                    <td className="p-3 text-right">
                      <a
                        href={reminder(r.phone, r.name, r.tripTitle, r.remaining, r.dueDate)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-full bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Remind
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {done.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm font-semibold opacity-70">Fully paid after an advance ({done.length})</summary>
          <ul className="mt-3 space-y-2 text-sm">
            {done.map((r) => (
              <li key={r.orderId} className="flex flex-wrap justify-between gap-2 rounded-xl border border-foreground/10 bg-surface p-3">
                <span>
                  {r.name} · {r.tripTitle} · {pretty(r.date)}
                </span>
                <span className="text-forest-light">{formatINR(r.total)} paid</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
