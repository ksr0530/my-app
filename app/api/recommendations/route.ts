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
  score: number;
};

type AiPick = { restaurantId: string; reason: string };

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
      reason: queries.length
        ? "최근 검색 취향과 평점·리뷰를 함께 고려했어요."
        : "부천대학교 주변에서 평점과 리뷰가 좋은 식당이에요.",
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
  // 1순위: .env 설정 모델 -> 이후 무료 티어가 안정적인 모델 순으로 자동 폴백
  const candidateModels = Array.from(
    new Set(
      [
        configuredModel,
        "gemini-2.5-flash",
        "gemini-2.0-flash",
        "gemini-2.0-flash-lite",
      ].filter((m): m is string => Boolean(m))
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

  let lastError = "Gemini 응답이 없습니다.";

  for (const model of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;

    const generationConfig: Record<string, unknown> = {
      temperature: 0.3,
      responseMimeType: "application/json",
      maxOutputTokens: 1200,
    };
    if (model.includes("2.5")) {
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }

    const requestBody = JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig,
    });

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      let response: Response;

      try {
        response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: requestBody,
          cache: "no-store",
          signal: controller.signal,
        });
      } catch (error) {
        clearTimeout(timeout);
        lastError =
          error instanceof Error && error.name === "AbortError"
            ? `[${model}] 12초 타임아웃`
            : `[${model}] 네트워크 오류: ${error instanceof Error ? error.message : "알 수 없는 오류"}`;
        await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
        continue;
      }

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
          lastError = `[${model}] 유효한 추천 결과를 반환하지 못했습니다.`;
        } catch {
          lastError = `[${model}] 응답 JSON을 해석하지 못했습니다.`;
        }
        break;
      }

      const errorBody = await response.text().catch(() => "");
      lastError = `[${model}] Gemini API ${response.status}: ${errorBody.slice(0, 180)}`;

      // 429(할당량 초과)나 404(모델 없음)면 기다리지 않고 바로 다음 후보 모델로 이동
      if (response.status === 429 || response.status === 404) break;

      // 500/503 일시 오류면 1번만 짧게 대기 후 재시도
      if ([500, 502, 503, 504].includes(response.status) && attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        continue;
      }
      break;
    }
  }

  return { picks: [], error: lastError };
}

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const userId = searchParams.get("userId");
  const aiRequested = searchParams.get("ai") === "1";

  try {
    const [restaurants, histories] = await Promise.all([
      prisma.restaurant.findMany({
        include: { _count: { select: { reviews: true } }, menus: true },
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
        }
      } catch (error) {
        geminiError =
          error instanceof Error ? error.message : "Gemini 호출 중 알 수 없는 오류가 발생했습니다.";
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