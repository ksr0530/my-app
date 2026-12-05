import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { BUCHEON_STATION, BUCHEON_UNIVERSITY, isInTargetRestaurantArea } from "../../../lib/appData";

function kakaoKey() {
  return process.env.KAKAO_REST_API_KEY ?? process.env.KAKAO_API_KEY ?? "";
}

const relatedKeywordPool = ["김치찌개", "된장찌개", "순두부찌개", "제육볶음", "부대찌개", "돈까스", "김밥", "떡볶이", "라면", "치킨", "피자", "햄버거", "쌀국수", "마라탕", "초밥", "국수", "냉면", "삼겹살"];
function searchTerms(query: string) {
  const terms = [query];
  if (query.includes("햄버거")) terms.push(query.replaceAll("햄버거", "버거"));
  if (query.includes("버거")) terms.push(query.replaceAll("버거", "햄버거"));
  return [...new Set(terms)];
}
function foodCategory(categoryName: string) {
  if (categoryName.includes("한식")) return "한식";
  if (categoryName.includes("분식")) return "분식";
  if (categoryName.includes("일식") || categoryName.includes("일본")) return "일식";
  if (categoryName.includes("중식") || categoryName.includes("중국")) return "중식";
  if (categoryName.includes("치킨") || categoryName.includes("닭") || categoryName.includes("피자") || categoryName.includes("패스트푸드") || categoryName.includes("햄버거") || categoryName.includes("버거")) return "패스트푸드";
  return "기타";
}
function restaurantIntro(categoryName: string) {
  return `음식점 > ${foodCategory(categoryName)}`;
}

async function searchKakao(query: string) {
  const key = kakaoKey();
  if (!key) return [];
  const documents = new Map<string, any>();
  for (const term of searchTerms(query)) {
    for (const center of [BUCHEON_UNIVERSITY, BUCHEON_STATION]) {
      const url = new URL("https://dapi.kakao.com/v2/local/search/keyword.json");
      url.searchParams.set("query", term);
      url.searchParams.set("x", String(center.longitude));
      url.searchParams.set("y", String(center.latitude));
      url.searchParams.set("radius", "1000");
      url.searchParams.set("size", "15");
      url.searchParams.set("sort", "distance");
      const response = await fetch(url, { headers: { Authorization: `KakaoAK ${key}` }, cache: "no-store" });
      if (!response.ok) continue;
      const data = await response.json();
      for (const item of data.documents ?? []) {
        if (item.category_group_code === "FD6" || item.category_group_name === "음식점") documents.set(item.id, item);
      }
    }
  }
  const results = [];
  for (const item of documents.values()) {
    const categoryName = item.category_name ?? "음식점";
    const restaurant = await prisma.restaurant.upsert({
      where: { kakaoPlaceId: item.id },
      update: { name: item.place_name, description: restaurantIntro(categoryName), category: foodCategory(categoryName), categoryName, addressName: item.address_name || null, roadAddress: item.road_address_name || null, phone: item.phone || null, placeUrl: item.place_url || null, latitude: Number(item.y), longitude: Number(item.x) },
      create: { restaurantId: `kakao-${item.id}`, kakaoPlaceId: item.id, name: item.place_name, description: restaurantIntro(categoryName), category: foodCategory(categoryName), categoryName, addressName: item.address_name || null, roadAddress: item.road_address_name || null, phone: item.phone || null, placeUrl: item.place_url || null, latitude: Number(item.y), longitude: Number(item.x) },
    });
    await prisma.restaurantMenu.upsert({ where: { menuId: `search-menu-${item.id}-${query}`.slice(0, 50) }, update: { name: query.slice(0, 100), keywords: query, restaurantId: restaurant.restaurantId }, create: { menuId: `search-menu-${item.id}-${query}`.slice(0, 50), name: query.slice(0, 100), keywords: query, restaurantId: restaurant.restaurantId } });
    results.push(restaurant);
  }
  return results.filter((row) => isInTargetRestaurantArea(row.latitude, row.longitude));
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") ?? "").trim();
  const userId = params.get("userId");
  if (query.length < 1) {
    if (!userId) return NextResponse.json({ suggestions: [], histories: [] });
    const histories = await prisma.searchHistory.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 20, select: { historyId: true, query: true, createdAt: true } });
    return NextResponse.json({ suggestions: [], histories });
  }
  try {
    const terms = searchTerms(query);
    const rows = await prisma.restaurant.findMany({
      where: { OR: terms.flatMap((term) => [{ name: { contains: term } }, { categoryName: { contains: term } }, { addressName: { contains: term } }, { roadAddress: { contains: term } }, { menus: { some: { OR: [{ name: { contains: term } }, { keywords: { contains: term } }] } } }]) },
      include: { menus: true, _count: { select: { reviews: { where: { deletedAt: null } } } } }, orderBy: [{ avgRating: "desc" }, { name: "asc" }], take: 100,
    });
    let nearbyRows = rows.filter((row) => isInTargetRestaurantArea(row.latitude, row.longitude)).slice(0, 3);
    if (!nearbyRows.length) nearbyRows = (await searchKakao(query)).map((row) => ({ ...row, menus: [], _count: { reviews: 0 } }));
    nearbyRows = nearbyRows.slice(0, 3);
    const menuKeywords = rows.flatMap((row) => row.menus.map((menu) => menu.name)).filter(Boolean);
    const relatedKeywords = [...new Set([...menuKeywords, ...relatedKeywordPool])]
      .filter((keyword) => keyword !== query && (keyword.includes(query) || query.includes(keyword)))
      .slice(0, 3);
    return NextResponse.json({ relatedKeywords, suggestions: nearbyRows.map((row) => ({ restaurantId: row.restaurantId, name: row.name, category: foodCategory([row.categoryName, row.name, row.category].filter(Boolean).join(" ")), description: `음식점 > ${foodCategory([row.categoryName, row.name, row.category].filter(Boolean).join(" "))}`, address: row.roadAddress ?? row.addressName ?? "주소 정보 없음", roadAddress: row.roadAddress ?? null, addressName: row.addressName ?? null, latitude: row.latitude, longitude: row.longitude, avgRating: row.avgRating ?? 0, reviewCount: row._count?.reviews ?? 0, suitableFor: row.suitableFor ? row.suitableFor.split(",").map(Number).filter(Boolean) : [1, 2, 4], menuNames: row.menus.slice(0, 3).map((menu) => menu.name) })) });
  } catch { return NextResponse.json({ suggestions: [] }); }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { userId?: string; query?: string } | null;
  const query = body?.query?.trim();
  if (!body?.userId || !query) return NextResponse.json({ message: "검색어와 로그인 정보를 확인해주세요." }, { status: 400 });
  try { await prisma.searchHistory.create({ data: { userId: body.userId, query: query.slice(0, 100) } }); return NextResponse.json({ ok: true }, { status: 201 }); }
  catch { return NextResponse.json({ message: "검색 기록을 저장하지 못했습니다." }, { status: 500 }); }
}

export async function DELETE(request: Request) {
  const body = await request.json().catch(() => null) as { userId?: string; historyId?: string } | null;
  if (!body?.userId) return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
  if (body.historyId) await prisma.searchHistory.deleteMany({ where: { historyId: body.historyId, userId: body.userId } });
  else await prisma.searchHistory.deleteMany({ where: { userId: body.userId } });
  return NextResponse.json({ ok: true });
}
