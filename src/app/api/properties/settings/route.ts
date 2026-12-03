import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";

// Owner contact + payment settings per property
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.propertyId) return jsonError("MISSING_FIELDS");

  const property = await prisma.property.findFirst({ where: { id: String(body.propertyId), ownerId: user.id } });
  if (!property) return jsonError("NOT_FOUND", 404);

  if (body.contact) {
    const c = body.contact;
    await prisma.propertyContactSetting.upsert({
      where: { propertyId: property.id },
      create: { ownerId: user.id, propertyId: property.id },
      update: {
        hostDisplayName: c.hostDisplayName ?? null,
        phoneNumber: c.phoneNumber ?? null,
        whatsappNumber: c.whatsappNumber ?? null,
        businessEmail: c.businessEmail ?? null,
        contactHours: c.contactHours ?? null,
        publicContactEnabled: Boolean(c.publicContactEnabled),
      },
    });
  }

  if (body.payment) {
    const p = body.payment;
    await prisma.ownerPaymentSetting.upsert({
      where: { propertyId: property.id },
      create: { ownerId: user.id, propertyId: property.id },
      update: {
        bankName: p.bankName ?? null,
        accountHolderName: p.accountHolderName ?? null,
        bankAccountNumber: p.bankAccountNumber ?? null,
        acceptedPaymentMethods: p.acceptedPaymentMethods ?? "DUITNOW,BANK_TRANSFER",
        qrEnabled: p.qrEnabled ?? true,
        bankTransferEnabled: p.bankTransferEnabled ?? true,
        paymentDeadlineHours: Number(p.paymentDeadlineHours) || 24,
        reviewDeadlineHours: Number(p.reviewDeadlineHours) || 48,
        balanceDueBeforeCheckin: Boolean(p.balanceDueBeforeCheckin),
        paymentInstructions: p.paymentInstructions ?? "",
        cancellationPolicy: p.cancellationPolicy ?? "",
        refundPolicy: p.refundPolicy ?? "",
      },
    });
  }

  return NextResponse.json({ ok: true });
}
