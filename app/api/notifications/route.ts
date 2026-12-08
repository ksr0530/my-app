import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";

export async function GET(request: Request) {
  const userId = new URL(request.url).searchParams.get("userId");
  if (!userId) return NextResponse.json({ notifications: [] });
  const notifications = await prisma.userNotification.findMany({
    where: { userId, isRead: false },
    orderBy: { createdAt: "asc" },
    take: 10,
  });
  return NextResponse.json({ notifications });
}
