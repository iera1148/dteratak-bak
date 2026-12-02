import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";

export async function POST() {
  const user = await getSessionUser();
  if (!user) return jsonError("UNAUTHORIZED", 401);
  await prisma.notification.updateMany({
    where: { recipientProfileId: user.id, isRead: false },
    data: { isRead: true },
  });
  return NextResponse.json({ ok: true });
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return jsonError("UNAUTHORIZED", 401);
  const notifications = await prisma.notification.findMany({
    where: { recipientProfileId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const unread = notifications.filter((n) => !n.isRead).length;
  return NextResponse.json({ notifications, unread });
}
