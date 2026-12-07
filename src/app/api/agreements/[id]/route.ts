import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { saveFile, readFile, contentTypeFor, deleteFile } from "@/lib/storage";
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
// Clean, formal A4 layout modelled on a Malaysian residential tenancy agreement:
// schedules as tables (like the reference document), numbered conditions,
// generous spacing, page numbers. ~11pt body, black on white, subtle branding.
async function renderAgreementPdf(agreement: any): Promise<Buffer> {
  const landlord = JSON.parse(agreement.landlordDetailsSnapshot || "{}");
  const tenant = JSON.parse(agreement.tenantDetailsSnapshot || "{}");
  const property = JSON.parse(agreement.propertyDetailsSnapshot || "{}");
  const terms = JSON.parse(agreement.rentalTermsSnapshot || "{}");
  const clauses: { number: string; title: string; body: string }[] = JSON.parse(agreement.agreementContent || "[]");
  const lang = agreement.agreementLanguage === "en" ? "en" : "bm";
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  const fmt = (d?: string | Date | null) => (d ? new Date(d).toLocaleDateString(lang === "en" ? "en-MY" : "ms-MY", { day: "2-digit", month: "long", year: "numeric", timeZone: "Asia/Kuala_Lumpur" }) : "________________");
  const dash = (v?: string) => (v && v.trim() ? v : "________________");
  const rm = (v?: number | null) => (v !== undefined && v !== null ? `RM ${v.toFixed(2)}` : "RM ________");

  const doc = new PDFDocument({ margin: 60, size: "A4", bufferPages: true });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));

  const GREEN = "#145C43";
  const BLACK = "#1a1a1a";
  const GREY = "#555555";
  const W = doc.page.width - 120; // usable width

  // Header: small logo + reference (subtle branding, formal document)
  try {
    doc.image("public/logo-horizontal.png", 60, 50, { height: 36 });
  } catch { /* logo optional */ }
  doc.font("Helvetica").fontSize(8.5).fillColor(GREY)
    .text(`${L("No. Rujukan", "Reference No.")}: ${agreement.agreementReference}    ${L("Versi", "Version")}: v${agreement.agreementVersion}`, 60, 54, { align: "right", width: W });

  // continue content BELOW the logo block (logo bottom ≈ 50+36=86px)
  doc.y = 110;
  doc.font("Helvetica-Bold").fontSize(13).fillColor(BLACK)
    .text(agreement.documentTitle || (lang === "en" ? "RESIDENTIAL TENANCY AGREEMENT" : "SURAT PERJANJIAN PENYEWAAN RUMAH"), 60, 118, { align: "center", width: W, characterSpacing: 0.5 });
  doc.y = 140;
  doc.moveDown(0.3);
  doc.font("Helvetica").fontSize(9).fillColor(GREY)
    .text(L("D'Teratak Bak – Perjanjian Penyewaan Kediaman Standard", "D'Teratak Bak – Standard Residential Tenancy Agreement"), { align: "center" });
  doc.moveDown(0.6);
  doc.font("Helvetica").fontSize(10).fillColor(BLACK)
    .text(L("Perjanjian Sewaan ini dibuat pada", "This Tenancy Agreement is made on the"), { continued: true })
    .font("Helvetica-Bold").text(` ${fmt(new Date())} `, { continued: true })
    .font("Helvetica")
    .text(L("antara pihak-pihak berikut:", "between the following parties:"));
  doc.moveDown(0.5);

  // ---- First Schedule table (parties + property) ----
  const table = (
    title: string,
    rows: [string, string][],
    col1Width = 190,
  ) => {
    // keep the whole table on one page
    const estimated = rows.length * 26 + 50;
    if (doc.y + estimated > doc.page.height - 90) doc.addPage();

    doc.font("Helvetica-Bold").fontSize(10.5).fillColor(GREEN).text(title);
    doc.moveDown(0.4);
    const y0 = doc.y;
    const rowH = 26;
    const tableH = rows.length * rowH;
    doc.rect(60, y0, W, tableH).lineWidth(0.8).strokeColor("#bbbbbb").stroke();
    doc.moveTo(60 + col1Width, y0).lineTo(60 + col1Width, y0 + tableH).stroke();
    rows.forEach((r, i) => {
      const y = y0 + i * rowH;
      if (i > 0) doc.moveTo(60, y).lineTo(60 + W, y).stroke();
      doc.font("Helvetica-Bold").fontSize(9.5).fillColor(BLACK).text(r[0], 68, y + 8, { width: col1Width - 16, lineBreak: false });
      doc.font("Helvetica").fontSize(9.5).fillColor(BLACK).text(r[1], 60 + col1Width + 8, y + 8, { width: W - col1Width - 16 });
    });
    doc.y = y0 + tableH + 8;
  };

  table(L("JADUAL PERTAMA — MAKLUMAT ASAS", "FIRST SCHEDULE — BASIC INFORMATION"), [
    [L("Nama Pemilik", "Landlord Name"), dash(landlord.fullName)],
    [L("No. Telefon Pemilik", "Landlord Phone"), dash(landlord.phone)],
    [L("Nama Penyewa", "Tenant Name"), dash(tenant.fullName)],
    [L("No. Telefon Penyewa", "Tenant Phone"), dash(tenant.phone)],
    [L("Alamat Hartanah", "Property Address"), dash(property.address)],
    [L("Bilik / Unit", "Room / Unit"), dash(property.roomOrUnit || "")],
  ], 175);

  // ---- Second Schedule table (rental terms) ----
  table(L("JADUAL KEDUA — TERMA SEWAAN", "SECOND SCHEDULE — RENTAL TERMS"), [
    [L("Tempoh Sewaan", "Tenancy Period"), `${fmt(terms.tenancyStartDate || agreement.tenancyStartDate)}  ${L("hingga", "to")}  ${fmt(terms.tenancyEndDate || agreement.tenancyEndDate)}`],
    [L("Sewa Bulanan", "Monthly Rental"), rm(agreement.monthlyRent)],
    [L("Hari & Kaedah Bayaran", "Payment Due & Method"), `${L("Hari", "Day")}: ${dash(String(terms.dueDay || ""))}  ·  ${L("Kaedah", "Method")}: ${dash(terms.paymentMethod === "BANK_TRANSFER" ? L("Pindahan bank", "Bank transfer") : terms.paymentMethod === "DUITNOW" ? "DuitNow QR" : terms.paymentMethod === "CASH" ? L("Tunai", "Cash") : dash(terms.paymentMethod || ""))}`],
    [L("Deposit Sewa", "Rental Deposit"), rm(agreement.securityDeposit)],
    [L("Deposit Utiliti", "Utility Deposit"), rm(agreement.utilityDeposit)],
    [L("Sewa Pendahuluan", "Advance Rental"), rm(agreement.advanceRental)],
    [L("Jumlah Bayaran Awal", "Total Initial Payment"), rm(terms.totalInitialPayment)],
    [L("Tempoh Notis", "Notice Period"), terms.noticePeriodDays ? `${terms.noticePeriodDays} ${L("hari", "days")}` : "________________"],
  ], 175);

  // ---- Conditions ----
  if (doc.y > doc.page.height - 140) doc.addPage();
  doc.moveDown(0.8);
  doc.font("Helvetica-Bold").fontSize(10.5).fillColor(GREEN).text(L("TERMA-TERMA PERJANJIAN SEWA RUMAH", "TERMS AND CONDITIONS OF TENANCY"));
  doc.moveDown(0.5);
  doc.font("Helvetica").fontSize(10.5).fillColor(BLACK);

  for (const c of clauses) {
    const header = `${c.number}.  ${c.title}`;
    // avoid orphan headings: keep heading with at least ~70pt of body
    if (doc.y > doc.page.height - 120) doc.addPage();
    doc.font("Helvetica-Bold").fontSize(10.5).fillColor(BLACK).text(header, 60, doc.y, { width: W, lineGap: 3 });
    doc.font("Helvetica").fontSize(10.5).fillColor(BLACK).text(c.body, 60, doc.y, { width: W, lineGap: 4 });
    doc.moveDown(0.55);
  }

  if (terms.houseRules) {
    if (doc.y > doc.page.height - 120) doc.addPage();
    doc.font("Helvetica-Bold").fontSize(10.5).fillColor(BLACK).text(L("PERATURAN RUMAH TAMBAHAN", "ADDITIONAL HOUSE RULES"), 60, doc.y, { width: W });
    doc.font("Helvetica").fontSize(10.5).fillColor(BLACK).text(terms.houseRules, 60, doc.y, { width: W, lineGap: 4 });
    doc.moveDown(0.55);
  }
  if (terms.additionalTerms) {
    if (doc.y > doc.page.height - 120) doc.addPage();
    doc.font("Helvetica-Bold").fontSize(10.5).fillColor(BLACK).text(L("TERMA TAMBAHAN YANG DIPERSETUJUI", "ADDITIONAL AGREED TERMS"), 60, doc.y, { width: W });
    doc.font("Helvetica").fontSize(10.5).fillColor(BLACK).text(terms.additionalTerms, 60, doc.y, { width: W, lineGap: 4 });
    doc.moveDown(0.55);
  }

  // ---- signatures: keep the whole block together ----
  if (doc.y > doc.page.height - 210) doc.addPage();
  doc.moveDown(1);
  doc.font("Helvetica").fontSize(10).fillColor(BLACK)
    .text(L("PADA MASA MENYAKSIKAN HAL-HAL DI ATAS, pihak-pihak yang tersebut dalam perjanjian ini telah menandatangani di sini pada hari, bulan dan tahun tersebut di atas.", "IN WITNESS WHEREOF, the parties above have hereunto set their signatures on the day, month and year stated above."));
  doc.moveDown(1.2);

  const sigTop = doc.y;
  const colX = [60, 340];
  const colW = 230;
  const heads = [L("Pemilik / Tuau Rumah", "Landlord"), L("Penyewa", "Tenant")];
  for (let i = 0; i < 2; i++) {
    doc.font("Helvetica-Bold").fontSize(9.5).fillColor(BLACK).text(heads[i], colX[i], sigTop, { width: colW });
    doc.font("Helvetica").fontSize(9.5).fillColor(BLACK);
    doc.text(`${L("Nama", "Name")}: ${dash(i === 0 ? landlord.fullName : tenant.fullName)}`, colX[i], sigTop + 16, { width: colW });
    doc.text(`${L("No. IC", "ID No.")}: ________________`, colX[i], sigTop + 32, { width: colW });
    doc.text(`${L("Tarikh", "Date")}: ________________`, colX[i], sigTop + 48, { width: colW });
    // signing line with generous space
    doc.moveTo(colX[i], sigTop + 92).lineTo(colX[i] + colW - 20, sigTop + 92).lineWidth(0.7).strokeColor("#888888").stroke();
    doc.font("Helvetica").fontSize(8.5).fillColor(GREY).text(L("Tandatangan", "Signature"), colX[i], sigTop + 96, { width: colW });
  }
  doc.y = sigTop + 130;
  doc.font("Helvetica-Bold").fontSize(9.5).fillColor(BLACK).text(L("Saksi (jika ada)", "Witness (if any)"), 60, doc.y, { width: colW });
  doc.font("Helvetica").fontSize(9.5).fillColor(BLACK).text(`${L("Nama", "Name")}: ________________`, 60, doc.y + 16, { width: colW });
  doc.text(`${L("Tarikh", "Date")}: ________________`, 60, doc.y + 32, { width: colW });
  doc.moveTo(60, doc.y + 76).lineTo(60 + colW - 20, doc.y + 76).lineWidth(0.7).strokeColor("#888888").stroke();
  doc.font("Helvetica").fontSize(8.5).fillColor(GREY).text(L("Tandatangan", "Signature"), 60, doc.y + 80, { width: colW });

  // footer notice + page numbers
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    doc.font("Helvetica").fontSize(8).fillColor(GREY)
      .text(`${L("Muka surat", "Page")} ${i - range.start + 1} / ${range.count}`, 60, doc.page.height - 48, { align: "center", width: W });
    if (i === range.start) {
      doc.fontSize(7.5).fillColor("#999999")
        .text(L("Template ini adalah dokumen sampel D'Teratak Bak dan bukan nasihat undang-undang. Sila semak dengan keperluan undang-undang dan setem Malaysia yang berkenaan.", "This is a D'Teratak Bak sample template and not legal advice. Review against applicable Malaysian legal and stamping requirements."), 60, doc.page.height - 66, { align: "center", width: W });
    }
  }

  doc.end();
  return done;
}

// DELETE an eligible agreement permanently.
// Eligible: DRAFT, GENERATED, REJECTED, CANCELLED, EXPIRED, TERMINATED, ARCHIVED,
// or AWAITING_SIGNATURE that the tenant has NOT acknowledged.
// Protected (must archive/terminate instead): SIGNED_ACTIVE, or acknowledged/published awaiting-signature docs.
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const { id } = await params;

  const agreement = await prisma.tenancyAgreement.findFirst({
    where: { id, ownerId: user.id },
    include: { versions: { select: { documentStoragePath: true } } },
  });
  if (!agreement) return jsonError("NOT_FOUND", 404);

  const PROTECTED = ["SIGNED_ACTIVE"];
  const acknowledged = agreement.acknowledgedAt !== null;
  if (PROTECTED.includes(agreement.agreementStatus) || acknowledged) {
    return NextResponse.json(
      {
        error: "PROTECTED_AGREEMENT",
        message: "Surat perjanjian ini telah dipersetujui atau ditandatangani. Sila gunakan fungsi arkib atau penamatan perjanjian. / This agreement has already been accepted or signed. Please use the archive or termination function.",
      },
      { status: 409 }
    );
  }

  // collect storage paths for cleanup AFTER db commit (generated PDF, versions, legacy upload)
  const paths: string[] = [];
  if (agreement.generatedPdfPath) paths.push(agreement.generatedPdfPath);
  if (agreement.documentStoragePath) paths.push(agreement.documentStoragePath);
  if (agreement.signedDocumentPath) paths.push(agreement.signedDocumentPath);
  for (const v of agreement.versions) if (v.documentStoragePath) paths.push(v.documentStoragePath);

  await prisma.$transaction(async (tx) => {
    await tx.agreementVersion.deleteMany({ where: { agreementId: agreement.id } });
    await tx.tenancyAgreement.delete({ where: { id: agreement.id } });
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        actionType: "AGREEMENT_DELETED",
        entityType: "tenancyAgreement",
        entityId: agreement.id,
        metadata: JSON.stringify({ reference: agreement.agreementReference, status: agreement.agreementStatus, files: paths.length }),
      },
    });
  });

  // storage cleanup after successful commit
  for (const p of paths) {
    try { await deleteFile("agreements", p); } catch { /* retry-safe */ }
  }

  return NextResponse.json({ ok: true, deleted: true, filesRemoved: paths.length });
}
