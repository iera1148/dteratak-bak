import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { t, fmtMYR, fmtDate } from "@/lib/i18n";
import StatusBadge from "@/components/StatusBadge";
import BookingActions from "@/components/BookingActions";
import { CreditCard } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function OwnerHomestayPaymentsPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const payments = await prisma.homestayPayment.findMany({
    where: { booking: { ownerId: user.id } },
    include: { booking: { include: { property: { select: { propertyName: true } } } } },
    orderBy: { createdAt: "desc" },
  });
  const pending = payments.filter((p) => ["SUBMITTED", "UNDER_REVIEW"].includes(p.paymentStatus));
  const rest = payments.filter((p) => !["SUBMITTED", "UNDER_REVIEW"].includes(p.paymentStatus));

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#123D32]">{t("od_homestay_payments", lang)}</h2>

      {payments.length === 0 ? (
        <div className="card p-10 text-center text-gray-500"><CreditCard className="mx-auto mb-3" size={36} /> {L("Tiada bayaran.", "No payments.")}</div>
      ) : (
        <>
          {pending.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-bold text-amber-700">{L("Menunggu Pengesahan", "Awaiting Verification")}</h3>
              {pending.map((p) => (
                <div key={p.id} className="card border-l-4 border-l-amber-400 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-[#123D32]">{p.booking.guestName} <span className="font-mono text-xs text-gray-400">{p.booking.bookingReference}</span></p>
                      <p className="text-sm text-gray-500">{p.booking.property.propertyName} · {fmtDate(p.paymentDate, lang)} · {p.paymentMethod}{p.transactionReference ? ` · ${p.transactionReference}` : ""}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold">{fmtMYR(p.paymentAmount)}</p>
                      <StatusBadge status={p.paymentStatus} lang={lang} />
                    </div>
                  </div>
                  <div className="mt-3 border-t border-gray-100 pt-3">
                    <BookingActions lang={lang} booking={{
                      id: p.bookingId, bookingReference: p.booking.bookingReference, guestName: p.booking.guestName,
                      guestEmail: p.booking.guestEmail, guestPhone: p.booking.guestPhone, bookingStatus: p.booking.bookingStatus,
                      checkInDate: p.booking.checkInDate.toISOString(), checkOutDate: p.booking.checkOutDate.toISOString(),
                      totalAmount: p.booking.totalAmount, requiredDeposit: p.booking.requiredDeposit,
                      propertyName: p.booking.property.propertyName, paymentDeadline: p.booking.paymentDeadline?.toISOString() || null,
                      checkInInstructions: p.booking.checkInInstructions,
                      payments: [{ id: p.id, paymentMethod: p.paymentMethod, paymentAmount: p.paymentAmount, paymentStatus: p.paymentStatus, verificationRemarks: p.verificationRemarks, receiptStoragePath: p.receiptStoragePath, paymentDate: p.paymentDate.toISOString(), transactionReference: p.transactionReference }],
                    }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {rest.length > 0 && (
            <div className="card overflow-x-auto p-5">
              <table className="w-full min-w-[600px]">
                <thead><tr className="border-b">
                  <th className="table-th">{L("Tempahan", "Booking")}</th>
                  <th className="table-th">{L("Tetamu", "Guest")}</th>
                  <th className="table-th">{t("date", lang)}</th>
                  <th className="table-th">{t("amount", lang)}</th>
                  <th className="table-th">{t("status", lang)}</th>
                </tr></thead>
                <tbody>
                  {rest.map((p) => (
                    <tr key={p.id} className="border-b border-gray-50">
                      <td className="table-td font-mono text-xs">{p.booking.bookingReference}</td>
                      <td className="table-td">{p.booking.guestName}</td>
                      <td className="table-td text-xs">{fmtDate(p.paymentDate, lang)}</td>
                      <td className="table-td font-semibold">{fmtMYR(p.paymentAmount)}</td>
                      <td className="table-td"><StatusBadge status={p.paymentStatus} lang={lang} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
