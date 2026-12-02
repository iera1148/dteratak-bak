import { t, type Lang } from "@/lib/i18n";

const STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  APPROVED: "bg-blue-100 text-blue-800",
  UNDER_REVIEW: "bg-purple-100 text-purple-800",
  CONFIRMED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-red-100 text-red-700",
  CANCELLED: "bg-gray-200 text-gray-700",
  EXPIRED: "bg-gray-200 text-gray-700",
  CHECKED_IN: "bg-teal-100 text-teal-800",
  CHECKED_OUT: "bg-teal-100 text-teal-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  SUBMITTED: "bg-blue-100 text-blue-800",
  VERIFIED: "bg-emerald-100 text-emerald-800",
  UNPAID: "bg-gray-200 text-gray-700",
  DEPOSIT_PAID: "bg-teal-100 text-teal-800",
  PARTIALLY_PAID: "bg-amber-100 text-amber-800",
  FULLY_PAID: "bg-emerald-100 text-emerald-800",
  REFUND_PENDING: "bg-orange-100 text-orange-800",
  REFUNDED: "bg-gray-200 text-gray-700",
  PAID: "bg-emerald-100 text-emerald-800",
  PARTIALLY_PAID_RENT: "bg-amber-100 text-amber-800",
  OVERDUE: "bg-red-100 text-red-700",
  IN_PROGRESS: "bg-blue-100 text-blue-800",
  RESOLVED: "bg-emerald-100 text-emerald-800",
  ACTIVE: "bg-emerald-100 text-emerald-800",
  UPCOMING: "bg-blue-100 text-blue-800",
  ENDED: "bg-gray-200 text-gray-700",
  DRAFT: "bg-gray-200 text-gray-700",
  PUBLISHED: "bg-emerald-100 text-emerald-800",
  UNAVAILABLE: "bg-amber-100 text-amber-800",
  OCCUPIED: "bg-teal-100 text-teal-800",
  ARCHIVED: "bg-gray-200 text-gray-700",
};

export default function StatusBadge({ status, lang }: { status: string; lang: Lang }) {
  const key = `st_${status}` as const;
  // Try booking status keys, then submission/payment keys
  let label = status;
  const stKey = `st_${status}` as const;
  const payKey = `pay_${status}` as const;
  const subKey = `sub_${status}` as const;
  const mrKey = `mr_${status}` as const;
  const invKey = `inv_${status}` as const;
  const d = require("@/lib/i18n").dict as Record<string, { bm: string; en: string }>;
  if (d[stKey]) label = d[stKey][lang];
  else if (d[payKey]) label = d[payKey][lang];
  else if (d[subKey]) label = d[subKey][lang];
  else if (d[mrKey]) label = d[mrKey][lang];
  else if (d[invKey]) label = d[invKey][lang];

  const color = STATUS_COLORS[status] || "bg-gray-200 text-gray-700";
  return <span className={`badge ${color}`}>{label}</span>;
}
