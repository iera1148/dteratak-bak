import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { appUrl } from "@/lib/utils";

// Tenant Invitation PDF — authorised owner only, generated on demand, never stored.
// The QR code links to the registration page (never encodes the raw PIN).
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const lang = searchParams.get("lang") === "en" ? "en" : "bm";
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const inv = await prisma.tenantInvitation.findFirst({
    where: { id, ownerId: user.id },
    include: {
      property: { select: { propertyName: true, address: true, city: true, state: true, postcode: true } },
      owner: { select: { fullName: true, phone: true } },
    },
  });
  if (!inv) return jsonError("NOT_FOUND", 404);

  const business = await prisma.businessProfile.findFirst({ where: { isPlatformContact: true } });

  // NOTE: the raw PIN is not stored (only its hash), so the PDF shows the PIN placeholder
  // provided by the owner via query param `pin` captured during this secure session.
  const pin = (searchParams.get("pin") || "").replace(/\D/g, "").slice(0, 6);
  const registrationUrl = `${appUrl()}/register/tenant`;
  const expiresStr = inv.pinExpiresAt.toLocaleString(lang === "en" ? "en-MY" : "ms-MY", {
    day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kuala_Lumpur",
  });

  const qrDataUrl = await (async () => {
    try {
      const QRCode = (await import("qrcode")).default;
      return await QRCode.toDataURL(registrationUrl, { width: 180, margin: 1, color: { dark: "#123D32", light: "#FFFFFF" } });
    } catch {
      return null;
    }
  })();

  const PDFDocument = (await import("pdfkit")).default;
  const doc = new PDFDocument({ margin: 54, size: "A4" });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));

  const BLACK = "#1a1a1a"; const GREEN = "#145C43"; const GREY = "#555555";

  try { doc.image("public/logo-horizontal.png", 54, 44, { height: 40 }); } catch {}
  doc.font("Helvetica").fontSize(8.5).fillColor(GREY)
    .text(business?.businessName || "D'Teratak Bak", 54, 92);

  doc.moveDown(2.0);
  doc.font("Helvetica-Bold").fontSize(14).fillColor(BLACK)
    .text(L("SURAT JEMPUTAN PENDAFTARAN PENYEWA", "TENANT REGISTRATION INVITATION"), { align: "center" });
  doc.moveDown(0.5);
  doc.font("Helvetica").fontSize(10.5).fillColor(BLACK)
    .text(L("Assalamualaikum dan salam sejahtera,", "Greetings,"), { align: "center" });
  doc.moveDown(0.3);
  doc.font("Helvetica-Bold").fontSize(12).fillColor(GREEN)
    .text(inv.intendedTenantName, { align: "center" });
  doc.moveDown(1);

  doc.font("Helvetica").fontSize(10.5).fillColor(BLACK)
    .text(L("Anda telah dijemput untuk mendaftar sebagai penyewa bagi kediaman berikut:", "You have been invited to register as a tenant for the following property:"));
  doc.moveDown(0.5);

  const row = (label: string, value: string) => {
    doc.font("Helvetica-Bold").fontSize(10).fillColor(BLACK).text(label, 60, doc.y, { continued: true });
    doc.font("Helvetica").fontSize(10).text(`  ${value}`);
  };
  row(L("Nama Rumah", "Property"), inv.property.propertyName);
  row(L("Alamat", "Address"), `${inv.property.address}, ${inv.property.postcode || ""} ${inv.property.city}, ${inv.property.state}`);
  row(L("Sewa Bulanan", "Monthly Rent"), `RM ${inv.monthlyRent.toFixed(2)}`);
  if (inv.roomOrUnit) row(L("Bilik / Unit", "Room / Unit"), inv.roomOrUnit);
  doc.moveDown(0.6);

  // PIN block
  const y0 = doc.y + 8;
  doc.rect(60, y0, doc.page.width - 120, 78).lineWidth(1).strokeColor(GREEN).stroke();
  doc.font("Helvetica-Bold").fontSize(9).fillColor(GREY).text(L("PIN JEMPUTAN — RAHSIA & SEKALI GUNA", "INVITATION PIN — PRIVATE & SINGLE USE"), 80, y0 + 12);
  if (pin) {
    doc.font("Courier-Bold").fontSize(26).fillColor(BLACK).text(pin.split("").join(" "), 80, y0 + 30);
  } else {
    doc.font("Helvetica").fontSize(10).fillColor(GREY).text(L("(PIN dipaparkan dalam mesej jemputan anda)", "(PIN shown in your invitation message)"), 80, y0 + 36);
  }
  doc.y = y0 + 86;
  doc.moveDown(0.5);

  row(L("Tarikh Luput PIN", "PIN Expiration"), expiresStr);
  doc.moveDown(0.5);
  row(L("Pautan Pendaftaran", "Registration Link"), registrationUrl);
  doc.moveDown(1);

  doc.font("Helvetica").fontSize(10).fillColor(BLACK)
    .text(L("Sila ikuti langkah berikut:", "Please follow these steps:"));
  const steps = lang === "en"
    ? ["Open the registration link above (or scan the QR code).", "Enter your invitation PIN.", "Complete your personal information.", "Create your account password.", "Log in to the D'Teratak Bak Tenant Portal."]
    : ["Klik pautan pendaftaran di atas (atau imbas kod QR).", "Masukkan PIN jemputan yang diberikan.", "Lengkapkan maklumat peribadi anda.", "Cipta kata laluan untuk akaun anda.", "Log masuk ke Portal Penyewa D'Teratak Bak."];
  steps.forEach((s, i) => {
    doc.font("Helvetica").fontSize(10).fillColor(BLACK).text(`${i + 1}.  ${s}`, 70, doc.y, { indent: 10 });
    doc.moveDown(0.15);
  });
  doc.moveDown(0.6);
  doc.font("Helvetica").fontSize(9.5).fillColor(BLACK)
    .text(L("Melalui Portal Penyewa, anda boleh menguruskan bayaran sewa bulanan, bil utiliti, resit pembayaran, perjanjian sewaan dan permohonan penyelenggaraan.", "Through the Tenant Portal, you can manage monthly rental payments, utility bills, payment receipts, tenancy agreements and maintenance requests."));
  doc.moveDown(0.8);

  // QR code
  if (qrDataUrl) {
    doc.image(qrDataUrl, 60, doc.y, { width: 150 });
    doc.font("Helvetica").fontSize(8.5).fillColor(GREY).text(L("Imbas untuk mendaftar", "Scan to register"), 60, doc.y + 152, { width: 150, align: "center" });
  }

  // contact + footer
  const contactY = doc.page.height - 120;
  doc.font("Helvetica-Bold").fontSize(9).fillColor(GREY).text(L("Maklumat Hubungan", "Contact"), 300, contactY);
  doc.font("Helvetica").fontSize(9).fillColor(BLACK);
  if (business?.displayName || inv.owner.fullName) doc.text(business?.displayName || inv.owner.fullName, 300, contactY + 14);
  if (business?.phone || inv.owner.phone) doc.text(`Tel: ${business?.phone || inv.owner.phone}`, 300, contactY + 28);
  if (business?.email) doc.text(business.email, 300, contactY + 42);

  doc.font("Helvetica").fontSize(8).fillColor("#999999")
    .text(
      L(
        "Jemputan ini adalah PERIBADI dan hanya boleh digunakan SEKALI. Ia luput pada tarikh yang dinyatakan. Surat ini dijana oleh sistem D'Teratak Bak — Tempat Selesa, Urusan Lebih Mudah.",
        "This invitation is PRIVATE and SINGLE-USE only. It expires on the stated date. Generated by the D'Teratak Bak system — Your Comfort, Made Simple."
      ),
      54, doc.page.height - 46, { width: doc.page.width - 108, align: "center" }
    );

  try {
    await prisma.invitationCommunication.create({
      data: { invitationId: inv.id, ownerId: user.id, activity: "PDF_GENERATED", channel: "PDF" },
    });
  } catch {}

  doc.end();
  return done.then(
    (buf) =>
      new NextResponse(new Uint8Array(buf), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="DTeratakBak_Tenant_Invitation_${inv.id}.pdf"`,
        },
      })
  );
}
