import type { Lang } from "./i18n";

export type Clause = { number: string; title: string; body: string; optional?: boolean };

/**
 * D'Teratak Bak – Standard Residential Tenancy Agreement.
 * Adapted from the owner-provided Malaysian reference agreement
 * ("PERJANJIAN PENYEWAAN RUMAH UNTUK KEDIAMAN"): same structure — parties,
 * property schedule, rental schedule with deposits/initial payment, numbered
 * conditions covering rent, utilities, house rules, damage responsibilities
 * and the move-out process — reworded for grammar and clarity, with the
 * reference document's personal data removed.
 */
export const TEMPLATE_NAME = { bm: "D'Teratak Bak – Perjanjian Penyewaan Kediaman Standard", en: "D'Teratak Bak – Standard Residential Tenancy Agreement" };
export const TEMPLATE_VERSION = 2;

export function defaultTemplate(lang: Lang): Clause[] {
  if (lang === "en") {
    return [
      { number: "1", title: "Rental Payment", body: "The Tenant shall pay the Monthly Rental on the Due Day stated in the Second Schedule, and in any event no later than seven (7) days thereafter." },
      { number: "2", title: "Initial Payment", body: "Upon execution of this Agreement, the Tenant shall pay: (a) the first month's rental; (b) the rental deposit stated in the Second Schedule; and (c) the utility deposit stated in the Second Schedule." },
      { number: "3", title: "Tenancy Period", body: "The tenancy is granted for the period stated in the Second Schedule. If the Tenant breaches this Agreement, the deposit shall be forfeited. The Landlord shall have the right not to renew the tenancy upon its expiry." },
      { number: "4", title: "Utilities", body: "The Tenant shall be responsible for all utility bills (electricity, water, internet and others) throughout the tenancy period." },
      { number: "5", title: "Subletting", body: "The Tenant shall not sublet the Property to any third party without the prior written consent of the Landlord." },
      { number: "6", title: "Pets", body: "The Tenant shall not keep any pets in the Property without the prior written consent of the Landlord.", optional: true },
      { number: "7", title: "Cleanliness and Waste", body: "The Tenant shall dispose of rubbish and food waste outside the premises. The Tenant shall not accumulate or burn rubbish within the vicinity of the Property." },
      { number: "8", title: "Alterations", body: "The Tenant shall not drill, nail or make any alterations to the walls or structure of the Property without the prior written consent of the Landlord." },
      { number: "9", title: "Damage and Repairs", body: "The Tenant shall be responsible for the cost of repairing any damage caused by the Tenant. Before carrying out repairs for damage not caused by the Tenant, the Tenant shall first notify and discuss with the Landlord. The Landlord shall not be responsible for repair costs incurred without prior notice or discussion. Minor damage — such as blocked pipes or sinks, light bulbs and door locks — shall be borne by the Tenant." },
      { number: "10", title: "Termination for Cause", body: "This Agreement shall terminate and the Tenant shall vacate the Property if: (a) the Property is used for any illegal or unlawful activity; or (b) the Tenant engages in any act that disturbs the peace and comfort of the local residents." },
      { number: "11", title: "Move-Out Process", body: "Upon expiry or termination: (a) the Tenant shall give at least one (1) month's written notice; (b) the Tenant shall return the Property in its original condition, fair wear and tear excepted; and (c) the rental deposit shall be refunded after the cost of repairs and cleaning, if any, has been carried out. If the cost of damage exceeds the deposit, the Tenant shall pay the additional repair cost to the Landlord." },
      { number: "12", title: "Renewal", body: "Renewal of the tenancy shall be discussed and agreed in writing by both parties before the expiry of the tenancy." },
    ];
  }
  return [
    { number: "1", title: "Bayaran Sewa", body: "Penyewa hendaklah membayar Sewa Bulanan pada Hari Akhir Bayaran seperti dalam Jadual Kedua, dan tidak lewat daripada tujuh (7) hari selepas tarikh tersebut." },
    { number: "2", title: "Bayaran Masuk", body: "Semasa perjanjian ini dimeterai, Penyewa hendaklah membayar: (a) sewa bulan pertama; (b) deposit sewa seperti dalam Jadual Kedua; dan (c) deposit utiliti seperti dalam Jadual Kedua." },
    { number: "3", title: "Tempoh Sewaan", body: "Sewaan diberikan untuk tempoh seperti dalam Jadual Kedua. Jika Perjanjian ini dilanggar, deposit tidak akan dikembalikan. Pemilik berhak untuk tidak memperbaharui tempoh sewaan selepas tamat." },
    { number: "4", title: "Utiliti", body: "Penyewa bertanggungjawab ke atas semua bil utiliti (elektrik, air, internet dan lain-lain) sepanjang tempoh sewaan." },
    { number: "5", title: "Subsewaan", body: "Penyewa tidak dibenarkan menyewakan semula Hartanah kepada pihak ketiga tanpa kebenaran bertulis Pemilik." },
    { number: "6", title: "Haiwan Peliharaan", body: "Penyewa tidak dibenarkan memelihara haiwan peliharaan di dalam Hartanah tanpa kebenaran bertulis Pemilik.", optional: true },
    { number: "7", title: "Kebersihan dan Sisa", body: "Penyewa hendaklah membuang sampah dan sisa makanan di luar premis. Penyewa tidak dibenarkan mengumpul atau membakar sampah di kawasan sekitar Hartanah." },
    { number: "8", title: "Ubahsuaian", body: "Penyewa tidak dibenarkan menebuk atau mengubah dinding dan struktur Hartanah tanpa kebenaran bertulis Pemilik." },
    { number: "9", title: "Kerosakan dan Pembaikan", body: "Penyewa bertanggungjawab membaiki kerosakan yang disebabkan oleh Penyewa. Sebelum pembaikan kerosakan yang bukan disebabkan oleh Penyewa dijalankan, Penyewa hendaklah terlebih dahulu memaklumkan dan berbincang dengan Pemilik. Pemilik tidak bertanggungjawab ke atas kos pembaikan yang dibuat tanpa notis atau perbincangan terlebih dahulu. Kerosakan kecil — seperti paip atau singki tersumbat, mentol lampu dan kunci pintu — ditanggung oleh Penyewa." },
    { number: "10", title: "Penamatan Atas Sebab", body: "Perjanjian ini akan terbatal dan Penyewa diarahkan mengosongkan Hartanah sekiranya: (a) Hartanah digunakan untuk kegiatan haram atau menyalahi undang-undang; atau (b) Penyewa melakukan perbuatan yang mengganggu ketenteraman penduduk setempat." },
    { number: "11", title: "Proses Keluar Rumah (Tamat Sewaan)", body: "Apabila tamat atau ditamatkan: (a) Penyewa hendaklah memberi notis bertulis sekurang-kurangnya satu (1) bulan awal; (b) Penyewa hendaklah memulangkan Hartanah dalam keadaan asal, haus dan lusuh biasa dikecualikan; dan (c) deposit sewa akan dikembalikan selepas kos pembaikan dan pembersihan, jika ada, dijalankan. Sekiranya nilai kerosakan melebihi jumlah deposit, Penyewa hendaklah membayar tambahan kos pembaikan tersebut kepada Pemilik." },
    { number: "12", title: "Pembaharuan", body: "Pembaharuan sewaan hendaklah dibincangkan dan dipersetujui secara bertulis oleh kedua-dua pihak sebelum tarikh tamat sewaan." },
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
