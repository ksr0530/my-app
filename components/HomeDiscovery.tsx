"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useUserStore } from "../store/userStore";

type Suggestion = { restaurantId: string; name: string; category: string; address: string; menuNames: string[] };
type RecentSearch = { historyId?: string; query: string };
type Recommendation = { restaurantId: string; name: string; description: string | null; imageUrl?: string | null; avgRating: number; reviewCount: number };
const foodIcons = ["🍚", "🍜", "🥘", "🍙"];
const foodColors = ["#e7d3a1", "#f2c2b9", "#d8dfbd", "#f6d878"];

export default function HomeDiscovery() {
  const router = useRouter();
  const userId = useUserStore((state) => state.id);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [relatedKeywords, setRelatedKeywords] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);
  const [showAllRecent, setShowAllRecent] = useState(false);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [recommendationSource, setRecommendationSource] = useState("fallback");
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);

  const lastRecommendationKey = useRef<string | null>(null);
  const recommendationRequestId = useRef(0);
  const pendingRetryCount = useRef(0);
  const pendingRetryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 같은 사용자로는 한 번만 불러온다. (개발 모드 StrictMode의 effect 이중 실행 방지)
  const loadRecommendations = useCallback((force = false) => {
    const key = userId ?? "guest";
    if (!force && lastRecommendationKey.current === key) return;
    lastRecommendationKey.current = key;
    if (!force) pendingRetryCount.current = 0;
    const requestId = ++recommendationRequestId.current;
    fetch(`/api/recommendations${userId ? `?userId=${encodeURIComponent(userId)}` : ""}`, { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => { if (requestId !== recommendationRequestId.current) return; setRecommendations(data.recommendations ?? []); setRecommendationSource(data.source ?? "fallback"); setEmptyMessage(data.emptyMessage ?? null);
        // 서버가 아직 Gemini 응답을 기다리는 중이면 먼저 기존 추천을 보여주고, 잠시 뒤 최대 3번만 다시 확인한다.
        if (data.pending && pendingRetryCount.current < 3) { pendingRetryCount.current += 1; pendingRetryTimer.current = setTimeout(() => loadRecommendations(true), 5000); }
      })
      .catch(() => { if (requestId === recommendationRequestId.current) setRecommendations([]); });
  }, [userId]);

  useEffect(() => { loadRecommendations(); return () => { if (pendingRetryTimer.current) clearTimeout(pendingRetryTimer.current); }; }, [loadRecommendations]);
  useEffect(() => {
    if (userId) {
      fetch(`/api/search?userId=${encodeURIComponent(userId)}`, { cache: "no-store" }).then((response) => response.json()).then((data) => setRecentSearches((data.histories ?? []).map((item: { historyId: string; query: string }) => item))).catch(() => setRecentSearches([]));
      return;
    }
    try {
      const saved = JSON.parse(window.localStorage.getItem("jjeopjjeop-recent-searches") ?? "[]");
      if (Array.isArray(saved)) setRecentSearches(saved.filter((item): item is string => typeof item === "string").slice(0, 10).map((query) => ({ query })));
    } catch { /* 검색 기록이 없거나 손상된 경우 빈 목록으로 시작 */ }
  }, [userId]);
  useEffect(() => {
    const value = query.trim();
    if (!value) { setSuggestions([]); setRelatedKeywords([]); return; }
    const timer = window.setTimeout(() => fetch(`/api/search?q=${encodeURIComponent(value)}`)
      .then((response) => response.json())
      .then((data) => { setSuggestions(data.suggestions ?? []); setRelatedKeywords(data.relatedKeywords ?? []); })
      .catch(() => { setSuggestions([]); setRelatedKeywords([]); }), 220);
    return () => window.clearTimeout(timer);
  }, [query]);

  async function search(item?: Suggestion) {
    const target = item;
    // 자동완성 식당을 눌러도 식당명이 아니라 사용자가 실제로 입력한 검색어를 기록한다.
    const value = query.trim() || (target?.name ?? "").trim();
    if (!value) return;
    const nextRecent = [{ query: value }, ...recentSearches.filter((item) => item.query !== value)].slice(0, 10);
    setRecentSearches(nextRecent);
    if (!userId) window.localStorage.setItem("jjeopjjeop-recent-searches", JSON.stringify(nextRecent.map((item) => item.query)));
    if (userId) {
      await fetch("/api/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId, query: value }) });
      // 식당 상세로 이동하면 홈에 돌아올 때 다시 불러오므로, 홈에 머무를 때만 즉시 갱신한다.
      if (!target) loadRecommendations(true);
    }
    setSuggestions([]);
    setRelatedKeywords([]);
    if (target) router.push(`/restaurant/${target.restaurantId}`);
    else router.push(`/map?query=${encodeURIComponent(value)}`);
  }

  return <>
    <div className="home-search-wrap">
      <form className="figma-search home-search-form" onSubmit={(event) => { event.preventDefault(); void search(); }}>
        <span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="우리 학교 주변에 뭐가 있을까?" /><button type="submit" aria-label="검색">검색</button>
      </form>
      {!query.trim() && recentSearches.length > 0 && <div className="recent-search-box">
        <div className="recent-search-heading"><strong>검색기록</strong><div>{recentSearches.length > 4 && <button type="button" onClick={() => setShowAllRecent((value) => !value)}>{showAllRecent ? "접기" : "더보기"} ›</button>}<button type="button" onClick={() => { setRecentSearches([]); if (userId) void fetch("/api/search", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId }) }); else window.localStorage.removeItem("jjeopjjeop-recent-searches"); }}>전체 삭제</button></div></div>
        <div className="recent-search-list">{recentSearches.slice(0, showAllRecent ? 10 : 4).map((item) => <span className="recent-search-item" key={item.historyId ?? item.query}><button type="button" onClick={() => setQuery(item.query)}><span>⌕</span>{item.query}</button><button type="button" aria-label={`${item.query} 삭제`} onClick={() => { setRecentSearches((items) => items.filter((current) => current.historyId !== item.historyId && current.query !== item.query)); if (userId && item.historyId) void fetch("/api/search", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId, historyId: item.historyId }) }); else if (!userId) window.localStorage.setItem("jjeopjjeop-recent-searches", JSON.stringify(recentSearches.filter((current) => current.query !== item.query).map((current) => current.query))); }}>×</button></span>)}</div>
      </div>}
      {(relatedKeywords.length > 0 || suggestions.length > 0) && <div className="search-suggestion-list">
        {relatedKeywords.length > 0 && <div className="related-keyword-box"><strong>연관검색어</strong><div>{relatedKeywords.slice(0, 3).map((keyword) => <button type="button" key={keyword} onClick={() => setQuery(keyword)}>#{keyword}</button>)}</div></div>}
        {suggestions.map((item) => <button type="button" key={item.restaurantId} className="search-suggestion" onClick={() => void search(item)}><span className="search-suggestion-icon">⌖</span><span><strong>{item.name}</strong><small>{item.category} · {item.address}</small></span><span>›</span></button>)}
        {suggestions.length > 0 && <button type="button" className="search-more-button" onClick={() => router.push(`/map?query=${encodeURIComponent(query.trim())}`)}>식당 더보기 ›</button>}
      </div>}
    </div>
    <section className="home-section restaurant-section">
      <div className="home-section-heading"><h2 className="section-title">오늘 밥은 이거 어때요?</h2><span className="recommendation-label">{recommendationSource === "gemini" ? "Gemini AI" : "AI 맞춤"}</span></div>
      <div className="recommendation-grid">
        {recommendations.slice(0, 4).map((item, index) => <Link href={`/restaurant/${item.restaurantId}`} className="recommendation-tile" key={item.restaurantId}>
          <div className="recommendation-image" style={{ height: "88px", backgroundColor: foodColors[index % foodColors.length], ...(item.imageUrl ? { backgroundImage: `url(${item.imageUrl})` } : {}) }}><span>{item.imageUrl ? "" : foodIcons[index % foodIcons.length]}</span></div>
          <div className="recommendation-tile-body" style={{ minHeight: "52px", padding: "8px 10px 9px" }}><strong>{item.name}</strong><p>★ {item.avgRating.toFixed(1)} ({item.reviewCount})</p></div>
        </Link>)}
      </div>
      {recommendations.length === 0 && <p className="recommendation-empty">{emptyMessage ?? "식당 데이터를 동기화하면 AI 추천이 표시돼요."}</p>}
    </section>


  </>;
}
