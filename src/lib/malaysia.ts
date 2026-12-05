// Malaysian states (13 states + 3 federal territories) and major cities/districts.
export const MALAYSIAN_STATES: { value: string; labelBm: string; labelEn: string }[] = [
  { value: "Johor", labelBm: "Johor", labelEn: "Johor" },
  { value: "Kedah", labelBm: "Kedah", labelEn: "Kedah" },
  { value: "Kelantan", labelBm: "Kelantan", labelEn: "Kelantan" },
  { value: "Melaka", labelBm: "Melaka", labelEn: "Melaka" },
  { value: "Negeri Sembilan", labelBm: "Negeri Sembilan", labelEn: "Negeri Sembilan" },
  { value: "Pahang", labelBm: "Pahang", labelEn: "Pahang" },
  { value: "Perak", labelBm: "Perak", labelEn: "Perak" },
  { value: "Perlis", labelBm: "Perlis", labelEn: "Perlis" },
  { value: "Pulau Pinang", labelBm: "Pulau Pinang", labelEn: "Penang" },
  { value: "Sabah", labelBm: "Sabah", labelEn: "Sabah" },
  { value: "Sarawak", labelBm: "Sarawak", labelEn: "Sarawak" },
  { value: "Selangor", labelBm: "Selangor", labelEn: "Selangor" },
  { value: "Terengganu", labelBm: "Terengganu", labelEn: "Terengganu" },
  { value: "W.P. Kuala Lumpur", labelBm: "W.P. Kuala Lumpur", labelEn: "Federal Territory Kuala Lumpur" },
  { value: "W.P. Labuan", labelBm: "W.P. Labuan", labelEn: "Federal Territory Labuan" },
  { value: "W.P. Putrajaya", labelBm: "W.P. Putrajaya", labelEn: "Federal Territory Putrajaya" },
];

export const MAJOR_CITIES: Record<string, string[]> = {
  "Johor": ["Johor Bahru", "Batu Pahat", "Muar", "Kluang", "Pontian", "Segamat", "Kota Tinggi", "Mersing", "Pasir Gudang", "Skudai", "Iskandar Puteri", "Kulai", "Pekan Nenas", "Desaru"],
  "Kedah": ["Alor Setar", "Sungai Petani", "Kulim", "Langkawi", "Baling", "Padang Mat Sirat", "Jitra", "Kuala Kedah"],
  "Kelantan": ["Kota Bharu", "Pasir Mas", "Tanah Merah", "Bachok", "Kuala Krai", "Machang", "Pasir Puteh", "Wakaf Bharu", "Pengkalan Chepa", "Rantau Panjang"],
  "Melaka": ["Melaka City", "Ayer Keroh", "Bukit Beruang", "Ayer Molek", "Jasin", "Masjid Tanah", "Alor Gajah"],
  "Negeri Sembilan": ["Seremban", "Nilai", "Port Dickson", "Senawang", "Rembau", "Kuala Pilah", "Jempol"],
  "Pahang": ["Kuantan", "Cameron Highlands", "Temerloh", "Mentakab", "Bentong", "Raub", "Jerantut", "Genting Highlands", "Bukit Tinggi", "Pekan", "Muadzam Shah"],
  "Perak": ["Ipoh", "Taiping", "Teluk Intan", "Sitiawan", "Kuala Kangsar", "Batu Gajah", "Parit Buntar", "Lumut", "Gerik", "Sungai Siput"],
  "Perlis": ["Kangar", "Arau", "Padang Besar"],
  "Pulau Pinang": ["George Town", "Bayan Lepas", "Butterworth", "Bukit Mertajam", "Balik Pulau", "Tanjung Tokong", "Air Itam", "Nibong Tebal"],
  "Sabah": ["Kota Kinabalu", "Sandakan", "Tawau", "Lahad Datu", "Keningau", "Semporna", "Kudat", "Kundasang", "Papar", "Beaufort"],
  "Sarawak": ["Kuching", "Miri", "Sibu", "Bintulu", "Limbang", "Sarikei", "Sri Aman", "Kapit", "Kota Samarahan", "Betong"],
  "Selangor": ["Shah Alam", "Petaling Jaya", "Subang Jaya", "Klang", "Kajang", "Rawang", "Ampang", "Cyberjaya", "Puchong", "Sepang", "Kuala Selangor", "Semenyih", "Gombak", "Bangi", "Banting", "Sabak Bernam"],
  "Terengganu": ["Kuala Terengganu", "Kemaman", "Dungun", "Ketereh", "Besut", "Marang", "Kerteh", "Paka"],
  "W.P. Kuala Lumpur": ["Bukit Bintang", "Cheras", "Bangsar", "Mont Kiara", "Setapak", "Kepong", "Segambut", "Sentul", "Old Klang Road", "Titiwangsa"],
  "W.P. Labuan": ["Labuan Town"],
  "W.P. Putrajaya": ["Presint 1", "Presint 2", "Presint 3", "Presint 4", "Presint 5", "Presint 6"],
};

// Generate 30-minute interval times, 12-hour format
export function generateTimeOptions(): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  for (let h = 0; h < 24; h++) {
    for (const m of [0, 30]) {
      const hour12 = h % 12 === 0 ? 12 : h % 12;
      const ampm = h < 12 ? "AM" : "PM";
      const value = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      out.push({ value, label: `${hour12}:${String(m).padStart(2, "0")} ${ampm}` });
    }
  }
  return out;
}

export const PAYMENT_DEADLINE_OPTIONS = [1, 2, 3, 6, 12, 24, 48, 72];
export const REVIEW_DEADLINE_OPTIONS = [1, 3, 6, 12, 24, 48, 72];
export const SEARCH_RADIUS_OPTIONS = [1, 3, 5, 10, 15, 20, 30, 50];
export const TRAVEL_DURATION_OPTIONS = [1, 2, 3, 4, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90, 120];

export function formatDurationLabel(minutes: number, lang: "bm" | "en"): string {
  if (minutes < 60) return lang === "en" ? `${minutes} minute${minutes > 1 ? "s" : ""}` : `${minutes} minit`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return lang === "en" ? (h === 1 ? "1 hour" : `${h} hours`) : (h === 1 ? "1 jam" : `${h} jam`);
  return lang === "en" ? `${h}h ${m}m` : `${h} jam ${m} minit`;
}

// Tenant invitation message templates (V5.1)
export function buildInvitationMessage(opts: {
  lang: "bm" | "en";
  tenantName: string;
  propertyName: string;
  propertyAddress: string;
  pin: string;
  expiresAt: Date;
  registrationUrl: string;
  ownerName?: string;
  ownerPhone?: string;
  businessName?: string;
  additionalMessage?: string;
}): string {
  const exp = opts.expiresAt.toLocaleString(opts.lang === "en" ? "en-MY" : "ms-MY", {
    day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kuala_Lumpur",
  });
  if (opts.lang === "en") {
    return `Hello ${opts.tenantName},

Welcome to D'Teratak Bak!

You have been invited to register as a tenant for the following rental property:

Property Name: ${opts.propertyName}
Address: ${opts.propertyAddress}

Registration Details:

Invitation PIN: ${opts.pin}
PIN Expiration: ${exp}

Registration Link:
${opts.registrationUrl}

Please follow these steps:

1. Open the registration link above.
2. Enter your invitation PIN.
3. Complete your personal information.
4. Create your account password.
5. Log in to the D'Teratak Bak Tenant Portal.

Through the tenant portal, you can manage monthly rental payments, utility bills, payment receipts, tenancy agreements and maintenance requests.
${opts.additionalMessage ? `\n${opts.additionalMessage}\n` : ""}
This PIN can only be used once. Please complete your registration before it expires and do not share your PIN with anyone else.

If you have any questions, please contact D'Teratak Bak management.${opts.ownerPhone ? `\nContact: ${opts.ownerName || ""} — ${opts.ownerPhone}` : ""}

Thank you.

D'Teratak Bak
Your Comfort, Made Simple.`;
  }
  return `Assalamualaikum dan salam sejahtera, ${opts.tenantName}.

Selamat datang ke D'Teratak Bak!

Anda telah dijemput untuk mendaftar sebagai penyewa bagi kediaman berikut:

Nama Rumah: ${opts.propertyName}
Alamat: ${opts.propertyAddress}

Maklumat Pendaftaran:

PIN Jemputan: ${opts.pin}
Tarikh Luput PIN: ${exp}

Pautan Pendaftaran:
${opts.registrationUrl}

Sila ikuti langkah berikut:

1. Klik pautan pendaftaran di atas.
2. Masukkan PIN jemputan yang diberikan.
3. Lengkapkan maklumat peribadi anda.
4. Cipta kata laluan untuk akaun anda.
5. Log masuk ke Portal Penyewa D'Teratak Bak.

Melalui portal penyewa, anda boleh menguruskan bayaran sewa bulanan, bil utiliti, resit pembayaran, perjanjian sewaan dan permohonan penyelenggaraan.
${opts.additionalMessage ? `\n${opts.additionalMessage}\n` : ""}
PIN ini hanya boleh digunakan sekali. Sila lengkapkan pendaftaran sebelum tarikh luput dan jangan kongsikan PIN ini kepada pihak lain.

Sekiranya anda mempunyai sebarang pertanyaan, sila hubungi pihak pengurusan D'Teratak Bak.${opts.ownerPhone ? `\nHubungi: ${opts.ownerName || ""} — ${opts.ownerPhone}` : ""}

Terima kasih.

D'Teratak Bak
Tempat Selesa, Urusan Lebih Mudah.`;
}
