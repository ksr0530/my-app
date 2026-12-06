import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type SummaryResponse = {
  keywords: Array<{ keyword: string; count: number }>;
  mostMentioned: string;
  summary: string;
  reviewCount: number;
};

// 1차 파이프라인: Gemini API 호출 (4초 타임아웃 + 다중 모델 폴백)
async function callGeminiWithFallback(prompt: string, apiKey: string): Promise<string> {
  const configuredModel = process.env.GEMINI_MODEL?.trim();
  const candidateModels = Array.from(
    new Set(
      [configuredModel, "gemini-3.8-flash", "gemini-4-hydrogen"].filter(
        (m): m is string => Boolean(m)
      )
    )
  );

  const errors: string[] = [];

  for (const model of candidateModels) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000); // 모델당 최대 4초 대기

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.4,
              responseMimeType: "application/json",
            },
          }),
          cache: "no-store",
          signal: controller.signal,
        }
      );

      clearTimeout(timeout);
      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        const text = data?.candidates?.[0]?.content?.parts
          ?.map((part: { text?: string }) => part.text ?? "")
          .join("")
          .trim();
        if (text) return text;
      }

      const errMsg = data?.error?.message || `HTTP ${res.status}`;
      errors.push(`[${model}] ${res.status}: ${errMsg}`);
    } catch (err) {
      clearTimeout(timeout);
      const msg =
        err instanceof Error && err.name === "AbortError"
          ? "4초 타임아웃"
          : err instanceof Error
            ? err.message
            : "네트워크 오류";
      errors.push(`[${model}] ${msg}`);
    }
  }

  throw new Error(errors.join(" | ") || "AI 서버 응답 지연");
}

// 2차 파이프라인: 외부 LLM 서버 장애(503/429) 시 동작하는 리뷰 기반 분석 엔진
function buildLocalFallbackSummary(
  restaurantName: string,
  reviews: Array<{ content: string; rating: number }>
): SummaryResponse {
  const keywordRules: Array<{ label: string; patterns: string[] }> = [
    { label: "푸짐한양", patterns: ["양이 많", "푸짐", "넉넉", "든든"] },
    { label: "혼밥추천", patterns: ["혼밥", "혼자"] },
    { label: "가성비", patterns: ["가성비", "저렴", "가격 대비", "아낄"] },
    { label: "빠른주문", patterns: ["빠르", "빨라", "키오스크", "회전이 빨"] },
    { label: "친절함", patterns: ["친절"] },
    { label: "깔끔함", patterns: ["깔끔", "신선"] },
    { label: "단체모임", patterns: ["여럿이", "친구들", "나눠 먹", "함께"] },
    { label: "매콤한맛", patterns: ["매콤", "맵기", "얼큰"] },
    { label: "조용한분위기", patterns: ["조용", "공부", "콘센트"] },
    { label: "배달만족", patterns: ["배달", "포장"] },
  ];

  const matchedKeywords = keywordRules
    .map((rule) => ({
      keyword: rule.label,
      count: reviews.filter((r) => rule.patterns.some((p) => r.content.includes(p))).length,
    }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);

  if (matchedKeywords.length === 0) {
    matchedKeywords.push({ keyword: "재학생추천", count: reviews.length });
  }

  const avg =
    reviews.reduce((acc, cur) => acc + cur.rating, 0) / Math.max(reviews.length, 1);

  const highlightReview =
    reviews.find((r) => r.rating >= 4 && r.content.length >= 10)?.content.trim() ||
    reviews[0]?.content.trim() ||
    "";

  const topTagsText = matchedKeywords
    .slice(0, 2)
    .map((k) => `'${k.keyword}'`)
    .join(", ");

  return {
    keywords: matchedKeywords,
    mostMentioned: highlightReview
      ? `"${highlightReview}" 등 ${topTagsText}에 대한 긍정적인 언급이 가장 많아요.`
      : `${restaurantName}의 음식 맛과 식사 만족도에 대한 긍정적인 평가가 많아요.`,
    summary: `재학생 리뷰 ${reviews.length}개 기준 평균 ${avg.toFixed(1)}점이에요. ${topTagsText} 관련 만족도가 높다는 의견이 많아요.`,
    reviewCount: reviews.length,
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const restaurantId = searchParams.get("restaurantId");

    if (!restaurantId) {
      return NextResponse.json(
        { message: "식당 ID가 필요합니다." },
        { status: 400 }
      );
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { restaurantId },
      select: { name: true },
    });

    if (!restaurant) {
      return NextResponse.json(
        { message: "식당 정보를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const reviews = await prisma.review.findMany({
      where: {
        restaurantId,
        deletedAt: null,
      },
      orderBy: { createdAt: "desc" },
      select: {
        content: true,
        rating: true,
      },
    });

    if (reviews.length === 0) {
      return NextResponse.json(
        { message: "아직 등록된 리뷰가 없어 AI 요약을 생성할 수 없어요." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { message: ".env.local 파일에 GEMINI_API_KEY가 설정되지 않았습니다." },
        { status: 500 }
      );
    }

    const reviewLines = reviews
      .map((r: { rating: number; content: string }, idx: number) => `${idx + 1}. (${r.rating}점) ${r.content}`)
      .join("\n");

    const prompt = `
너는 대학생 맛집 앱 '쩝쩝대'의 리뷰 분석 AI야. 실제 재학생 리뷰만 근거로 과장 없이 짧고 정확하게 분석해.
식당명: ${restaurant.name}
리뷰 수: ${reviews.length}개

[리뷰 목록]
${reviewLines}

[응답 JSON 스키마]
{
  "keywords": [
    { "keyword": "핵심키워드1", "count": 언급된리뷰수숫자 },
    { "keyword": "핵심키워드2", "count": 언급된리뷰수숫자 },
    { "keyword": "핵심키워드3", "count": 언급된리뷰수숫자 }
  ],
  "mostMentioned": "가장 많이 반복된 특징을 25자 이내 한 문장으로 요약",
  "summary": "학생이 빠르게 읽을 수 있는 1~2문장, 80자 이내의 핵심 요약"
}

주의사항:
- keywords는 리뷰에서 실제로 반복된 맛·양·가격·분위기·서비스 관련 단어 3개만 뽑아. 단어는 8자 이내로 작성해.
- count는 해당 키워드가 포함된 리뷰의 개수이며 반드시 정수(number)로 넣어.
- mostMentioned는 가장 많은 리뷰가 공통으로 말한 내용 1개만 작성해.
- summary에는 근거 없는 정보, 주소, 영업시간, 메뉴 가격을 추가하지 마.
- 이모지, 마크다운, 줄바꿈, 설명 문장을 사용하지 말고 반드시 순수 JSON 객체만 출력해.
`.trim();

    try {
      const rawText = await callGeminiWithFallback(prompt, apiKey);
      const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const parsed = JSON.parse(cleaned);

      const result: SummaryResponse = {
        keywords: Array.isArray(parsed.keywords)
          ? parsed.keywords.slice(0, 5).map((k: { keyword?: string; count?: number }) => ({
              keyword: String(k.keyword || "추천").replace(/^#/, ""),
              count: Number(k.count) || 1,
            }))
          : [],
        mostMentioned: String(
          parsed.mostMentioned || "학생들의 전반적인 식사 만족도가 높은 식당이에요."
        ),
        summary: String(
          parsed.summary || "다양한 메뉴와 준수한 맛으로 재학생들이 자주 찾는 곳입니다."
        ),
        reviewCount: reviews.length,
      };

      return NextResponse.json(result);
    } catch (aiError) {
      console.warn("Gemini 응답 지연/과부하로 로컬 분석 엔진으로 전환:", aiError);
      const fallback = buildLocalFallbackSummary(restaurant.name, reviews);
      return NextResponse.json(fallback);
    }
  } catch (error) {
    console.error("리뷰 요약 API 오류:", error);
    return NextResponse.json(
      { message: "리뷰 요약 중 서버 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
