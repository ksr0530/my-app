"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import KakaoMap from "./KakaoMap";
import type { RestaurantCard } from "../lib/appData";

const foodCategories = ["한식", "분식", "일식", "중식", "패스트푸드", "기타"];
const peopleFilters = [1, 2, 4, 6];

function normalizeSearchText(value: string) {
  return value.replace(/\s+/g, "").toLowerCase();
}

export default function MapExplorer({ restaurants }: { restaurants: RestaurantCard[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const initialFood = params.get("category");
  const initialPeople = Number(params.get("people"));
  const selectedRestaurantId = params.get("restaurantId");

  const [food, setFood] = useState<string | null>(foodCategories.includes(initialFood ?? "") ? initialFood : null);
  const [people, setPeople] = useState<number | null>(peopleFilters.includes(initialPeople) ? initialPeople : null);
  const [query, setQuery] = useState(params.get("query") ?? "");
  const [showAll, setShowAll] = useState(false);
  const [selectedRestaurant, setSelectedRestaurant] = useState<RestaurantCard | null>(null);

  const hasFilter = Boolean(food || people || query.trim() || selectedRestaurantId);

  function syncUrl(nextFood: string | null, nextPeople: number | null, nextQuery = query) {
    const next = new URLSearchParams();
    if (nextFood) next.set("category", nextFood);
    if (nextPeople) next.set("people", String(nextPeople));
    if (nextQuery.trim()) next.set("query", nextQuery.trim());
    router.replace(`${pathname}${next.toString() ? `?${next.toString()}` : ""}`, { scroll: false });
  }

  const restaurantHref = (restaurantId: string) => {
    const next = new URLSearchParams();
    next.set("from", "map");
    if (food) next.set("category", food);
    if (people) next.set("people", String(people));
    if (query.trim()) next.set("query", query.trim());
    return `/restaurant/${restaurantId}?${next.toString()}`;
  };

  const filtered = useMemo(() => {
    const value = normalizeSearchText(query.trim());

    return restaurants.filter((restaurant) => {
      const searchable = normalizeSearchText([
        restaurant.name,
        restaurant.category,
        restaurant.description,
        restaurant.addressName,
        restaurant.roadAddress,
      ].filter(Boolean).join(" "));

      return (
        (!selectedRestaurantId || restaurant.restaurantId === selectedRestaurantId) &&
        (!food || restaurant.category === food) &&
        (!people || restaurant.suitableFor.includes(people)) &&
        (!value || searchable.includes(value))
      );
    });
  }, [food, people, query, restaurants, selectedRestaurantId]);

  const visible = showAll ? filtered : filtered.slice(0, 3);

  function chooseFood(value: string) {
    const next = food === value ? null : value;
    setFood(next);
    setShowAll(false);
    setSelectedRestaurant(null);
    syncUrl(next, people);
  }

  function choosePeople(value: number) {
    const next = people === value ? null : value;
    setPeople(next);
    setShowAll(false);
    setSelectedRestaurant(null);
    syncUrl(food, next);
  }

  const handleRestaurantSelect = useCallback((restaurant: RestaurantCard) => {
    setSelectedRestaurant(restaurant);
  }, []);

  return (
    <>
      <div className="page-pad map-restaurant-search-wrap">
        <form className="figma-search map-restaurant-search" onSubmit={(event) => event.preventDefault()}>
          <span>⌕</span>
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setShowAll(false);
              setSelectedRestaurant(null);
              syncUrl(food, people, event.target.value);
            }}
            placeholder="식당이나 메뉴를 검색해보세요"
          />
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setSelectedRestaurant(null);
              syncUrl(food, people, "");
            }}
            aria-label="검색어 지우기"
          >
            {query ? "초기화" : "검색"}
          </button>
        </form>
      </div>

      <div className="map-filter-panel">
        <p className="kicker">원하는 조건을 선택하면 지도와 식당이 나타나요.</p>
        <div className="map-filter-title">음식 종류</div>
        <div className="map-filter-chips">
          {foodCategories.map((item) => (
            <button key={item} type="button" onClick={() => chooseFood(item)} className={`figma-chip ${food === item ? "active" : ""}`}>
              {item}
            </button>
          ))}
        </div>
        <div className="map-filter-title">인원수</div>
        <div className="map-filter-chips">
          {peopleFilters.map((item) => (
            <button key={item} type="button" onClick={() => choosePeople(item)} className={`figma-chip ${people === item ? "active" : ""}`}>
              {item}인
            </button>
          ))}
        </div>
      </div>

      {!hasFilter ? (
        <div className="map-filter-empty">
          음식 종류나 인원수를 선택해보세요.
          <br />
          <span>선택한 조건에 맞는 식당과 지도가 표시돼요.</span>
        </div>
      ) : (
        <div className="map-results">
          <div className="map-results-header">
            <strong>{query.trim() ? `'${query.trim()}' 검색 결과` : "조건에 맞는 식당"}</strong>
            <span>{filtered.length}곳</span>
          </div>

          <div className="restaurant-map-list">
            {visible.length ? visible.map((restaurant) => (
              <Link href={restaurantHref(restaurant.restaurantId)} key={restaurant.restaurantId} className="map-restaurant-row">
                <div>
                  <h2>{restaurant.name}</h2>
                  <p>{restaurant.description}</p>
                  <small>{restaurant.suitableFor.join("·")}인 방문 추천</small>
                </div>
                <span>★ {restaurant.avgRating.toFixed(1)}({restaurant.reviewCount})</span>
              </Link>
            )) : <p className="map-empty">검색한 메뉴와 일치하는 식당이 아직 없어요.</p>}

            {filtered.length > 3 && (
              <button type="button" onClick={() => setShowAll((value) => !value)} className="map-more-button">
                {showAll ? "목록 접기 ▲" : `식당 ${filtered.length - 3}개 더보기 ▼`}
              </button>
            )}
          </div>

          <div className="map-surface-wrap">
            <KakaoMap restaurants={filtered} onRestaurantSelect={handleRestaurantSelect} />
          </div>

          {selectedRestaurant && (
            <article className="map-preview-card">
              <div>
                <p className="kicker">선택한 식당</p>
                <h2>{selectedRestaurant.name}</h2>
                <p>{selectedRestaurant.category} · ★ {selectedRestaurant.avgRating.toFixed(1)}({selectedRestaurant.reviewCount})</p>
                <small>{selectedRestaurant.roadAddress || selectedRestaurant.addressName || "주소 정보가 없습니다."}</small>
              </div>
              <Link href={restaurantHref(selectedRestaurant.restaurantId)}>상세보기</Link>
            </article>
          )}
        </div>
      )}
    </>
  );
}
