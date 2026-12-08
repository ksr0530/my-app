import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";

export async function GET(request: Request) {
  const userId = new URL(request.url).searchParams.get("userId");
  if (!userId) return NextResponse.json({ restricted: false });
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { reviewRestrictedUntil: true, reviewRestrictionDays: true } });
  if (!user?.reviewRestrictedUntil || user.reviewRestrictedUntil <= new Date()) return NextResponse.json({ restricted: false });
  return NextResponse.json({ restricted: true, days: user.reviewRestrictionDays ?? 7, until: user.reviewRestrictedUntil });
}
