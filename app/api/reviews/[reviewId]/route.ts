import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";

async function refreshRating(restaurantId: string) {
  const aggregate = await prisma.review.aggregate({ where: { restaurantId, deletedAt: null }, _avg: { rating: true } });
  await prisma.restaurant.update({ where: { restaurantId }, data: { avgRating: aggregate._avg.rating ?? 0 } });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ reviewId: string }> }) {
  const { reviewId } = await params;
  const body = await request.json().catch(() => null) as { userId?: string; content?: string; rating?: number; removePhotoIds?: string[]; photoUrls?: string[] } | null;
  if (!body?.userId || !body.content?.trim() || !body.rating || body.rating < 1 || body.rating > 5) return NextResponse.json({ message: "내용과 별점을 확인해주세요." }, { status: 400 });
  const review = await prisma.review.findUnique({ where: { reviewId } });
  if (!review || review.deletedAt || review.userId !== body.userId) return NextResponse.json({ message: "본인이 작성한 리뷰만 수정할 수 있어요." }, { status: 403 });
  const removePhotoIds = (body.removePhotoIds ?? []).flatMap((id) => { try { return [BigInt(id)]; } catch { return []; } });
  const photoUrls = (body.photoUrls ?? []).filter((url): url is string => typeof url === "string" && url.startsWith("/uploads/")).slice(0, 5);
  const existingPhotoCount = await prisma.reviewPhoto.count({ where: { reviewId, NOT: { photoId: { in: removePhotoIds } } } });
  if (existingPhotoCount + photoUrls.length > 5) return NextResponse.json({ message: "리뷰 사진은 최대 5장까지 등록할 수 있어요." }, { status: 400 });
  const updated = await prisma.$transaction(async (transaction) => {
    if (removePhotoIds.length) await transaction.reviewPhoto.deleteMany({ where: { reviewId, photoId: { in: removePhotoIds } } });
    if (photoUrls.length) await transaction.reviewPhoto.createMany({ data: photoUrls.map((photoUrl) => ({ reviewId, photoUrl })) });
    return transaction.review.update({ where: { reviewId }, data: { content: body.content!.trim(), rating: Number(body.rating) }, include: { photos: true } });
  });
  await refreshRating(review.restaurantId);
  return NextResponse.json({ ...updated, photos: updated.photos.map((photo) => ({ photoId: photo.photoId.toString(), photoUrl: photo.photoUrl })) });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ reviewId: string }> }) {
  const { reviewId } = await params;
  const body = await request.json().catch(() => ({})) as { userId?: string };
  const review = await prisma.review.findUnique({ where: { reviewId } });
  if (!review || review.deletedAt || review.userId !== body.userId) return NextResponse.json({ message: "본인이 작성한 리뷰만 삭제할 수 있어요." }, { status: 403 });
  await prisma.review.update({ where: { reviewId }, data: { deletedAt: new Date() } });
  await refreshRating(review.restaurantId);
  return NextResponse.json({ ok: true });
}
