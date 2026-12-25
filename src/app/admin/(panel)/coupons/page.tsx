import { requireAdminPage } from "@/lib/auth";
import { listCoupons } from "@/lib/coupons-store";
import { CouponsManager } from "@/components/admin/CouponsManager";

export const dynamic = "force-dynamic";

export default async function CouponsPage() {
  await requireAdminPage();
  const coupons = await listCoupons().catch(() => []);
  return (
    <div>
      <h1 className="font-heading text-3xl font-bold">Coupons</h1>
      <p className="mt-1 mb-6 text-sm opacity-60">
        Give a discount to one person. Make the coupon, send them the code, and they enter it when they book. Each coupon works once.
      </p>
      <CouponsManager coupons={coupons} />
    </div>
  );
}
