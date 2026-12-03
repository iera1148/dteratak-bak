import { fmtMYR, fmtDate, type Lang } from "./i18n";
export type { Lang };
import { appUrl, addMoney, toCents, fromCents } from "./utils";

export type MessageBooking = {
  bookingReference: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  preferredLanguage: Lang;
  propertyName: string;
  checkInDate: Date;
  checkOutDate: Date;
  totalAmount: number;
  requiredDeposit: number;
  verifiedAmount: number;
  paymentDeadline: Date | null;
  bookingStatus: string;
  paymentStatus: string;
  numberOfGuests: number;
  numberOfNights: number;
  rejectionReason?: string | null;
};

export const COMM_TYPES = [
  "BOOKING_APPROVAL", "PAYMENT_LINK", "PAYMENT_REMINDER", "RECEIPT_REJECTION",
  "PAYMENT_VERIFICATION", "BOOKING_CONFIRMATION", "BALANCE_REMINDER",
  "CHECKIN_INSTRUCTIONS", "BOOKING_REJECTION", "CANCELLATION_UPDATE", "REFUND_UPDATE", "CUSTOM",
] as const;
export type CommType = (typeof COMM_TYPES)[number];

export function trackingLink(ref: string, lang: Lang): string {
  // Token-free public entry point: the guest opens the reference lookup and receives
  // a fresh secure token — raw access tokens are never embedded in messages or logs.
  return `${appUrl()}/${lang}/track/${ref}`;
}

export function commSubject(type: CommType, ref: string, lang: Lang): string {
  const map: Record<CommType, [string, string]> = {
    BOOKING_APPROVAL: ["Tempahan Diluluskan", "Booking Approved"],
    PAYMENT_LINK: ["Pautan Bayaran", "Payment Link"],
    PAYMENT_REMINDER: ["Peringatan Bayaran", "Payment Reminder"],
    RECEIPT_REJECTION: ["Resit Ditolak", "Receipt Rejected"],
    PAYMENT_VERIFICATION: ["Bayaran Disahkan", "Payment Verified"],
    BOOKING_CONFIRMATION: ["Tempahan Disahkan", "Booking Confirmed"],
    BALANCE_REMINDER: ["Peringatan Baki Bayaran", "Remaining Balance Reminder"],
    CHECKIN_INSTRUCTIONS: ["Arahan Daftar Masuk", "Check-in Instructions"],
    BOOKING_REJECTION: ["Tempahan Ditolak", "Booking Rejected"],
    CANCELLATION_UPDATE: ["Kemas Kini Pembatalan", "Cancellation Update"],
    REFUND_UPDATE: ["Kemas Kini Bayaran Balik", "Refund Update"],
    CUSTOM: ["Mesej", "Message"],
  };
  const [bm, en] = map[type];
  return `D'Teratak Bak – ${lang === "en" ? en : bm} ${ref}`;
}

export function buildMessage(
  type: CommType,
  b: MessageBooking,
  lang: Lang,
  extra?: { remarks?: string; checkInInstructions?: string; refundAmount?: number; refundStatus?: string },
): string {
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  const balance = Math.max(0, addMoney(b.totalAmount, -b.verifiedAmount));
  const outstandingRequired = Math.max(0, addMoney(b.requiredDeposit, -b.verifiedAmount));
  const link = trackingLink(b.bookingReference, lang);
  const greet = L(
    "Assalamualaikum dan Salam Sejahtera",
    "Greetings",
  );
  const footer = `Terima kasih.\n\nD'Teratak Bak\n"Tempat Selesa, Urusan Lebih Mudah."`;
  const footerEn = `Thank you.\n\nD'Teratak Bak\n"Tempat Selesa, Urusan Lebih Mudah."`;
  const F = lang === "en" ? footerEn : footer;
  const dates = `${fmtDate(b.checkInDate, lang)} → ${fmtDate(b.checkOutDate, lang)}`;

  switch (type) {
    case "BOOKING_APPROVAL": {
      const noPrepay = b.requiredDeposit === 0;
      if (lang === "en") {
        return `${greet}, ${b.guestName}.

Thank you for choosing D'Teratak Bak.

We are pleased to inform you that your homestay booking request has been approved.

BOOKING DETAILS

Booking ID: ${b.bookingReference}
Accommodation: ${b.propertyName}
Check-in: ${fmtDate(b.checkInDate, lang)}
Check-out: ${fmtDate(b.checkOutDate, lang)}
Number of Nights: ${b.numberOfNights}
Number of Guests: ${b.numberOfGuests}
Total Booking Amount: ${fmtMYR(b.totalAmount)}
${noPrepay ? "Prepayment: Not required — pay upon arrival as agreed." : `Required Payment: ${fmtMYR(outstandingRequired)}${b.paymentDeadline ? `\nPayment Deadline: ${fmtDate(b.paymentDeadline, lang)}` : ""}`}

To proceed with your booking confirmation, please track your booking, view payment instructions and upload your payment receipt using the following link:

${link}

Your booking will be confirmed once the required payment has been received and verified.${noPrepay ? "" : "\n\nIf no payment is received within the deadline, the booking may expire according to the booking policy."}

Please contact us if you require further assistance.

${F}`;
      }
      return `${greet}, ${b.guestName}.

Terima kasih kerana memilih D'Teratak Bak.

Sukacita dimaklumkan bahawa permohonan tempahan homestay anda telah diluluskan.

MAKLUMAT TEMPAHAN

No. Tempahan: ${b.bookingReference}
Nama Penginapan: ${b.propertyName}
Tarikh Daftar Masuk: ${fmtDate(b.checkInDate, lang)}
Tarikh Daftar Keluar: ${fmtDate(b.checkOutDate, lang)}
Bilangan Malam: ${b.numberOfNights}
Bilangan Tetamu: ${b.numberOfGuests}
Jumlah Tempahan: ${fmtMYR(b.totalAmount)}
${noPrepay ? "Pra-bayaran: Tidak diperlukan — bayaran semasa ketibaan seperti yang dipersetujui." : `Bayaran Diperlukan: ${fmtMYR(outstandingRequired)}${b.paymentDeadline ? `\nTarikh Akhir Bayaran: ${fmtDate(b.paymentDeadline, lang)}` : ""}`}

Untuk meneruskan pengesahan tempahan, sila semak tempahan anda, lihat arahan bayaran dan muat naik resit pembayaran melalui pautan berikut:

${link}

Tempahan anda akan disahkan setelah bayaran yang diperlukan diterima dan disemak oleh pihak kami.${noPrepay ? "" : "\n\nSekiranya bayaran tidak diterima dalam tempoh yang ditetapkan, tempahan anda mungkin tamat tempoh mengikut polisi tempahan."}

Sekiranya mempunyai sebarang pertanyaan, sila hubungi kami.

${F}`;
    }

    case "PAYMENT_REMINDER": {
      if (b.paymentStatus === "FULLY_PAID") {
        return lang === "en"
          ? `${greet}, ${b.guestName}.\n\nGood news — we have received your full payment for booking ${b.bookingReference}. No further payment is required.\n\n${F}`
          : `${greet}, ${b.guestName}.\n\nBerita baik — kami telah menerima bayaran penuh untuk tempahan ${b.bookingReference}. Tiada bayaran lanjut diperlukan.\n\n${F}`;
      }
      if (lang === "en") {
        return `${greet}, ${b.guestName}.

This is a friendly reminder from D'Teratak Bak regarding your homestay booking.

Booking ID: ${b.bookingReference}
Accommodation: ${b.propertyName}
Check-in: ${fmtDate(b.checkInDate, lang)}
Outstanding Payment: ${fmtMYR(balance > 0 ? balance : outstandingRequired)}${b.paymentDeadline ? `\nPayment Deadline: ${fmtDate(b.paymentDeadline, lang)}` : ""}

Please complete your payment and upload your payment receipt through the following link:

${link}

If payment is not received within the stated period, your booking may expire according to the booking policy.

If you have already made the payment, please upload the payment receipt for our review.

${F}`;
      }
      return `${greet}, ${b.guestName}.

Ini merupakan peringatan mesra daripada D'Teratak Bak berkenaan tempahan homestay anda.

No. Tempahan: ${b.bookingReference}
Penginapan: ${b.propertyName}
Tarikh Daftar Masuk: ${fmtDate(b.checkInDate, lang)}
Bayaran Belum Selesai: ${fmtMYR(balance > 0 ? balance : outstandingRequired)}${b.paymentDeadline ? `\nTarikh Akhir Bayaran: ${fmtDate(b.paymentDeadline, lang)}` : ""}

Sila lengkapkan bayaran dan muat naik bukti pembayaran melalui pautan berikut:

${link}

Sekiranya bayaran tidak diterima dalam tempoh yang ditetapkan, tempahan anda mungkin tamat tempoh mengikut polisi tempahan.

Jika anda telah membuat bayaran, sila muat naik resit pembayaran untuk semakan pihak kami.

${F}`;
    }

    case "BOOKING_CONFIRMATION": {
      if (lang === "en") {
        return `${greet}, ${b.guestName}.

Good news! Your payment has been verified and your homestay booking is now confirmed.

BOOKING DETAILS

Booking ID: ${b.bookingReference}
Accommodation: ${b.propertyName}
Check-in: ${fmtDate(b.checkInDate, lang)}
Check-out: ${fmtDate(b.checkOutDate, lang)}
Number of Nights: ${b.numberOfNights}
Number of Guests: ${b.numberOfGuests}
Total Booking Amount: ${fmtMYR(b.totalAmount)}
Verified Payment: ${fmtMYR(b.verifiedAmount)}
Remaining Balance: ${fmtMYR(balance)}
Booking Status: CONFIRMED

You can view your booking details, check-in instructions and download your booking confirmation letter through the following link:

${link}

We look forward to welcoming you and hope you enjoy a comfortable stay with D'Teratak Bak.

${F}`;
      }
      return `${greet}, ${b.guestName}.

Berita baik! Bayaran anda telah disahkan dan tempahan homestay anda kini telah disahkan.

MAKLUMAT TEMPAHAN

No. Tempahan: ${b.bookingReference}
Penginapan: ${b.propertyName}
Tarikh Daftar Masuk: ${fmtDate(b.checkInDate, lang)}
Tarikh Daftar Keluar: ${fmtDate(b.checkOutDate, lang)}
Bilangan Malam: ${b.numberOfNights}
Bilangan Tetamu: ${b.numberOfGuests}
Jumlah Tempahan: ${fmtMYR(b.totalAmount)}
Jumlah Bayaran Disahkan: ${fmtMYR(b.verifiedAmount)}
Baki Bayaran: ${fmtMYR(balance)}
Status Tempahan: DISAHKAN

Anda boleh menyemak maklumat tempahan, arahan daftar masuk dan memuat turun surat pengesahan tempahan melalui pautan berikut:

${link}

Kami mengalu-alukan kedatangan anda dan berharap anda menikmati penginapan yang selesa bersama D'Teratak Bak.

${F}`;
    }

    case "CHECKIN_INSTRUCTIONS": {
      const instructions = extra?.checkInInstructions || "";
      return lang === "en"
        ? `${greet}, ${b.guestName}.\n\nHere are the check-in instructions for your stay at ${b.propertyName} (Booking ${b.bookingReference}, check-in ${fmtDate(b.checkInDate, lang)}).\n\n${instructions || "Check-in instructions will be provided upon arrival."}\n\nFull details: ${link}\n\n${F}`
        : `${greet}, ${b.guestName}.\n\nBerikut ialah arahan daftar masuk untuk penginapan anda di ${b.propertyName} (Tempahan ${b.bookingReference}, daftar masuk ${fmtDate(b.checkInDate, lang)}).\n\n${instructions || "Arahan daftar masuk akan diberikan semasa ketibaan."}\n\nMaklumat penuh: ${link}\n\n${F}`;
    }

    case "BOOKING_REJECTION":
      return lang === "en"
        ? `${greet}, ${b.guestName}.\n\nWe regret to inform you that your booking request ${b.bookingReference} for ${b.propertyName} could not be approved.${extra?.remarks ? `\n\nReason: ${extra.remarks}` : ""}\n\nYou are welcome to browse other homestays at ${appUrl()}.\n\n${F}`
        : `${greet}, ${b.guestName}.\n\nMohon maaf, permohonan tempahan ${b.bookingReference} untuk ${b.propertyName} tidak dapat diluluskan.${extra?.remarks ? `\n\nSebab: ${extra.remarks}` : ""}\n\nAnda boleh menerokai homestay lain di ${appUrl()}.\n\n${F}`;

    case "RECEIPT_REJECTION":
      return lang === "en"
        ? `${greet}, ${b.guestName}.\n\nThe payment receipt submitted for booking ${b.bookingReference} could not be verified.${extra?.remarks ? `\n\nReason: ${extra.remarks}` : ""}\n\nPlease submit a replacement receipt through your booking page: ${link}\n\n${F}`
        : `${greet}, ${b.guestName}.\n\nResit bayaran yang dihantar untuk tempahan ${b.bookingReference} tidak dapat disahkan.${extra?.remarks ? `\n\nSebab: ${extra.remarks}` : ""}\n\nSila hantar resit pengganti melalui halaman tempahan anda: ${link}\n\n${F}`;

    case "PAYMENT_VERIFICATION":
      return lang === "en"
        ? `${greet}, ${b.guestName}.\n\nYour payment of ${fmtMYR(b.verifiedAmount)} for booking ${b.bookingReference} has been verified.${b.bookingStatus === "CONFIRMED" ? " Your booking is now CONFIRMED." : ""}\n\nRemaining balance: ${fmtMYR(balance)}\n\nBooking page: ${link}\n\n${F}`
        : `${greet}, ${b.guestName}.\n\nBayaran sebanyak ${fmtMYR(b.verifiedAmount)} untuk tempahan ${b.bookingReference} telah disahkan.${b.bookingStatus === "CONFIRMED" ? " Tempahan anda kini DISAHKAN." : ""}\n\nBaki bayaran: ${fmtMYR(balance)}\n\nHalaman tempahan: ${link}\n\n${F}`;

    case "BALANCE_REMINDER":
      return lang === "en"
        ? `${greet}, ${b.guestName}.\n\nFriendly reminder: the remaining balance of ${fmtMYR(balance)} for booking ${b.bookingReference} (${b.propertyName}) is due before check-in on ${fmtDate(b.checkInDate, lang)}.\n\nPayment page: ${link}\n\n${F}`
        : `${greet}, ${b.guestName}.\n\nPeringatan mesra: baki bayaran sebanyak ${fmtMYR(balance)} untuk tempahan ${b.bookingReference} (${b.propertyName}) perlu dijelaskan sebelum daftar masuk pada ${fmtDate(b.checkInDate, lang)}.\n\nHalaman bayaran: ${link}\n\n${F}`;

    case "CANCELLATION_UPDATE":
      return lang === "en"
        ? `${greet}, ${b.guestName}.\n\nYour booking ${b.bookingReference} has been cancelled.${extra?.remarks ? `\n\nRemarks: ${extra.remarks}` : ""}\n\n${F}`
        : `${greet}, ${b.guestName}.\n\nTempahan ${b.bookingReference} anda telah dibatalkan.${extra?.remarks ? `\n\nCatatan: ${extra.remarks}` : ""}\n\n${F}`;

    case "REFUND_UPDATE":
      return lang === "en"
        ? `${greet}, ${b.guestName}.\n\nUpdate on your refund for booking ${b.bookingReference}: ${extra?.refundStatus || "processing"}${extra?.refundAmount ? ` — amount ${fmtMYR(extra.refundAmount)}` : ""}.${extra?.remarks ? `\n\nRemarks: ${extra.remarks}` : ""}\n\n${F}`
        : `${greet}, ${b.guestName}.\n\nKemas kini bayaran balik untuk tempahan ${b.bookingReference}: ${extra?.refundStatus || "dalam proses"}${extra?.refundAmount ? ` — jumlah ${fmtMYR(extra.refundAmount)}` : ""}.${extra?.remarks ? `\n\nCatatan: ${extra.remarks}` : ""}\n\n${F}`;

    case "PAYMENT_LINK":
    case "CUSTOM":
    default:
      return lang === "en"
        ? `${greet}, ${b.guestName}.\n\nRegarding your booking ${b.bookingReference} (${b.propertyName}, ${dates}):\n\n${extra?.remarks || ""}\n\nBooking & payment page: ${link}\n\n${F}`
        : `${greet}, ${b.guestName}.\n\nBerkenaan tempahan anda ${b.bookingReference} (${b.propertyName}, ${dates}):\n\n${extra?.remarks || ""}\n\nHalaman tempahan & bayaran: ${link}\n\n${F}`;
  }
}

// Normalise Malaysian numbers to wa.me international format
export function normalizeWa(phone: string): string {
  let p = phone.replace(/[\s-]/g, "").replace(/^\+/, "");
  if (p.startsWith("0")) p = "6" + p;
  else if (!p.startsWith("6")) p = "6" + p;
  return p;
}

export function waChatUrl(phone: string, message: string): string {
  return `https://wa.me/${normalizeWa(phone)}?text=${encodeURIComponent(message)}`;
}

export function mailtoUrl(email: string, subject: string, message: string): string {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
}
