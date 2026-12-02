import { getTenantContext } from "@/lib/tenant-context";
import { getLang } from "@/lib/api";
import NotificationList from "@/components/NotificationList";
import ProfileSettings from "@/components/ProfileSettings";

export const dynamic = "force-dynamic";

export default async function TenantNotificationsPage() {
  const lang = await getLang();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h2 className="text-xl font-bold text-[#123D32]">Notifications</h2>
      <NotificationList lang={lang} />
    </div>
  );
}
