import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding D'Teratak Bak demo data...");

  // Owner account
  const owner = await prisma.profile.upsert({
    where: { email: "owner@dteratak.test" },
    update: {},
    create: {
      fullName: "Ahmad bin Ismail",
      email: "owner@dteratak.test",
      phone: "0123456789",
      passwordHash: bcrypt.hashSync("Password123", 10),
      role: "OWNER",
      preferredLanguage: "bm",
    },
  });

  const tenantProfile = await prisma.profile.upsert({
    where: { email: "tenant@dteratak.test" },
    update: {},
    create: {
      fullName: "Siti binti Ali",
      email: "tenant@dteratak.test",
      phone: "0198765432",
      passwordHash: bcrypt.hashSync("Password123", 10),
      role: "TENANT",
      preferredLanguage: "bm",
    },
  });

  // Homestay
  const homestay = (await prisma.property.findFirst({ where: { ownerId: owner.id, propertyName: "Homestay Melati Kota Bharu" } })) ||
    await prisma.property.create({
      data: {
        ownerId: owner.id,
        propertyName: "Homestay Melati Kota Bharu",
        propertyType: "HOMESTAY",
        descriptionBm: "Homestay selesa di Kota Bharu, berhampiran pasar Siti Khadijah dan pantai Cahaya Bulan. Sesuai untuk keluarga.",
        descriptionEn: "A comfortable homestay in Kota Bharu, near Siti Khadijah Market and Cahaya Bulan beach. Ideal for families.",
        address: "Jalan Padang Tembak, 15200",
        city: "Kota Bharu",
        state: "Kelantan",
        postcode: "15200",
        latitude: 6.1250,
        longitude: 102.2386,
        pricePerNight: 180,
        cleaningFee: 30,
        bedrooms: 3,
        bathrooms: 2,
        guestCapacity: 8,
        minStayNights: 1,
        checkInTime: "15:00",
        checkOutTime: "12:00",
        facilities: JSON.stringify(["WiFi", "Air conditioning", "TV", "Washing machine", "Free parking", "Kitchen"]),
        houseRulesBm: "Dilarang merokok. Dilarang bawa haiwan kesayangan.",
        houseRulesEn: "No smoking. No pets allowed.",
        status: "PUBLISHED",
        depositType: "PERCENT",
        depositValue: 50,
        cashAllowed: true,
      },
    });

  const rental = (await prisma.property.findFirst({ where: { ownerId: owner.id, propertyName: "Rumah Sewa Taman Melati" } })) ||
    await prisma.property.create({
      data: {
        ownerId: owner.id,
        propertyName: "Rumah Sewa Taman Melati",
        propertyType: "RENTAL",
        descriptionBm: "Rumah teres dua tingkat di Taman Melati, sesuai untuk keluarga.",
        descriptionEn: "A double-storey terrace house in Taman Melati, suitable for families.",
        address: "Lot 45, Jalan Melati 3, Taman Melati",
        city: "Kuala Lumpur",
        state: "Kuala Lumpur",
        postcode: "53100",
        monthlyRent: 850,
        bedrooms: 3,
        bathrooms: 2,
        facilities: JSON.stringify(["WiFi", "Air conditioning", "Free parking"]),
        status: "OCCUPIED",
      },
    });

  // contacts + payment settings
  for (const p of [homestay, rental]) {
    await prisma.propertyContactSetting.upsert({
      where: { propertyId: p.id },
      create: {
        ownerId: owner.id, propertyId: p.id,
        hostDisplayName: "Ahmad Ismail", phoneNumber: "60123456789",
        whatsappNumber: "60123456789", businessEmail: "owner@dteratak.test",
        contactHours: "9am - 9pm", publicContactEnabled: true,
      },
      update: {},
    });
    await prisma.ownerPaymentSetting.upsert({
      where: { propertyId: p.id },
      create: {
        ownerId: owner.id, propertyId: p.id,
        bankName: "Bank Simpanan Nasional", accountHolderName: "Ahmad bin Ismail",
        bankAccountNumber: "1234567890",
        acceptedPaymentMethods: "DUITNOW,BANK_TRANSFER,CASH",
        paymentDeadlineHours: 24, reviewDeadlineHours: 48,
        paymentInstructions: "Sila buat bayaran dan muat naik resit. Rujukan: nombor tempahan.",
        cancellationPolicy: "Pembatalan 7 hari sebelum daftar masuk: bayaran balik penuh.",
        refundPolicy: "Bayaran balik diproses dalam tempoh 7 hari bekerja.",
      },
      update: {},
    });
  }

  // Rental photos (use placeholder public images so cards render) — leave properties without images; owners upload real photos.

  // Tenancy + charges
  const tenancy = (await prisma.tenancy.findFirst({ where: { propertyId: rental.id, profileId: tenantProfile.id } })) ||
    await prisma.tenancy.create({
      data: {
        ownerId: owner.id,
        propertyId: rental.id,
        profileId: tenantProfile.id,
        roomOrUnit: "Keseluruhan rumah",
        tenancyStart: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
        monthlyRent: 850,
        paymentDueDay: 5,
        depositAmount: 1700,
        utilityInfo: "Tiada"
        ,
        status: "ACTIVE",
      },
    });

  // Generate a few monthly charges
  const now = new Date();
  for (let i = 2; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const period = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    await prisma.rentalCharge.upsert({
      where: { tenantId_category_billingPeriod: { tenantId: tenancy.id, category: "RENT", billingPeriod: period } },
      create: {
        ownerId: owner.id, tenantId: tenancy.id, propertyId: rental.id,
        category: "RENT", billingPeriod: period, amountDue: 850,
        dueDate: new Date(d.getFullYear(), d.getMonth(), 5),
        status: i === 0 ? "PENDING" : i === 1 ? "PAID" : "PAID",
      },
      update: {},
    });
  }

  // A sample verified rental payment
  const paidCharge = await prisma.rentalCharge.findFirst({ where: { tenantId: tenancy.id, status: "PAID" } });
  if (paidCharge && (await prisma.rentalPayment.count({ where: { rentalChargeId: paidCharge.id } })) === 0) {
    await prisma.rentalPayment.create({
      data: {
        ownerId: owner.id, tenantId: tenancy.id, propertyId: rental.id,
        rentalChargeId: paidCharge.id, paymentMethod: "BANK_TRANSFER",
        amount: 850, paymentDate: paidCharge.dueDate, status: "VERIFIED",
        transactionReference: "DEMO-TRX-001", verifiedBy: owner.id, verifiedAt: new Date(),
      },
    });
  }

  // Demo booking with tracking link
  if ((await prisma.homestayBooking.count({ where: { ownerId: owner.id } })) === 0) {
    const checkIn = new Date(now.getFullYear(), now.getMonth(), 20);
    const checkOut = new Date(now.getFullYear(), now.getMonth(), 22);
    const booking = await prisma.homestayBooking.create({
      data: {
        bookingReference: "DTB-2026-0001",
        ownerId: owner.id,
        propertyId: homestay.id,
        guestName: "Nurul Hidayah",
        guestEmail: "guest@example.test",
        guestPhone: "01122233344",
        checkInDate: checkIn,
        checkOutDate: checkOut,
        numberOfAdults: 2, numberOfChildren: 2, totalGuests: 4,
        numberOfNights: 2,
        nightlyRateSnapshot: 180,
        cleaningFeeSnapshot: 30,
        totalAmount: 390,
        requiredDeposit: 195,
        bookingStatus: "PENDING",
        paymentStatus: "UNPAID",
        cancellationPolicySnapshot: "Pembatalan 7 hari: bayaran balik penuh.",
        paymentPolicySnapshot: JSON.stringify({ depositType: "PERCENT", depositValue: 50 }),
      },
    });
    await prisma.bookingStatusHistory.create({
      data: { bookingId: booking.id, previousStatus: "PENDING", newStatus: "PENDING", remarks: "Demo booking request" },
    });
    await prisma.bookingAccessToken.create({
      data: { bookingId: booking.id, tokenHash: crypto.createHash("sha256").update("demo-token").digest("hex") },
    });
    console.log("Demo booking tracking link token (dev only): demo-token");
  }

  // An attraction
  if ((await prisma.attraction.count({ where: { propertyId: homestay.id } })) === 0) {
    await prisma.attraction.create({
      data: {
        propertyId: homestay.id, attractionName: "Pasar Siti Khadijah", category: "SHOPPING",
        address: "Jalan Padang Tembak, Kota Bharu", latitude: 6.1282, longitude: 102.2389,
        description: "Pasar terkenal dengan makanan tempatan dan kain batik.",
      },
    });
  }

  console.log("Seed complete.");
  console.log("Owner login:  owner@dteratak.test / Password123");
  console.log("Tenant login: tenant@dteratak.test / Password123");
}

main().finally(() => prisma.$disconnect());
