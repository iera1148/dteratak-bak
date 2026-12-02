import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/api";
import { t, fmtDate } from "@/lib/i18n";
import AvailabilityBlockForm from "@/components/AvailabilityBlockForm";
import { Lock, Unlock, CalendarDays } from "lucide-react";

export const dynamic = "force-dynamic";

const STATUS_STYLES: Record<string, string> = {
  CONFIRMED: "bg-emerald-500",
  RESERVED: "bg-amber-400",
  PENDING: "bg-blue-300",
  BLOCKED: "bg-red-400",
};

export default async function OwnerCalendarPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const lang = await getLang();
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const properties = await prisma.property.findMany({
    where: { ownerId: user.id, status: { not: "ARCHIVED" } },
    include: {
      availability: {
        where: { endDate: { gte: new Date() } },
        orderBy: { startDate: "asc" },
      },
    },
  });

  // build next 60 days grid
  const days: Date[] = [];
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  for (let i = 0; i < 60; i++) {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + i);
    days.push(d);
  }

  function statusForDay(avail: { startDate: Date; endDate: Date; status: string }[], day: Date): string | null {
    for (const a of avail) {
      if (a.startDate <= day && day < a.endDate) return a.status;
    }
    return null;
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#123D32]">{t("od_calendar", lang)}</h2>

      <div className="flex flex-wrap gap-4 text-sm">
        {[["CONFIRMED", L("Disahkan", "Confirmed")], ["RESERVED", L("Ditempah sementara", "Reserved")], ["PENDING", L("Permohonan", "Pending")], ["BLOCKED", L("Diblok", "Blocked")]].map(([s, label]) => (
          <span key={s} className="flex items-center gap-2"><span className={`h-4 w-4 rounded ${STATUS_STYLES[s]}`} /> {label}</span>
        ))}
      </div>

      {properties.map((p) => (
        <div key={p.id} className="card p-5">
          <h3 className="font-bold text-[#123D32]">{p.propertyName}</h3>
          <div className="mt-3 grid grid-cols-15 gap-1" style={{ gridTemplateColumns: "repeat(15, minmax(0, 1fr))" }}>
            {days.map((d) => {
              const st = statusForDay(p.availability, d);
              return (
                <div key={d.toISOString()} title={fmtDate(d, lang) + (st ? ` (${st})` : "")}
                  className={`flex h-9 items-center justify-center rounded text-[10px] ${st ? `${STATUS_STYLES[st]} text-white font-bold` : "bg-gray-100 text-gray-400"}`}>
                  {d.getUTCDate()}
                </div>
              );
            })}
          </div>
          <div className="mt-4 space-y-2">
            {p.availability.filter((a) => a.status === "BLOCKED").map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm">
                <span className="flex items-center gap-2 text-red-700"><Lock size={14} /> {fmtDate(a.startDate, lang)} → {fmtDate(new Date(a.endDate.getTime() - 86400000), lang)}</span>
                <UnblockButton id={a.id} lang={lang} />
              </div>
            ))}
          </div>
          <div className="mt-4">
            <AvailabilityBlockForm propertyId={p.id} lang={lang} />
          </div>
        </div>
      ))}
      {properties.length === 0 && (
        <div className="card p-10 text-center text-gray-500"><CalendarDays className="mx-auto mb-3" size={36} /> {L("Tiada properti.", "No properties.")}</div>
      )}
    </div>
  );
}

function UnblockButton({ id, lang }: { id: string; lang: "bm" | "en" }) {
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  async function unblock(formData: FormData) {
    "use server";
    const { getSessionUser } = await import("@/lib/auth");
    const { prisma } = await import("@/lib/db");
    const user = await getSessionUser();
    if (!user || user.role !== "OWNER") return;
    const rec = await prisma.availability.findFirst({ where: { id: String(formData.get("id")), property: { ownerId: user.id } } });
    if (rec) await prisma.availability.delete({ where: { id: rec.id } });
  }
  return (
    <form action={unblock}>
      <input type="hidden" name="id" value={id} />
      <button className="btn-outline !py-1 !px-2 text-xs"><Unlock size={13} /> {L("Nyahblok", "Unblock")}</button>
    </form>
  );
}
