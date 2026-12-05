import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";

// Collision-proof agreement reference: max sequence per year + retry (count-based generation collides after deletions)
async function nextAgreementReference(ownerId: string): Promise<string> {
  const year = new Date().getFullYear();
  const refs = await prisma.tenancyAgreement.findMany({
    where: { agreementReference: { startsWith: `DTB-AGR-${year}-` } },
    select: { agreementReference: true },
  });
  const maxSeq = refs.reduce((m, r) => Math.max(m, parseInt(r.agreementReference.split("-")[3], 10) || 0), 0);
  return `DTB-AGR-${year}-${String(maxSeq + 1).padStart(4, "0")}`;
}

async function createWithRefRetry(createFn: (ref: string) => Promise<any>): Promise<any> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const ref = await nextAgreementReference("");
    try {
      return await createFn(ref);
    } catch (e: any) {
      if (e?.code === "P2002" && attempt < 4) continue;
      throw e;
    }
  }
  throw new Error("REFERENCE_EXHAUSTED");
}


import { defaultTemplate } from "@/lib/agreement-template";
import { addMoney } from "@/lib/utils";
import { notify } from "@/lib/notifications";
import { saveFile, readFile } from "@/lib/storage";
import { toCents } from "@/lib/utils";

// Tenancy Agreement Generator — list agreements
export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const agreements = await prisma.tenancyAgreement.findMany({
    where: { ownerId: user.id },
    include: {
      tenancy: { include: { tenant: { select: { fullName: true } }, property: { select: { propertyName: true } } } },
      versions: { orderBy: { versionNumber: "desc" } },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ agreements });
}

// Create draft / generate / publish
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
  const body = await req.json().catch(() => null);
  if (!body?.action) return jsonError("MISSING_FIELDS");

  if (body.action === "CREATE_DRAFT") {
    const tenancyId = String(body.tenancyId);
    const tenancy = await prisma.tenancy.findFirst({
      where: { id: tenancyId, ownerId: user.id },
      include: {
        tenant: true,
        property: true,
        owner: true,
      },
    });
    if (!tenancy) return jsonError("NOT_FOUND", 404);

    const lang = body.language === "en" ? "en" : "bm";
    const content = body.content || defaultTemplate(lang);

    const landlord = {
      fullName: tenancy.owner.fullName,
      phone: tenancy.owner.phone || "",
      email: tenancy.owner.email,
      address: body.landlordAddress || "",
      idNumber: body.landlordIdNumber || "",
    };
    const tenant = {
      fullName: tenancy.tenant?.fullName || "",
      phone: tenancy.tenant?.phone || "",
      email: tenancy.tenant?.email || "",
      idNumber: body.tenantIdNumber || "",
    };
    const property = {
      name: tenancy.property.propertyName,
      address: `${tenancy.property.address}, ${tenancy.property.postcode || ""} ${tenancy.property.city}, ${tenancy.property.state}`,
      roomOrUnit: tenancy.roomOrUnit || "",
      facilities: tenancy.property.facilities || "[]",
    };
    const monthlyRent = body.monthlyRent ?? tenancy.monthlyRent;
    const securityDeposit = body.securityDeposit ?? addMoney(monthlyRent, monthlyRent);
    const utilityDeposit = body.utilityDeposit ?? Math.round((monthlyRent / 2) * 100) / 100;
    const advanceRental = body.advanceRental ?? monthlyRent;
    const terms = {
      tenancyStartDate: body.tenancyStartDate || tenancy.tenancyStart.toISOString(),
      tenancyEndDate: body.tenancyEndDate || tenancy.tenancyEnd?.toISOString() || "",
      dueDay: body.dueDay ?? tenancy.paymentDueDay,
      noticePeriodDays: body.noticePeriodDays ?? 60,
      paymentMethod: body.paymentMethod || "BANK_TRANSFER",
      houseRules: body.houseRules || "",
      additionalTerms: body.additionalTerms || "",
      totalInitialPayment: addMoney(securityDeposit, utilityDeposit, advanceRental),
    };

    const agreement = await createWithRefRetry(async (ref) =>
      prisma.tenancyAgreement.create({
      data: {
        agreementReference: ref,
        ownerId: user.id,
        tenantId: tenancy.id,
        propertyId: tenancy.propertyId,
        agreementLanguage: lang,
        agreementVersion: 1,
        agreementStatus: "DRAFT",
        landlordDetailsSnapshot: JSON.stringify(landlord),
        tenantDetailsSnapshot: JSON.stringify(tenant),
        propertyDetailsSnapshot: JSON.stringify(property),
        rentalTermsSnapshot: JSON.stringify(terms),
        agreementContent: JSON.stringify(content),
        monthlyRent, securityDeposit, utilityDeposit, advanceRental,
        tenancyStartDate: new Date(terms.tenancyStartDate),
        tenancyEndDate: terms.tenancyEndDate ? new Date(terms.tenancyEndDate) : null,
        documentTitle: lang === "en" ? "RESIDENTIAL TENANCY AGREEMENT" : "SURAT PERJANJIAN PENYEWAAN RUMAH",
        status: "ACTIVE",
      },
      }));
    return NextResponse.json({ ok: true, agreement });
  }

  if (body.action === "RENEW") {
    const source = await prisma.tenancyAgreement.findFirst({
      where: { id: String(body.agreementId), ownerId: user.id },
    });
    if (!source) return jsonError("NOT_FOUND", 404);
    const agreement = await createWithRefRetry(async (ref) =>
      prisma.tenancyAgreement.create({
      data: {
        agreementReference: ref,
        ownerId: user.id,
        tenantId: source.tenantId,
        propertyId: source.propertyId,
        agreementLanguage: source.agreementLanguage,
        agreementVersion: source.agreementVersion + 1,
        agreementStatus: "DRAFT",
        landlordDetailsSnapshot: source.landlordDetailsSnapshot,
        tenantDetailsSnapshot: source.tenantDetailsSnapshot,
        propertyDetailsSnapshot: source.propertyDetailsSnapshot,
        rentalTermsSnapshot: body.rentalTermsSnapshot || source.rentalTermsSnapshot,
        agreementContent: source.agreementContent,
        monthlyRent: body.monthlyRent ?? source.monthlyRent,
        securityDeposit: body.securityDeposit ?? source.securityDeposit,
        utilityDeposit: body.utilityDeposit ?? source.utilityDeposit,
        advanceRental: body.advanceRental ?? source.advanceRental,
        tenancyStartDate: body.tenancyStartDate ? new Date(String(body.tenancyStartDate)) : null,
        tenancyEndDate: body.tenancyEndDate ? new Date(String(body.tenancyEndDate)) : null,
        documentTitle: source.documentTitle,
        status: "ACTIVE",
      },
      }));
    return NextResponse.json({ ok: true, agreement });
  }

  return jsonError("INVALID_ACTION");
}
