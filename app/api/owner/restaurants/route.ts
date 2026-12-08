import { NextResponse } from "next/server";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { prisma } from "../../../../lib/prisma";

async function deleteUploadedFiles(urls: string[]) {
  for (const url of urls) {
    if (!url.startsWith("/uploads/")) continue;
    const filePath = path.join(process.cwd(), "public", url.replace(/^\//, ""));
    await unlink(filePath).catch(() => {});
  }
}

export async function GET(request: Request) {
  const ownerId = new URL(request.url).searchParams.get("ownerId");
  try {
    const restaurants = ownerId
      ? await prisma.restaurant.findMany({
          where: { ownerId },
          include: {
            photos: { orderBy: { sortOrder: "asc" } },
            reviews: {
              where: { deletedAt: null },
              include: { user: true, photos: true },
              orderBy: { createdAt: "desc" },
            },
          },
          orderBy: { name: "asc" },
        })
      : [];
    return NextResponse.json({
      restaurants: restaurants.map((restaurant: any) => ({
        ...restaurant,
        photos: restaurant.photos.length
          ? restaurant.photos.map((photo: any) => ({
              photoId: photo.photoId.toString(),
              photoUrl: photo.photoUrl,
            }))
          : restaurant.imageUrl
            ? [{ photoId: "legacy", photoUrl: restaurant.imageUrl }]
            : [],
        reviews: restaurant.reviews.map((review: any) => ({
          ...review,
          photos: review.photos.map((photo: any) => photo.photoUrl),
        })),
      })),
    });
  } catch {
    return NextResponse.json({ restaurants: [], message: "식당 정보를 불러오지 못했습니다." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const body = await request.json();
  if (!body.restaurantId || !body.ownerId) return NextResponse.json({ message: "식당 정보를 확인해주세요." }, { status: 400 });
  try {
    const restaurant = await prisma.restaurant.findUnique({ where: { restaurantId: body.restaurantId } });
    if (!restaurant) return NextResponse.json({ message: "식당을 찾을 수 없습니다." }, { status: 404 });
    if (restaurant.ownerId && restaurant.ownerId !== body.ownerId) return NextResponse.json({ message: "담당 식당만 수정할 수 있어요." }, { status: 403 });
    const requestedPhotos = Array.isArray(body.photoUrls) ? body.photoUrls.filter((url: unknown): url is string => typeof url === "string" && url.startsWith("/uploads/")).slice(0, 5) : (body.imageUrl ? [String(body.imageUrl).trim()] : []);
    const uniquePhotos: string[] = Array.from(new Set(requestedPhotos as string[]));
    if (uniquePhotos.length > 5) return NextResponse.json({ message: "식당 사진은 최대 5장까지 등록할 수 있어요." }, { status: 400 });

    const removedPhotos = await prisma.restaurantPhoto.findMany({
      where: { restaurantId: body.restaurantId, ...(uniquePhotos.length ? { photoUrl: { notIn: uniquePhotos } } : {}) },
      select: { photoUrl: true },
    });

    const updated = await prisma.$transaction(async (transaction: any) => {
      await transaction.restaurantPhoto.deleteMany({ where: { restaurantId: body.restaurantId, ...(uniquePhotos.length ? { photoUrl: { notIn: uniquePhotos } } : {}) } });
      const current = await transaction.restaurantPhoto.findMany({ where: { restaurantId: body.restaurantId }, select: { photoUrl: true } });
      const currentUrls = new Set(current.map((photo: any) => photo.photoUrl));
      const newPhotos = uniquePhotos.filter((url) => !currentUrls.has(url));
      if (newPhotos.length) await transaction.restaurantPhoto.createMany({ data: newPhotos.map((photoUrl, index) => ({ restaurantId: body.restaurantId, photoUrl, sortOrder: uniquePhotos.indexOf(photoUrl) + index })) });
      return transaction.restaurant.update({ where: { restaurantId: body.restaurantId }, data: { name: String(body.name ?? "").trim(), description: String(body.description ?? "").trim(), imageUrl: uniquePhotos[0] ?? null, roadAddress: body.roadAddress ? String(body.roadAddress).trim() : null, addressName: body.addressName ? String(body.addressName).trim() : null, ownerId: restaurant.ownerId ?? body.ownerId }, include: { photos: { orderBy: { sortOrder: "asc" } } } });
    });

    await deleteUploadedFiles(removedPhotos.map((p: { photoUrl: string }) => p.photoUrl));
    return NextResponse.json({ restaurant: { ...updated, photos: updated.photos.map((photo: any) => ({ photoId: photo.photoId.toString(), photoUrl: photo.photoUrl })) } });
  } catch { return NextResponse.json({ message: "식당 정보 저장에 실패했습니다." }, { status: 500 }); }
}