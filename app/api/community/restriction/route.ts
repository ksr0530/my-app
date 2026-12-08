import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";

export async function GET(request: Request) {
  const userId = new URL(request.url).searchParams.get("userId");
  if (!userId) return NextResponse.json({ restricted: false });
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { communityRestrictedUntil: true, communityRestrictionDays: true } });
  if (!user?.communityRestrictedUntil || user.communityRestrictedUntil <= new Date()) return NextResponse.json({ restricted: false });
  return NextResponse.json({ restricted: true, days: user.communityRestrictionDays ?? 1, until: user.communityRestrictedUntil });
}
