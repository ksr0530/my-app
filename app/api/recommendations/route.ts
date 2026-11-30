import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { isInTargetRestaurantArea } from "../../../lib/appData";

type Candidate = {
  restaurantId: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  category: string | null;
  categoryName: string | null;
  avgRating: number;
  reviewCount: number;
  menuNames: string[];
  matchedQueries: string[];
  score: number;
};

type AiPick = { restaurantId: string; reason: string };

function buildSmartFallbackReason(item: Candidate, queries: string[]): string {
  const uniqueMatched = Array.from(new Set(item.matchedQueries));
  if (uniqueMatched.length > 0) {
    const keywordText = uniqueMatched.slice(0, 2).join(", ");
    if (item.avgRating > 0 && item.reviewCount > 0) {
      return `최근 검색하신 '${keywordText}' 취향에 맞고, 평점 ${item.avgRating.toFixed(1)}점(리뷰 ${item.reviewCount}개)으로 만족도가 높아요.`;
    }
    return `최근 관심 있게 찾아보신 '${keywordText}' 관련 메뉴를 즐길 수 있는 부천대 인근 식당이에요.`;
  }

  if (item.avgRating > 0 && item.reviewCount > 0) {
    const menuHint = item.menuNames[0] ? `${item.menuNames[0]} 메뉴가 인기이며, ` : "";
    return `${menuHint}재학생 리뷰 ${item.reviewCount}개 기준 평균 ${item.avgRating.toFixed(1)}점을 기록한 검증된 맛집이에요.`;
  }

  return queries.length
    ? `부천대학교·부천역 생활권에서 최근 검색 취향과 잘 어울리는 추천 식당이에요.`
    : `부천대학교 학생들이 자주 찾는 생활권 내 인기 식당이에요.`;
}

function fallbackRecommendations(candidates: Candidate[], queries: string[]) {
  return candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((item) => ({
      restaurantId: item.restaurantId,
      name: item.name,
      description: item.description,
      imageUrl: item.imageUrl,
      avgRating: item.avgRating,
      reviewCount: item.reviewCount,
      reason: buildSmartFallbackReason(item, queries),
    }));
}

async function askGemini(
  candidates: Candidate[],
  queries: string[]
): Promise<{ picks: AiPick[]; error?: string; usedModel?: string }> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return { picks: [], error: "GEMINI_API_KEY가 서버 환경변수에 없습니다." };
  if (!candidates.length) return { picks: [], error: "추천할 식당 후보가 DB에 없습니다." };

  const configuredModel = process.env.GEMINI_MODEL?.trim();
  const candidateModels = Array.from(
    new Set(
      [configuredModel, "gemini-4-hydrogen", "gemini-3.8-flash"].filter(
        (m): m is string => Boolean(m)
      )
    )
  );

  const compact = candidates
    .slice(0, 20)
    .map(({ restaurantId, name, description, categoryName, avgRating, reviewCount, menuNames }) => ({
      restaurantId,
      name,
      description,
      category: categoryName,
      avgRating,
      reviewCount,
      menus: menuNames,
    }));

  const prompt = `너는 부천대학교와 부천역 주변 식당 추천 도우미야. 사용자의 최근 검색어를 참고해서 후보 식당 중 최대 4개를 고르고, 각 식당을 추천하는 자연스러운 한국어 이유를 1문장으로 작성해. 검색어가 없으면 평점과 리뷰 수를 고려해 인기 식당을 추천해. 반드시 JSON 배열만 반환하고 마크다운은 쓰지 마. 각 원소 형식은 {"restaurantId":"후보 ID","reason":"추천 이유"}야. 최근 검색어: ${JSON.stringify(queries)} 후보: ${JSON.stringify(compact)}`;

  const errors: string[] = [];

  for (const model of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            responseMimeType: "application/json",
            maxOutputTokens: 1200,
          },
        }),
        cache: "no-store",
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (response.ok) {
        const data = await response.json();
        const text =
          data.candidates?.[0]?.content?.parts
            ?.map((part: { text?: string }) => part.text ?? "")
            .join("")
            ?.replace(/^```(?:json)?\s*/i, "")
            .replace(/\s*```$/i, "")
            .trim() ?? "[]";

        try {
          const parsed = JSON.parse(text) as AiPick[];
          const validPicks = Array.isArray(parsed)
            ? parsed
                .filter(
                  (item) =>
                    candidates.some((candidate) => candidate.restaurantId === item.restaurantId) &&
                    item.reason
                )
                .slice(0, 4)
            : [];

          if (validPicks.length > 0) {
            return { picks: validPicks, usedModel: model };
          }
          errors.push(`[${model}] 유효한 추천 배열이 아닙니다.`);
        } catch {
          errors.push(`[${model}] JSON 파싱 실패`);
        }
        continue;
      }

      const errorBody = await response.text().catch(() => "");
      errors.push(`[${model}] ${response.status}: ${errorBody.slice(0, 140)}`);
    } catch (error) {
      clearTimeout(timeout);
      errors.push(
        error instanceof Error && error.name === "AbortError"
          ? `[${model}] 4.5초 타임아웃`
          : `[${model}] 네트워크 오류`
      );
    }
  }

  return { picks: [], error: errors.join(" | ") };
}

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const userId = searchParams.get("userId");
  const aiRequested = searchParams.get("ai") === "1";

  try {
    const [restaurants, histories] = await Promise.all([
      prisma.restaurant.findMany({
        include: {
          _count: { select: { reviews: { where: { deletedAt: null } } } },
          menus: true,
        },
        orderBy: [{ avgRating: "desc" }, { name: "asc" }],
        take: 30,
      }),
      userId
        ? prisma.searchHistory.findMany({
            where: { userId },
            orderBy: { createdAt: "desc" },
            take: 20,
          })
        : Promise.resolve([]),
    ]);

    const queries = histories.map((item) => item.query.toLowerCase());
    const candidates: Candidate[] = restaurants
      .filter((restaurant) => isInTargetRestaurantArea(restaurant.latitude, restaurant.longitude))
      .map((restaurant) => {
        const searchable = [
          restaurant.name,
          restaurant.categoryName,
          restaurant.category,
          restaurant.addressName,
          restaurant.roadAddress,
          ...restaurant.menus.flatMap((menu) => [menu.name, menu.keywords]),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        const matches = queries.filter((query) => searchable.includes(query));
        return {
          restaurantId: restaurant.restaurantId,
          name: restaurant.name,
          description: restaurant.description,
          imageUrl: restaurant.imageUrl,
          category: restaurant.category,
          categoryName: restaurant.categoryName,
          avgRating: restaurant.avgRating ?? 0,
          reviewCount: restaurant._count.reviews,
          menuNames: restaurant.menus.map((menu) => menu.name),
          matchedQueries: matches,
          score: matches.length * 10 + (restaurant.avgRating ?? 0) * 2 + restaurant._count.reviews * 0.1,
        };
      });

    let recommendations = fallbackRecommendations([...candidates], queries);
    let source = "fallback";
    let geminiError: string | undefined;
    let usedModel: string | undefined;

    if (aiRequested) {
      try {
        const aiResult = await askGemini(candidates, queries);
        geminiError = aiResult.error;
        usedModel = aiResult.usedModel;
        if (aiResult.picks.length) {
          source = "gemini";
          recommendations = aiResult.picks.map((pick) => {
            const candidate = candidates.find((item) => item.restaurantId === pick.restaurantId)!;
            return {
              restaurantId: candidate.restaurantId,
              name: candidate.name,
              description: candidate.description,
              imageUrl: candidate.imageUrl,
              avgRating: candidate.avgRating,
              reviewCount: candidate.reviewCount,
              reason: pick.reason,
            };
          });
        } else if (geminiError) {
          console.warn("Gemini 메뉴 추천 호출 실패, 로컬 추천으로 전환:", geminiError);
        }
      } catch (error) {
        geminiError =
          error instanceof Error ? error.message : "Gemini 호출 중 알 수 없는 오류가 발생했습니다.";
        console.warn("Gemini 메뉴 추천 예외 발생:", geminiError);
      }
    }

    return NextResponse.json({
      recommendations,
      source,
      debug: {
        candidateCount: candidates.length,
        searchHistoryCount: queries.length,
        usedModel: usedModel ?? null,
        geminiError: geminiError ?? null,
      },
    });
  } catch {
    return NextResponse.json({ recommendations: [] });
  }
}