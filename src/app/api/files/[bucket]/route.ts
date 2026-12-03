import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { readFile, contentTypeFor } from "@/lib/storage";
import { resolveBookingToken } from "@/lib/booking-token";
import { jsonError } from "@/lib/api";

// Secure authorised file access. Path: /api/files/<bucket>/<storagePath...>
export async function GET(req: NextRequest, { params }: { params: Promise<{ bucket: string }> }) {
  const { bucket } = await params;
  const { searchParams } = new URL(req.url);
  const path = searchParams.get("path");
  const bookingToken = searchParams.get("bt");
  if (!path) return jsonError("MISSING_FIELDS", 400);

  const user = await getSessionUser();

  async function serve(rel: string, bucketKey: Parameters<typeof readFile>[0], cacheKind: "public" | "private" = "private") {
    const data = await readFile(bucketKey, rel);
    if (!data) return jsonError("NOT_FOUND", 404);
    // Filenames are unique per upload, so public images can be cached hard;
    // private documents must never be cached in shared caches.
    const cacheControl = cacheKind === "public"
      ? "public, max-age=31536000, immutable"
      : "private, no-store";
    return new NextResponse(new Uint8Array(data), {
      headers: { "Content-Type": contentTypeFor(rel), "Cache-Control": cacheControl },
    });
  }

  switch (bucket) {
    case "property-images": {
      // public for published homestays; private for rentals (owner + assigned tenant)
      const image = await prisma.propertyImage.findFirst({
        where: { storagePath: path, property: { status: "PUBLISHED", propertyType: "HOMESTAY" } },
      });
      if (image) return serve(path, "propertyImages", "public");

      if (!user) return jsonError("UNAUTHORIZED", 401);
      const privImage = await prisma.propertyImage.findFirst({
        where: {
          storagePath: path,
          property: {
            OR: [
              { ownerId: user.id },
              { tenancies: { some: { profileId: user.id } } },
            ],
          },
        },
      });
      if (privImage) return serve(path, "propertyImages");
      return jsonError("UNAUTHORIZED", 401);
    }

    case "duitnow-qr": {
      if (!user || user.role !== "OWNER") {
        // guests with approved bookings may view QR via booking token
        if (bookingToken) {
          const booking = await resolveBookingToken(bookingToken);
          if (booking) {
            const setting = await prisma.ownerPaymentSetting.findFirst({
              where: { propertyId: booking.propertyId, duitnowQrStoragePath: path },
            });
            if (setting) return serve(path, "duitnowQr");
          }
        }
        // tenants may view QR of their property
        if (user?.role === "TENANT") {
          const setting = await prisma.ownerPaymentSetting.findFirst({
            where: { duitnowQrStoragePath: path, property: { tenancies: { some: { profileId: user.id } } } },
          });
          if (setting) return serve(path, "duitnowQr");
        }
        return jsonError("UNAUTHORIZED", 401);
      }
      const setting = await prisma.ownerPaymentSetting.findFirst({ where: { ownerId: user.id, duitnowQrStoragePath: path } });
      if (!setting) return jsonError("UNAUTHORIZED", 401);
      return serve(path, "duitnowQr");
    }

    case "homestay-receipts": {
      if (!user || user.role !== "OWNER") {
        if (bookingToken) {
          const booking = await resolveBookingToken(bookingToken);
          if (booking && (await prisma.homestayPayment.findFirst({ where: { receiptStoragePath: path, bookingId: booking.id } }))) {
            return serve(path, "homestayReceipts");
          }
        }
        return jsonError("UNAUTHORIZED", 401);
      }
      const payment = await prisma.homestayPayment.findFirst({ where: { receiptStoragePath: path, booking: { ownerId: user.id } } });
      if (!payment) return jsonError("UNAUTHORIZED", 401);
      return serve(path, "homestayReceipts");
    }

    case "rental-receipts": {
      if (!user) return jsonError("UNAUTHORIZED", 401);
      const payment = await prisma.rentalPayment.findFirst({
        where: {
          receiptStoragePath: path,
          ...(user.role === "OWNER" ? { ownerId: user.id } : { tenancy: { profileId: user.id } }),
        },
      });
      if (!payment) return jsonError("UNAUTHORIZED", 401);
      return serve(path, "rentalReceipts");
    }

    case "tenancy-agreements": {
      if (!user) return jsonError("UNAUTHORIZED", 401);
      const agreement = await prisma.tenancyAgreement.findFirst({
        where: {
          documentStoragePath: path,
          ...(user.role === "OWNER" ? { ownerId: user.id } : { tenancy: { profileId: user.id } }),
        },
      });
      if (!agreement) return jsonError("UNAUTHORIZED", 401);
      return serve(path, "agreements");
    }

    case "maintenance": {
      if (!user) return jsonError("UNAUTHORIZED", 401);
      const report = await prisma.maintenanceReport.findFirst({
        where: {
          imageStoragePath: path,
          ...(user.role === "OWNER" ? { ownerId: user.id } : { tenancy: { profileId: user.id } }),
        },
      });
      if (!report) return jsonError("UNAUTHORIZED", 401);
      return serve(path, "maintenance");
    }

    case "business-profile": {
      // public profile photo of the designated business contact
      const profile = await prisma.businessProfile.findFirst({ where: { profilePhotoPath: path } });
      if (profile) return serve(path, "businessProfile", "public");
      return jsonError("UNAUTHORIZED", 401);
    }

    case "expenses": {
      if (!user || user.role !== "OWNER") return jsonError("UNAUTHORIZED", 401);
      const expense = await prisma.expense.findFirst({ where: { attachmentStoragePath: path, ownerId: user.id } });
      if (!expense) return jsonError("UNAUTHORIZED", 401);
      return serve(path, "expenses");
    }

    default:
      return jsonError("NOT_FOUND", 404);
  }
}
