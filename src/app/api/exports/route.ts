import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { toCents, fromCents } from "@/lib/utils";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);

  const { searchParams } = new URL(req.url);
  const format = searchParams.get("format") || "xlsx";
  const propertyId = searchParams.get("propertyId") || "";
  const from = searchParams.get("from") ? new Date(String(searchParams.get("from"))) : new Date(new Date().getFullYear(), 0, 1);
  const to = searchParams.get("to") ? new Date(String(searchParams.get("to"))) : new Date();

  const properties = await prisma.property.findMany({
    where: { ownerId: user.id, ...(propertyId ? { id: propertyId } : {}) },
    select: { id: true, propertyName: true, propertyType: true },
  });
  const propIds = properties.map((p) => p.id);
  const propNames = new Map(properties.map((p) => [p.id, p.propertyName]));

  // Verified homestay income
  const homestayPayments = await prisma.homestayPayment.findMany({
    where: { paymentStatus: "VERIFIED", verifiedAt: { gte: from, lte: to }, booking: { ownerId: user.id, propertyId: { in: propIds } } },
    include: { booking: { include: { property: true } } },
  });
  const rentalPayments = await prisma.rentalPayment.findMany({
    where: { status: "VERIFIED", verifiedAt: { gte: from, lte: to }, ownerId: user.id, propertyId: { in: propIds } },
    include: { tenancy: { include: { property: true, tenant: true } }, rentalCharge: true },
  });
  const expenses = await prisma.expense.findMany({
    where: { ownerId: user.id, propertyId: { in: propIds }, expenseDate: { gte: from, lte: to } },
    include: { property: true },
  });
  const refunds = await prisma.bookingRefund.findMany({
    where: { refundStatus: "REFUNDED", booking: { ownerId: user.id, propertyId: { in: propIds } }, processedAt: { gte: from, lte: to } },
    include: { booking: { include: { property: true } } },
  });

  const homestayIncome = fromCents(homestayPayments.reduce((s, p) => s + toCents(p.paymentAmount), 0));
  const rentalIncome = fromCents(rentalPayments.reduce((s, p) => s + toCents(p.amount), 0));
  const totalExpenses = fromCents(expenses.reduce((s, e) => s + toCents(e.amount), 0));
  const totalRefunds = fromCents(refunds.reduce((s, r) => s + toCents(r.refundAmount), 0));
  const netCashFlow = homestayIncome + rentalIncome - totalExpenses;

  const periodLabel = `${from.toLocaleDateString("en-MY")} – ${to.toLocaleDateString("en-MY")}`;

  if (format === "pdf") {
    return pdfReport(user.fullName, periodLabel, properties, homestayPayments, rentalPayments, expenses, refunds, { homestayIncome, rentalIncome, totalExpenses, totalRefunds, netCashFlow }, propNames);
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "D'Teratak Bak";
  const ws = wb.addWorksheet("Financial Report");

  ws.mergeCells("A1:F1");
  ws.getCell("A1").value = `D'Teratak Bak — Financial Report (${periodLabel})`;
  ws.getCell("A1").font = { bold: true, size: 14 };
  ws.mergeCells("A2:F2");
  ws.getCell("A2").value = `Owner: ${user.fullName}`;
  ws.getCell("A2").font = { size: 10 };

  ws.addRow([]);
  const summary = [
    ["Homestay Income", homestayIncome],
    ["Rental Income", rentalIncome],
    ["Total Expenses", totalExpenses],
    ["Refunds Processed", totalRefunds],
    ["Net Cash Flow", netCashFlow],
  ];
  for (const [label, val] of summary) {
    ws.addRow([label, val]).font = { bold: label === "Net Cash Flow" };
    ws.getCell(`B${ws.rowCount}`).numFmt = "#,##0.00";
  }
  ws.addRow([]);

  const hsSheet = wb.addWorksheet("Homestay Income");
  hsSheet.addRow(["Date", "Booking Ref", "Property", "Guest", "Method", "Amount (RM)"]);
  hsSheet.getRow(1).font = { bold: true };
  homestayPayments.forEach((p) => {
    hsSheet.addRow([
      p.verifiedAt?.toLocaleDateString("en-MY") || "",
      p.booking.bookingReference,
      p.booking.property.propertyName,
      p.booking.guestName,
      p.paymentMethod,
      p.paymentAmount,
    ]);
  });
  hsSheet.columns.forEach((c) => (c.width = 18));

  const rentSheet = wb.addWorksheet("Rental Income");
  rentSheet.addRow(["Date", "Property", "Tenant", "Category", "Period", "Method", "Amount (RM)"]);
  rentSheet.getRow(1).font = { bold: true };
  rentalPayments.forEach((p) => {
    rentSheet.addRow([
      p.verifiedAt?.toLocaleDateString("en-MY") || "",
      p.tenancy.property.propertyName,
      p.tenancy.tenant?.fullName || "-",
      p.rentalCharge?.category || "-",
      p.rentalCharge?.billingPeriod || "-",
      p.paymentMethod,
      p.amount,
    ]);
  });
  rentSheet.columns.forEach((c) => (c.width = 16));

  const expSheet = wb.addWorksheet("Expenses");
  expSheet.addRow(["Date", "Property", "Category", "Description", "Amount (RM)"]);
  expSheet.getRow(1).font = { bold: true };
  expenses.forEach((e) => {
    expSheet.addRow([e.expenseDate.toLocaleDateString("en-MY"), e.property.propertyName, e.category, e.description, e.amount]);
  });
  expSheet.columns.forEach((c) => (c.width = 18));

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="DTeratakBak-Financial-Report.xlsx"`,
    },
  });
}

function pdfReport(
  ownerName: string, periodLabel: string,
  properties: { id: string; propertyName: string; propertyType: string }[],
  homestayPayments: any[], rentalPayments: any[], expenses: any[], refunds: any[],
  totals: { homestayIncome: number; rentalIncome: number; totalExpenses: number; totalRefunds: number; netCashFlow: number },
  propNames: Map<string, string>
) {
  const doc = new PDFDocument({ margin: 50, size: "A4" });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));

  // header
  doc.rect(0, 0, doc.page.width, 90).fill("#145C43");
  doc.fill("#FFFFFF").fontSize(20).font("Helvetica-Bold").text("D'Teratak Bak", 50, 30);
  doc.fontSize(9).font("Helvetica").text("Tempat Selesa, Urusan Lebih Mudah.", 50, 55);

  doc.fill("#26332D").fontSize(14).font("Helvetica-Bold").text("Laporan Kewangan / Financial Report", 50, 120);
  doc.fontSize(10).font("Helvetica").text(`Pemilik / Owner: ${ownerName}`, 50, 142);
  doc.text(`Tempoh / Period: ${periodLabel}`, 50, 158);

  let y = 190;
  doc.fontSize(12).font("Helvetica-Bold").text("Ringkasan / Summary", 50, y);
  y += 22;
  const rows: [string, number][] = [
    ["Pendapatan Homestay / Homestay Income", totals.homestayIncome],
    ["Pendapatan Sewa / Rental Income", totals.rentalIncome],
    ["Perbelanjaan / Expenses", -totals.totalExpenses],
    ["Bayaran Balik / Refunds", -totals.totalRefunds],
    ["Aliran Tunai Bersih / Net Cash Flow", totals.netCashFlow],
  ];
  doc.moveTo(50, y).lineTo(545, y).strokeColor("#C5A46D").stroke();
  y += 8;
  for (const [label, val] of rows) {
    const bold = label.startsWith("Aliran");
    doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(10).fillColor("#26332D")
      .text(label, 50, y, { continued: false });
    doc.text(`RM ${val.toFixed(2)}`, 430, y, { width: 115, align: "right" });
    y += 18;
  }
  y += 15;

  doc.fontSize(12).font("Helvetica-Bold").text("Pendapatan Homestay / Homestay Income", 50, y); y += 20;
  doc.fontSize(9).font("Helvetica-Bold");
  doc.text("Date", 50, y); doc.text("Ref", 110, y); doc.text("Property", 200, y); doc.text("Guest", 350, y); doc.text("RM", 480, y, { width: 65, align: "right" });
  y += 14;
  doc.font("Helvetica");
  for (const p of homestayPayments.slice(0, 25)) {
    doc.text(p.verifiedAt?.toLocaleDateString("en-MY") || "", 50, y);
    doc.text(p.booking.bookingReference, 110, y);
    doc.text(p.booking.property.propertyName.slice(0, 28), 200, y);
    doc.text(p.booking.guestName.slice(0, 22), 350, y);
    doc.text(p.paymentAmount.toFixed(2), 480, y, { width: 65, align: "right" });
    y += 13;
    if (y > 740) { doc.addPage(); y = 60; }
  }

  y += 20;
  doc.fontSize(12).font("Helvetica-Bold").text("Pendapatan Sewa / Rental Income", 50, y); y += 20;
  doc.fontSize(9).font("Helvetica-Bold");
  doc.text("Date", 50, y); doc.text("Property", 110, y); doc.text("Tenant", 290, y); doc.text("Cat.", 420, y); doc.text("RM", 480, y, { width: 65, align: "right" });
  y += 14;
  doc.font("Helvetica");
  for (const p of rentalPayments.slice(0, 25)) {
    doc.text(p.verifiedAt?.toLocaleDateString("en-MY") || "", 50, y);
    doc.text(p.tenancy.property.propertyName.slice(0, 28), 110, y);
    doc.text((p.tenancy.tenant?.fullName || "-").slice(0, 22), 290, y);
    doc.text(p.rentalCharge?.category || "-", 420, y);
    doc.text(p.amount.toFixed(2), 480, y, { width: 65, align: "right" });
    y += 13;
    if (y > 740) { doc.addPage(); y = 60; }
  }

  y += 20;
  doc.fontSize(12).font("Helvetica-Bold").text("Perbelanjaan / Expenses", 50, y); y += 20;
  doc.fontSize(9).font("Helvetica-Bold");
  doc.text("Date", 50, y); doc.text("Property", 110, y); doc.text("Description", 260, y); doc.text("RM", 480, y, { width: 65, align: "right" });
  y += 14;
  doc.font("Helvetica");
  for (const e of expenses.slice(0, 25)) {
    doc.text(e.expenseDate.toLocaleDateString("en-MY"), 50, y);
    doc.text(e.property.propertyName.slice(0, 24), 110, y);
    doc.text(e.description.slice(0, 36), 260, y);
    doc.text(e.amount.toFixed(2), 480, y, { width: 65, align: "right" });
    y += 13;
    if (y > 740) { doc.addPage(); y = 60; }
  }

  doc.fontSize(8).fillColor("#888888").text("Dokumen ini dijana oleh sistem D'Teratak Bak berdasarkan rekod bayaran disahkan.", 50, doc.page.height - 60);

  doc.end();
  return done.then((buf) =>
    new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="DTeratakBak-Financial-Report.pdf"`,
      },
    })
  );
}
