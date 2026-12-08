import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";

export async function PATCH(request: Request, { params }: { params: Promise<{ notificationId: string }> }) {
  const { notificationId } = await params;
  const body = await request.json().catch(() => null) as { userId?: string } | null;
  const notification = await prisma.userNotification.findUnique({ where: { notificationId } });
  if (!notification || (body?.userId && notification.userId !== body.userId)) {
    return NextResponse.json({ message: "알림을 찾을 수 없습니다." }, { status: 404 });
  }
  const updated = await prisma.userNotification.update({ where: { notificationId }, data: { isRead: true } });
  return NextResponse.json(updated);
}
