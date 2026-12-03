import type { Lang } from "./i18n";

export type Clause = { number: string; title: string; body: string; optional?: boolean };

export function defaultTemplate(lang: Lang): Clause[] {
  if (lang === "en") {
    return [
      { number: "1", title: "Agreement Date", body: "This Tenancy Agreement is made on the date of the last signature below." },
      { number: "2", title: "Landlord", body: "The Landlord is the registered owner of the Property stated below and shall be entitled to receive the Monthly Rental." },
      { number: "3", title: "Tenant", body: "The Tenant shall take the Property on the terms set out in this Agreement and shall pay the rental on time." },
      { number: "4", title: "Property", body: "The Property let under this Agreement is described in the schedule below, including its fixtures and furnishings as listed." },
      { number: "5", title: "Tenancy Duration", body: "The tenancy shall commence on the Start Date and, unless terminated earlier in accordance with this Agreement, shall end on the End Date." },
      { number: "6", title: "Monthly Rental", body: "The Tenant shall pay the Monthly Rental in advance on or before the Due Day of each calendar month." },
      { number: "7", title: "Rental Payment Due Date", body: "Payment shall be made by the payment method agreed between the parties on or before the Due Day stated in the schedule." },
      { number: "8", title: "Security Deposit", body: "The Tenant shall pay a Security Deposit as stated in the schedule, to be held against breach of this Agreement or damage to the Property." },
      { number: "9", title: "Utility Deposit", body: "The Tenant shall pay a Utility Deposit as stated in the schedule, to be held against unpaid utility bills." },
      { number: "10", title: "Other Deposits and Advance Rental", body: "Any advance rental or other agreed deposits shall be as stated in the schedule.", optional: true },
      { number: "11", title: "Payment Methods", body: "Payments may be made via DuitNow QR, bank transfer or cash where agreed. Proof of payment shall be provided by the Tenant." },
      { number: "12", title: "Landlord Responsibilities", body: "The Landlord shall pay the quit rent and assessment, keep the structure of the Property insured where required, and carry out structural repairs not caused by the Tenant's negligence." },
      { number: "13", title: "Tenant Responsibilities", body: "The Tenant shall keep the Property clean, use it in a tenant-like manner, and promptly report any damage or disrepair." },
      { number: "14", title: "Utility Payments", body: "The Tenant shall pay for water, electricity, internet and other utilities consumed during the tenancy." },
      { number: "15", title: "Maintenance and Repairs", body: "Minor maintenance and repairs arising from the Tenant's use shall be borne by the Tenant. Structural or major repairs shall be borne by the Landlord." },
      { number: "16", title: "Property Usage Restrictions", body: "The Property shall be used for residential purposes only and shall not be used for any illegal or nuisance activity." },
      { number: "17", title: "Subletting", body: "The Tenant shall not sublet or assign the Property, in whole or in part, without the prior written consent of the Landlord.", optional: true },
      { number: "18", title: "House Rules", body: "The Tenant shall observe the house rules stated in the schedule, if any." },
      { number: "19", title: "Inspection", body: "The Landlord may inspect the Property upon reasonable prior notice to the Tenant and at a mutually agreed time." },
      { number: "20", title: "Late Payment", body: "If the Tenant fails to pay the rental within the agreed grace period, the Landlord may take actions as agreed between the parties, subject to applicable law.", optional: true },
      { number: "21", title: "Renewal", body: "Renewal of the tenancy shall be agreed in writing by both parties before the expiry of the tenancy.", optional: true },
      { number: "22", title: "Termination Notice", body: "Either party may terminate this Agreement after the minimum term by giving the Notice Period stated in the schedule in writing." },
      { number: "23", title: "Early Termination", body: "Early termination by the Tenant without cause may result in forfeiture of part or all of the Security Deposit as agreed between the parties." },
      { number: "24", title: "Deposit Refund", body: "The deposits shall be refunded within a reasonable time after the end of the tenancy, less any lawful deductions for unpaid rental, utility arrears or damage beyond fair wear and tear." },
      { number: "25", title: "Handover", body: "At the end of the tenancy, the Tenant shall vacate and hand over the Property in its original condition, fair wear and tear excepted." },
      { number: "26", title: "Additional Terms", body: "Any additional agreed terms are stated in the schedule.", optional: true },
    ];
  }
  return [
    { number: "1", title: "Tarikh Perjanjian", body: "Surat Perjanjian Penyewaan Rumah ini dibuat pada tarikh tandatangan terakhir di bawah." },
    { number: "2", title: "Pemilik (Tuah)", body: "Pemilik ialah pemilik berdaftar Hartanah yang dinyatakan di bawah dan berhak menerima Sewa Bulanan." },
    { number: "3", title: "Penyewa", body: "Penyewa akan menyewa Hartanah mengikut terma dalam Perjanjian ini dan membayar sewa dalam tempoh yang ditetapkan." },
    { number: "4", title: "Hartanah", body: "Hartanah yang disewa adalah seperti dinyatakan dalam jadual di bawah, termasuk kelengkapan dan perabot yang tersenarai." },
    { number: "5", title: "Tempoh Sewaan", body: "Sewaan bermula pada Tarikh Mula dan, melainkan ditamatkan lebih awal mengikut Perjanjian ini, akan berakhir pada Tarikh Tamat." },
    { number: "6", title: "Sewa Bulanan", body: "Penyewa hendaklah membayar Sewa Bulanan secara awal pada atau sebelum Hari Akhir Bayaran setiap bulan." },
    { number: "7", title: "Tarikh Akhir Bayaran Sewa", body: "Bayaran hendaklah dibuat melalui kaedah pembayaran yang dipersetujui pada atau sebelum Hari Akhir Bayaran seperti dalam jadual." },
    { number: "8", title: "Deposit Sekuriti", body: "Penyewa hendaklah membayar Deposit Sekuriti seperti dalam jadual, untuk menjamin kepatuhan terma dan kerosakan Hartanah." },
    { number: "9", title: "Deposit Utiliti", body: "Penyewa hendaklah membayar Deposit Utiliti seperti dalam jadual, untuk menjamin bil utiliti yang belum dibayar." },
    { number: "10", title: "Deposit Lain dan Sewa Pendahuluan", body: "Sewa pendahuluan atau deposit lain yang dipersetujui adalah seperti dalam jadual.", optional: true },
    { number: "11", title: "Kaedah Pembayaran", body: "Bayaran boleh dibuat melalui DuitNow QR, pindahan bank atau tunai jika dipersetujui. Penyewa hendaklah menyediakan bukti pembayaran." },
    { number: "12", title: "Tanggungjawab Pemilik", body: "Pemilik hendaklah membayar cukai pintu dan taksiran, mengekalkan insurans struktur Hartanah di mana diperlukan, dan menjalankan pembaikan struktur yang bukan disebabkan kelalaian Penyewa." },
    { number: "13", title: "Tanggungjawab Penyewa", body: "Penyewa hendaklah menjaga kebersihan Hartanah, menggunakannya dengan baik dan segera melaporkan sebarang kerosakan." },
    { number: "14", title: "Bayaran Utiliti", body: "Penyewa hendaklah membayar air, elektrik, internet dan utiliti lain yang digunakan semasa sewaan." },
    { number: "15", title: "Penyelenggaraan dan Pembaikan", body: "Penyelenggaraan kecil akibat penggunaan Penyewa ditanggung oleh Penyewa. Pembaikan struktur atau utama ditanggung oleh Pemilik." },
    { number: "16", title: "Sekatan Penggunaan", body: "Hartanah hendaklah digunakan untuk kediaman sahaja dan bukan untuk sebarang aktiviti haram atau gangguan." },
    { number: "17", title: "Subsewaan", body: "Penyewa tidak boleh menyewakan semula atau memindahkan Hartanah tanpa kebenaran bertulis Pemilik.", optional: true },
    { number: "18", title: "Peraturan Rumah", body: "Penyewa hendaklah mematuhi peraturan rumah yang dinyatakan dalam jadual, jika ada." },
    { number: "19", title: "Pemeriksaan", body: "Pemilik boleh memeriksa Hartanah dengan pemberitahuan awal yang munasabah dan pada masa yang dipersetujui." },
    { number: "20", title: "Bayaran Lewat", body: "Jika Penyewa gagal membayar sewa dalam tempoh tangguh yang dipersetujui, Pemilik boleh mengambil tindakan seperti dipersetujui, tertakluk kepada undang-undang yang berkuat kuasa.", optional: true },
    { number: "21", title: "Pembaharuan", body: "Pembaharuan sewaan hendaklah dipersetujui secara bertulis oleh kedua-dua pihak sebelum tamat tempoh sewaan.", optional: true },
    { number: "22", title: "Notis Penamatan", body: "Mana-mana pihak boleh menamatkan Perjanjian ini selepas tempoh minimum dengan memberikan Notis seperti dalam jadual secara bertulis." },
    { number: "23", title: "Penamatan Awal", body: "Penamatan awal oleh Penyewa tanpa sebab boleh mengakibatkan pelupusan sebahagian atau semua Deposit Sekuriti seperti dipersetujui." },
    { number: "24", title: "Bayaran Balik Deposit", body: "Deposit hendaklah dipulangkan dalam tempoh yang munasabah selepas tamat sewaan, ditolak sebarang potongan sah untuk sewa tertunggak, bil utiliti atau kerosakan melebihi haus dan lusuh biasa." },
    { number: "25", title: "Penyerahan Hartanah", body: "Pada tamat sewaan, Penyewa hendaklah menyerahkan Hartanah dalam keadaan asal, haus dan lusuh biasa dikecualikan." },
    { number: "26", title: "Terma Tambahan", body: "Sebarang terma tambahan yang dipersetujui adalah seperti dalam jadual.", optional: true },
  ];
}

export function formatDuration(startISO: string, endISO: string, lang: Lang): string {
  const start = new Date(startISO);
  const end = new Date(endISO);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return "—";
  let months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
  const startDay = start.getDate();
  if (end.getDate() < startDay) months -= 1;
  const years = Math.floor(months / 12);
  const rem = months % 12;
  const parts: string[] = [];
  if (years > 0) parts.push(lang === "en" ? `${years} year(s)` : `${years} tahun`);
  if (rem > 0) parts.push(lang === "en" ? `${rem} month(s)` : `${rem} bulan`);
  return parts.join(" ") || (lang === "en" ? "less than a month" : "kurang sebulan");
}
