import { prisma } from "@/lib/db";
import { getLang } from "@/lib/api";
import { t, tf, fmtMYR, fmtDate, fmtDateTime, type Lang } from "@/lib/i18n";
import { toCents, fromCents, waLink } from "@/lib/utils";
import { resolveBookingToken } from "@/lib/booking-token";
import PublicShell from "@/components/PublicShell";
import GuestReceiptUpload from "@/components/GuestReceiptUpload";
import StatusBadge from "@/components/StatusBadge";
import { notFound } from "next/navigation";
import { MessageCircle, Phone, FileDown, CheckCircle2, Circle } from "lucide-react";
import Link from "next/link";
import CopyAccountButton from "@/components/CopyAccountButton";

export const dynamic = "force-dynamic";

export default async function TrackDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const { reference } = await params;
  const { t: token } = await searchParams;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  if (!token) notFound();
  const booking = await resolveBookingToken(token);
  if (!booking || booking.bookingReference !== reference) notFound();

  const property = await prisma.property.findUnique({
    where: { id: booking.propertyId },
    include: { images: { orderBy: { displayOrder: "asc" }, take: 1 }, contact: true, paymentSetting: true },
  });
  const payments = await prisma.homestayPayment.findMany({ where: { bookingId: booking.id }, orderBy: { createdAt: "desc" } });
  const history = await prisma.bookingStatusHistory.findMany({ where: { bookingId: booking.id }, orderBy: { createdAt: "asc" } });
  const cancelReq = await prisma.bookingCancellationRequest.findUnique({ where: { bookingId: booking.id } });
  const refunds = await prisma.bookingRefund.findMany({ where: { bookingId: booking.id } });

  const verified = fromCents(payments.filter((p) => p.paymentStatus === "VERIFIED").reduce((s, p) => s + toCents(p.paymentAmount), 0));
  const balance = Math.max(0, booking.totalAmount - verified);
  const cover = property?.images[0];
  const contact = property?.contact;

  const policy = (() => {
    try { return JSON.parse(booking.paymentPolicySnapshot || "{}"); } catch { return {}; }
  })();

  const statusMessages: Record<string, [string, string]> = {
    PENDING: [L("Pemilik sedang menyemak permohonan tempahan anda.", "The owner is reviewing your booking request."), "bg-amber-50 text-amber-800"],
    APPROVED: [L("Tempahan diluluskan! Sila lengkapkan bayaran sebelum tarikh akhir.", "Booking approved! Please complete payment before the deadline."), "bg-blue-50 text-blue-800"],
    UNDER_REVIEW: [L("Pemilik sedang mengesahkan bayaran anda.", "The owner is verifying your payment."), "bg-purple-50 text-purple-800"],
    CONFIRMED: [L("Tempahan anda telah disahkan. Kami menantikan kedatangan anda!", "Your booking is confirmed. We look forward to your arrival!"), "bg-emerald-50 text-emerald-800"],
    REJECTED: [`${L("Sebab penolakan:", "Rejection reason:")} ${booking.rejectionReason || "-"}`, "bg-red-50 text-red-800"],
    CANCELLED: [L("Tempahan ini telah dibatalkan.", "This booking has been cancelled."), "bg-gray-100 text-gray-700"],
    EXPIRED: [L("Tempahan tamat tempoh kerana bayaran tidak diterima dalam masa yang ditetapkan.", "Booking expired because payment was not received in time."), "bg-gray-100 text-gray-700"],
    CHECKED_IN: [L("Anda telah mendaftar masuk. Selamat menikmati penginapan!", "You are checked in. Enjoy your stay!"), "bg-teal-50 text-teal-800"],
    CHECKED_OUT: [L("Anda telah mendaftar keluar. Terima kasih!", "You have checked out. Thank you!"), "bg-teal-50 text-teal-800"],
    COMPLETED: [L("Tempahan selesai. Terima kasih kerana memilih D'Teratak Bak!", "Booking completed. Thank you for choosing D'Teratak Bak!"), "bg-emerald-50 text-emerald-800"],
  };
  const statusMsg = statusMessages[booking.bookingStatus] || ["", ""];

  const waNumber = contact?.whatsappNumber || contact?.phoneNumber;
  const waMsg = lang === "en"
    ? `Hello! I would like to ask about my booking at ${property?.propertyName}.\n\nBooking No: ${booking.bookingReference}\n\nThank you.`
    : `Salam sejahtera! Saya ingin bertanya mengenai tempahan saya di ${property?.propertyName}.\n\nNo. Tempahan: ${booking.bookingReference}\n\nTerima kasih.`;

  const canDownload = ["CONFIRMED", "CHECKED_IN", "CHECKED_OUT", "COMPLETED"].includes(booking.bookingStatus);

  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl px-4 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-gray-500">{t("booking_ref", lang)}</p>
            <h1 className="font-mono text-2xl font-bold text-[#123D32]">{booking.bookingReference}</h1>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={booking.bookingStatus} lang={lang} />
            <StatusBadge status={booking.paymentStatus} lang={lang} />
          </div>
        </div>

        {canDownload && (
          <a href={`/api/bookings/${booking.bookingReference}/confirmation?t=${token}&lang=${lang}`} target="_blank" className="btn-gold mb-6 inline-flex">
            <FileDown size={16} /> {t("download_confirmation", lang)}
          </a>
        )}

        <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
          <div className="space-y-6">
            <div className={`rounded-xl p-4 text-sm font-medium ${statusMsg[1]}`}>{statusMsg[0]}</div>

            <div className="card overflow-hidden">
              {cover && (
                <img src={`/api/files/property-images?path=${encodeURIComponent(cover.storagePath)}`} alt={property!.propertyName} className="h-48 w-full object-cover" />
              )}
              <div className="p-5">
                <h2 className="text-lg font-bold text-[#123D32]">{property?.propertyName}</h2>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div><p className="text-gray-500">{L("Daftar Masuk", "Check-in")}</p><p className="font-semibold">{fmtDate(booking.checkInDate, lang)} {property?.checkInTime || "15:00"}</p></div>
                  <div><p className="text-gray-500">{L("Daftar Keluar", "Check-out")}</p><p className="font-semibold">{fmtDate(booking.checkOutDate, lang)} {property?.checkOutTime || "12:00"}</p></div>
                  <div><p className="text-gray-500">{L("Tetamu", "Guests")}</p><p className="font-semibold">{booking.totalGuests}</p></div>
                  <div><p className="text-gray-500">{t("total_amount", lang)}</p><p className="font-semibold">{fmtMYR(booking.totalAmount)}</p></div>
                </div>
                {booking.paymentDeadline && ["APPROVED", "UNDER_REVIEW"].includes(booking.bookingStatus) && (
                  <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                    <b>{t("payment_deadline", lang)}:</b> {fmtDateTime(booking.paymentDeadline, lang)}
                  </p>
                )}
                {booking.checkInInstructions && booking.bookingStatus === "CONFIRMED" && (
                  <p className="mt-3 rounded-lg bg-[#E8F4EC] p-3 text-sm whitespace-pre-line"><b>{L("Arahan Daftar Masuk", "Check-in Instructions")}:</b><br />{booking.checkInInstructions}</p>
                )}
                {cancelReq && (
                  <p className="mt-3 rounded-lg bg-gray-100 p-3 text-sm">
                    <b>{L("Permintaan Pembatalan", "Cancellation Request")}:</b> {cancelReq.requestStatus === "PENDING" ? L("Menunggu semakan pemilik", "Awaiting owner review") : cancelReq.requestStatus === "APPROVED" ? L("Diluluskan", "Approved") : L("Ditolak", "Rejected")}
                    {cancelReq.ownerRemarks && <> — {cancelReq.ownerRemarks}</>}
                  </p>
                )}
                {refunds.length > 0 && (
                  <p className="mt-3 rounded-lg bg-orange-50 p-3 text-sm text-orange-800">
                    <b>{L("Bayaran Balik", "Refund")}:</b> {fmtMYR(refunds[0].refundAmount)} — {refunds[0].refundStatus === "REFUNDED" ? L("Telah dikembalikan", "Refunded") : L("Dalam proses", "Processing")}
                  </p>
                )}
              </div>
            </div>

            {/* Payment instructions */}
            {["APPROVED", "UNDER_REVIEW"].includes(booking.bookingStatus) && property?.paymentSetting && (
              <div className="card p-5">
                <h3 className="font-bold text-[#123D32]">{t("payment_instructions", lang)}</h3>
                <div className="mt-3 space-y-2 text-sm">
                  {property.paymentSetting.qrEnabled && property.paymentSetting.duitnowQrStoragePath && (
                    <div>
                      <p className="mb-1 font-medium">{t("duitnow_qr", lang)}</p>
                      <img src={`/api/files/duitnow-qr?path=${encodeURIComponent(property.paymentSetting.duitnowQrStoragePath)}&bt=${token}`} alt="DuitNow QR" className="h-44 w-44 rounded-lg border" />
                      <p className="mt-1 text-xs text-gray-500">
                        {L("Jumlah tepat untuk dimasukkan: ", "Exact amount to enter: ")}<b>{fmtMYR(balance)}</b>
                        {" · "}{L("Rujukan: ", "Reference: ")}{booking.bookingReference}
                      </p>
                      <a href={`/api/files/duitnow-qr?path=${encodeURIComponent(property.paymentSetting.duitnowQrStoragePath)}&bt=${token}`} download={`duitnow-qr-${booking.bookingReference}.png`} className="btn-outline mt-2 !py-1.5 text-xs">
                        {L("Muat Turun QR", "Download QR")}
                      </a>
                      <p className="mt-1 text-xs text-gray-400">
                        {L("Imbas QR menggunakan aplikasi perbankan anda. Untuk QR statik, masukkan jumlah bayaran secara manual.", "Scan the QR with your banking app. For static QRs, enter the payment amount manually.")}
                      </p>
                    </div>
                  )}
                  {property.paymentSetting.bankTransferEnabled && property.paymentSetting.bankName && (
                    <div className="rounded-lg bg-gray-50 p-3">
                      <p><b>{t("bank_name", lang)}:</b> {property.paymentSetting.bankName}</p>
                      <p><b>{t("account_holder", lang)}:</b> {property.paymentSetting.accountHolderName}</p>
                      <p>
                        <b>{t("account_number", lang)}:</b> <span className="font-mono">{property.paymentSetting.bankAccountNumber}</span>
                        <CopyAccountButton account={property.paymentSetting.bankAccountNumber || ""} lang={lang} />
                      </p>
                      <p><b>{t("amount_payable", lang)}:</b> {fmtMYR(balance)}</p>
                      <p><b>{L("Rujukan", "Reference")}:</b> {booking.bookingReference} <CopyAccountButton account={booking.bookingReference} lang={lang} label={L("Salin", "Copy")} /></p>
                    </div>
                  )}
                  {property.paymentSetting.paymentInstructions && (
                    <p className="whitespace-pre-line text-gray-600">{property.paymentSetting.paymentInstructions}</p>
                  )}
                </div>
              </div>
            )}

            {/* Timeline */}
            <div className="card p-5">
              <h3 className="font-bold text-[#123D32]">{t("booking_timeline", lang)}</h3>
              <div className="mt-4 space-y-0">
                {history.map((h, i) => (
                  <div key={h.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      {i === history.length - 1 ? <CheckCircle2 size={18} className="text-[#145C43]" /> : <Circle size={14} className="mt-1 text-gray-300" />}
                      {i < history.length - 1 && <div className="w-px flex-1 bg-gray-200" />}
                    </div>
                    <div className="pb-4">
                      <p className="text-sm font-medium"><StatusBadge status={h.newStatus} lang={lang} /></p>
                      <p className="text-xs text-gray-500">{fmtDateTime(h.createdAt, lang)}{h.remarks ? ` · ${h.remarks}` : ""}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div>
            <GuestReceiptUpload
              bookingId={booking.id}
              lang={lang}
              verifiedAmount={verified}
              balance={balance}
              requiredDeposit={booking.requiredDeposit}
              bookingStatus={booking.bookingStatus}
              bt={token}
              payments={payments.map((p) => ({
                id: p.id, paymentMethod: p.paymentMethod, paymentAmount: p.paymentAmount,
                paymentDate: p.paymentDate.toISOString(), transactionReference: p.transactionReference,
                paymentStatus: p.paymentStatus, verificationRemarks: p.verificationRemarks, receiptStoragePath: p.receiptStoragePath,
              }))}
            />

            {contact && (waNumber || contact.phoneNumber) && contact.publicContactEnabled && (
              <div className="card mt-6 p-5">
                <h3 className="font-bold text-[#123D32]">{t("contact_owner", lang)}</h3>
                <div className="mt-3 flex flex-col gap-2">
                  {waNumber && (
                    <a href={waLink(waNumber, waMsg)} target="_blank" rel="noreferrer" className="btn-primary"><MessageCircle size={16} /> WhatsApp</a>
                  )}
                  {contact.phoneNumber && <a href={`tel:${contact.phoneNumber}`} className="btn-outline"><Phone size={16} /> {t("call_owner", lang)}</a>}
                </div>
              </div>
            )}
            <Link href="/homestay" className="mt-4 block text-center text-sm text-gray-500 hover:underline">
              {L("Terokai homestay lain", "Browse other homestays")}
            </Link>
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
