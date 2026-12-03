import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { saveFile, readFile, contentTypeFor } from "@/lib/storage";
import { notify } from "@/lib/notifications";
import PDFDocument from "pdfkit";

// Update draft (clauses/terms), change status, publish, acknowledge
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return jsonError("UNAUTHORIZED", 401);
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body?.action) return jsonError("MISSING_FIELDS");

  const agreement = await prisma.tenancyAgreement.findFirst({
    where: { id, ...(user.role === "OWNER" ? { ownerId: user.id } : { tenancy: { profileId: user.id } }) },
    include: { tenancy: { include: { tenant: true } } },
  });
  if (!agreement) return jsonError("NOT_FOUND", 404);

  switch (body.action) {
    case "UPDATE_DRAFT": {
      if (user.role !== "OWNER" || agreement.agreementStatus !== "DRAFT") return jsonError("INVALID_STATE", 409);
      const data: Record<string, unknown> = {};
      if (body.agreementContent) data.agreementContent = JSON.stringify(body.agreementContent);
      if (body.rentalTermsSnapshot) data.rentalTermsSnapshot = JSON.stringify(body.rentalTermsSnapshot);
      if (body.landlordDetailsSnapshot) data.landlordDetailsSnapshot = JSON.stringify(body.landlordDetailsSnapshot);
      if (body.monthlyRent !== undefined) data.monthlyRent = Number(body.monthlyRent);
      if (body.securityDeposit !== undefined) data.securityDeposit = Number(body.securityDeposit);
      if (body.utilityDeposit !== undefined) data.utilityDeposit = Number(body.utilityDeposit);
      if (body.advanceRental !== undefined) data.advanceRental = Number(body.advanceRental);
      if (body.tenancyStartDate) data.tenancyStartDate = new Date(String(body.tenancyStartDate));
      if (body.tenancyEndDate !== undefined) data.tenancyEndDate = body.tenancyEndDate ? new Date(String(body.tenancyEndDate)) : null;
      await prisma.tenancyAgreement.update({ where: { id }, data });
      return NextResponse.json({ ok: true });
    }

    case "GENERATE_PDF": {
      if (user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
      const pdf = await renderAgreementPdf(agreement);
      const rel = await saveFile("agreements", `${agreement.agreementReference}.pdf`, pdf);
      const version = await prisma.agreementVersion.create({
        data: {
          agreementId: agreement.id,
          versionNumber: agreement.agreementVersion,
          agreementContentSnapshot: agreement.agreementContent,
          documentStoragePath: rel,
          createdBy: user.id,
        },
      });
      await prisma.tenancyAgreement.update({
        where: { id },
        data: { generatedPdfPath: rel, agreementStatus: agreement.agreementStatus === "DRAFT" ? "GENERATED" : agreement.agreementStatus },
      });
      return NextResponse.json({ ok: true, versionId: version.id, path: rel });
    }

    case "PUBLISH": {
      if (user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
      if (!agreement.generatedPdfPath) return jsonError("GENERATE_FIRST", 409);
      await prisma.tenancyAgreement.update({ where: { id }, data: { agreementStatus: "AWAITING_SIGNATURE", publishedAt: new Date() } });
      if (agreement.tenancy.profileId) {
        await notify({
          recipientProfileId: agreement.tenancy.profileId,
          notificationType: "AGREEMENT_PUBLISHED",
          title: "Perjanjian Sewaan Diterbitkan / Agreement Published",
          message: `${agreement.agreementReference} — ${agreement.documentTitle}`,
        });
      }
      return NextResponse.json({ ok: true });
    }

    case "ACKNOWLEDGE": {
      if (user.role !== "TENANT") return jsonError("UNAUTHORIZED", 401);
      await prisma.tenancyAgreement.update({ where: { id }, data: { acknowledgedAt: new Date() } });
      return NextResponse.json({ ok: true });
    }

    case "SET_STATUS": {
      if (user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
      const st = String(body.status);
      if (!["DRAFT", "GENERATED", "AWAITING_SIGNATURE", "SIGNED_ACTIVE", "EXPIRED", "TERMINATED", "ARCHIVED"].includes(st)) {
        return jsonError("INVALID_STATUS");
      }
      await prisma.tenancyAgreement.update({ where: { id }, data: { agreementStatus: st } });
      return NextResponse.json({ ok: true });
    }

    default:
      return jsonError("INVALID_ACTION");
  }
}

// Upload signed copy
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const { id } = await params;
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return jsonError("NO_FILES");
  if (file.type !== "application/pdf") return jsonError("INVALID_FILE_TYPE");
  if (file.size > 10 * 1024 * 1024) return jsonError("FILE_TOO_LARGE");

  const agreement = await prisma.tenancyAgreement.findFirst({ where: { id, ownerId: user.id } });
  if (!agreement) return jsonError("NOT_FOUND", 404);

  const buf = Buffer.from(await file.arrayBuffer());
  const rel = await saveFile("agreements", `signed-${agreement.agreementReference}.pdf`, buf);
  await prisma.tenancyAgreement.update({
    where: { id },
    data: { signedDocumentPath: rel, agreementStatus: "SIGNED_ACTIVE" },
  });
  return NextResponse.json({ ok: true });
}

// Download generated / signed PDF (owner or assigned tenant)
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return jsonError("UNAUTHORIZED", 401);
  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind") || "generated";

  const agreement = await prisma.tenancyAgreement.findFirst({
    where: { id, ...(user.role === "OWNER" ? { ownerId: user.id } : { tenancy: { profileId: user.id } }) },
  });
  if (!agreement) return jsonError("NOT_FOUND", 404);

  const path = kind === "signed" ? agreement.signedDocumentPath : agreement.generatedPdfPath || agreement.documentStoragePath;
  if (!path) return jsonError("NOT_FOUND", 404);
  const data = await readFile("agreements", path);
  if (!data) return jsonError("NOT_FOUND", 404);
  return new NextResponse(new Uint8Array(data), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${agreement.agreementReference}.pdf"` },
  });
}

// ---- PDF rendering ----
async function renderAgreementPdf(agreement: any): Promise<Buffer> {
  const landlord = JSON.parse(agreement.landlordDetailsSnapshot || "{}");
  const tenant = JSON.parse(agreement.tenantDetailsSnapshot || "{}");
  const property = JSON.parse(agreement.propertyDetailsSnapshot || "{}");
  const terms = JSON.parse(agreement.rentalTermsSnapshot || "{}");
  const clauses: { number: string; title: string; body: string }[] = JSON.parse(agreement.agreementContent || "[]");
  const lang = agreement.agreementLanguage === "en" ? "en" : "bm";
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  const fmt = (d?: string | Date | null) => (d ? new Date(d).toLocaleDateString(lang === "en" ? "en-MY" : "ms-MY", { timeZone: "Asia/Kuala_Lumpur" }) : "—");
  const rm = (v?: number | null) => (v !== undefined && v !== null ? `RM ${v.toFixed(2)}` : "—");

  const doc = new PDFDocument({ margin: 54, size: "A4" });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));

  // header
  doc.image("public/logo-horizontal.png", 54, 40, { height: 44 }).moveDown(1.2);
  doc.font("Helvetica-Bold").fontSize(14).fillColor("#123D32").text(agreement.documentTitle || (lang === "en" ? "RESIDENTIAL TENANCY AGREEMENT" : "SURAT PERJANJIAN PENYEWAAN RUMAH"), { align: "center" });
  doc.moveDown(0.3);
  doc.font("Helvetica").fontSize(9).fillColor("#555").text(`${L("No. Rujukan", "Reference")}: ${agreement.agreementReference}   |   ${L("Tarikh", "Date")}: ${fmt(new Date())}   |   ${L("Versi", "Version")}: v${agreement.agreementVersion}`, { align: "center" });
  doc.moveDown(1);

  const section = (title: string) => {
    doc.moveDown(0.5);
    doc.font("Helvetica-Bold").fontSize(10).fillColor("#145C43").text(title);
    doc.moveDown(0.3);
    doc.font("Helvetica").fontSize(10).fillColor("#26332D");
  };
  const kv = (label: string, value: string) => {
    doc.font("Helvetica-Bold").fontSize(10).text(`${label}: `, { continued: true });
    doc.font("Helvetica").fontSize(10).text(value || "—");
  };

  section(L("MAKLUMAT PEMILIK / LANDLORD", "LANDLORD INFORMATION"));
  kv(L("Nama", "Name"), landlord.fullName);
  kv(L("Telefon", "Phone"), landlord.phone);
  kv(L("Emel", "Email"), landlord.email);
  if (landlord.address) kv(L("Alamat", "Address"), landlord.address);

  section(L("MAKLUMAT PENYEWA / TENANT", "TENANT INFORMATION"));
  kv(L("Nama", "Name"), tenant.fullName);
  kv(L("Telefon", "Phone"), tenant.phone);
  kv(L("Emel", "Email"), tenant.email);

  section(L("MAKLUMAT HARTANAH / PROPERTY", "PROPERTY DETAILS"));
  kv(L("Nama Hartanah", "Property"), property.name);
  kv(L("Alamat", "Address"), property.address);
  if (property.roomOrUnit) kv(L("Bilik/Unit", "Room/Unit"), property.roomOrUnit);

  section(L("TERMA SEWAAN / RENTAL TERMS", "RENTAL TERMS"));
  kv(L("Sewa Bulanan", "Monthly Rental"), rm(agreement.monthlyRent));
  kv(L("Hari Akhir Bayaran", "Due Day"), terms.dueDay ? String(terms.dueDay) : "—");
  kv(L("Tarikh Mula", "Start Date"), fmt(terms.tenancyStartDate || agreement.tenancyStartDate));
  kv(L("Tarikh Tamat", "End Date"), fmt(terms.tenancyEndDate || agreement.tenancyEndDate));
  kv(L("Deposit Sekuriti", "Security Deposit"), rm(agreement.securityDeposit));
  kv(L("Deposit Utiliti", "Utility Deposit"), rm(agreement.utilityDeposit));
  kv(L("Sewa Pendahuluan", "Advance Rental"), rm(agreement.advanceRental));
  kv(L("Jumlah Bayaran Awal", "Total Initial Payment"), rm(terms.totalInitialPayment));
  kv(L("Tempoh Notis", "Notice Period"), terms.noticePeriodDays ? `${terms.noticePeriodDays} ${L("hari", "days")}` : "—");
  if (terms.houseRules) kv(L("Peraturan Rumah", "House Rules"), terms.houseRules);
  if (terms.additionalTerms) kv(L("Terma Tambahan", "Additional Terms"), terms.additionalTerms);

  section(L("TERMA DAN SYARAT", "TERMS AND CONDITIONS"));
  for (const c of clauses) {
    doc.font("Helvetica-Bold").fontSize(10).text(`${c.number}. ${c.title}`);
    doc.font("Helvetica").fontSize(10).text(c.body, { indent: 14 });
    doc.moveDown(0.2);
    if (doc.y > 700) doc.addPage();
  }

  // signatures
  if (doc.y > 620) doc.addPage();
  doc.moveDown(1);
  section(L("TANDATANGAN / SIGNATURES", "SIGNATURES"));
  const sigY = doc.y + 30;
  const col = (x: number, role: string, name: string) => {
    doc.font("Helvetica-Bold").fontSize(9).text(role, x, sigY - 40);
    doc.moveTo(x, sigY + 24).lineTo(x + 210, sigY + 24).strokeColor("#999").stroke();
    doc.font("Helvetica").fontSize(9).fillColor("#26332D").text(name, x, sigY + 28);
    doc.fontSize(9).fillColor("#777").text(L("Tarikh: ________", "Date: ________"), x, sigY + 44);
  };
  col(54, L("Pemilik / Landlord", "Landlord"), landlord.fullName || "____________");
  col(310, L("Penyewa / Tenant", "Tenant"), tenant.fullName || "____________");
  col(54, L("Saksi / Witness", "Witness"), "____________");
  doc.fontSize(8).fillColor("#888").text(
    L("Template ini adalah sampel dan bukan dokumen bermatlamat undang-undang. Sila semak dengan keperluan undang-undang dan setem Malaysia yang berkenaan.",
      "This template is a sample and not intended as legal advice. Review against applicable Malaysian legal and stamping requirements."),
    54, doc.page.height - 70, { width: doc.page.width - 108 }
  );

  doc.end();
  return done;
}
