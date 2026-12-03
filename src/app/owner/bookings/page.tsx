import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { t, fmtDate, fmtMYR } from "@/lib/i18n";
import StatusBadge from "@/components/StatusBadge";
import BookingActions from "@/components/BookingActions";
import CommunicationCentre from "@/components/CommunicationCentre";

export const dynamic = "force-dynamic";

export default async function OwnerBookingsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const bookings = await prisma.homestayBooking.findMany({
    where: { ownerId: user.id, ...(status && status !== "ALL" ? { bookingStatus: status } : {}) },
    include: {
      property: { select: { propertyName: true } },
      payments: { orderBy: { createdAt: "desc" } },
      communications: { orderBy: { createdAt: "desc" }, take: 10 },
    },
    orderBy: { createdAt: "desc" },
  });

  const filters = ["ALL", "PENDING", "APPROVED", "UNDER_REVIEW", "CONFIRMED", "CHECKED_IN", "COMPLETED", "REJECTED", "CANCELLED", "EXPIRED"];

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#123D32]">{t("od_bookings", lang)}</h2>

      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <a key={f} href={`/owner/bookings?status=${f}`}
            className={`rounded-full px-3 py-1 text-sm ${(status || "ALL") === f ? "bg-[#145C43] text-white" : "bg-white text-gray-600 hover:bg-gray-100"}`}>
            {f === "ALL" ? t("all", lang) : <StatusBadgeInline status={f} lang={lang} />}
          </a>
        ))}
      </div>

      {bookings.length === 0 ? (
        <div className="card p-10 text-center text-gray-500">{L("Tiada tempahan.", "No bookings.")}</div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div key={b.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm text-gray-400">{b.bookingReference}</p>
                  <h3 className="font-bold text-[#123D32]">{b.guestName}</h3>
                  <p className="text-sm text-gray-500">{b.property.propertyName} · {fmtDate(b.checkInDate, lang)} → {fmtDate(b.checkOutDate, lang)} · {b.totalGuests} {L("tetamu", "guests")}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-[#123D32]">{fmtMYR(b.totalAmount)}</p>
                  <div className="mt-1 flex gap-1"><StatusBadge status={b.bookingStatus} lang={lang} /><StatusBadge status={b.paymentStatus} lang={lang} /></div>
                </div>
              </div>
              <div className="mt-4 border-t border-gray-100 pt-4">
                <CommunicationCentre
                  bookingId={b.id}
                  guestName={b.guestName}
                  guestPhone={b.guestPhone}
                  guestEmail={b.guestEmail}
                  bookingStatus={b.bookingStatus}
                  history={b.communications.map((c) => ({
                    id: c.id, communicationType: c.communicationType, communicationChannel: c.communicationChannel,
                    communicationStatus: c.communicationStatus, recipient: c.recipient, createdAt: c.createdAt.toISOString(),
                  }))}
                />
                <div className="mt-4">
                <BookingActions
                  lang={lang}
                  booking={{
                    id: b.id, bookingReference: b.bookingReference, guestName: b.guestName,
                    guestEmail: b.guestEmail, guestPhone: b.guestPhone, bookingStatus: b.bookingStatus,
                    checkInDate: b.checkInDate.toISOString(), checkOutDate: b.checkOutDate.toISOString(),
                    totalAmount: b.totalAmount, requiredDeposit: b.requiredDeposit,
                    propertyName: b.property.propertyName,
                    paymentDeadline: b.paymentDeadline?.toISOString() || null,
                    checkInInstructions: b.checkInInstructions,
                    payments: b.payments.map((p) => ({
                      id: p.id, paymentMethod: p.paymentMethod, paymentAmount: p.paymentAmount,
                      paymentStatus: p.paymentStatus, verificationRemarks: p.verificationRemarks,
                      receiptStoragePath: p.receiptStoragePath, paymentDate: p.paymentDate.toISOString(),
                      transactionReference: p.transactionReference,
                    })),
                  }}
                />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusBadgeInline({ status, lang }: { status: string; lang: "bm" | "en" }) {
  const d = require("@/lib/i18n").dict as Record<string, { bm: string; en: string }>;
  const key = `st_${status}`;
  return d[key] ? d[key][lang] : status;
}
