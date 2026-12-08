"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useUserStore } from "../../store/userStore";
import { DeleteModal } from "../../components/ActionModals";
import PhotoSlider from "../../components/PhotoSlider";

type Activity = {
  reviews: Array<{
    reviewId: string;
    content: string;
    rating: number;
    restaurant: { restaurantId: string; name: string };
    photos?: Array<{ photoId: string; photoUrl: string }>;
  }>;
  posts: Array<{ postId: string; title: string; content: string | null; targetCount: number }>;
};

export default function MyActivity() {
  const userId = useUserStore((s) => s.id) ?? "demo-user";
  const [data, setData] = useState<Activity>({ reviews: [], posts: [] });
  const [deleteTarget, setDeleteTarget] = useState<{ type: "review" | "post"; id: string } | null>(null);

  useEffect(() => {
    const load = () =>
      fetch(`/api/activity?userId=${encodeURIComponent(userId)}`, { cache: "no-store" })
        .then((r) => r.json())
        .then(setData)
        .catch(() => {});
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [userId]);

  async function remove() {
    if (!deleteTarget) return;
    const endpoint = deleteTarget.type === "review" ? `/api/reviews/${deleteTarget.id}` : `/api/community/${deleteTarget.id}`;
    await fetch(endpoint, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId }) });
    setDeleteTarget(null);
    setData((d) =>
      deleteTarget.type === "review"
        ? { ...d, reviews: d.reviews.filter((x) => x.reviewId !== deleteTarget.id) }
        : { ...d, posts: d.posts.filter((x) => x.postId !== deleteTarget.id) }
    );
  }

  return (
    <section className="page page-pad activity-page">
      <header className="subpage-header">
        <Link href="/mypage">‹</Link>
        <h1>내 활동</h1>
        <span />
      </header>
      <div className="activity-tabs">
        <a href="#reviews">작성 리뷰 {data.reviews.length}</a>
        <a href="#posts">작성 글 {data.posts.length}</a>
      </div>
      <section id="reviews" className="activity-section">
        <h2>작성한 리뷰</h2>
        {data.reviews.length ? (
          data.reviews.map((r) => (
            <article className="activity-card" key={r.reviewId}>
              <Link href={`/restaurant/${r.restaurant?.restaurantId ?? ""}`}>
                <strong>{r.restaurant?.name}</strong>
                <div className="activity-stars">
                  {"★".repeat(r.rating)}
                  {"☆".repeat(5 - r.rating)}
                </div>
                <p>{r.content}</p>
              </Link>
              {r.photos?.length ? (
                <PhotoSlider
                  className="review-photo-slider"
                  photos={r.photos.map((photo) => photo.photoUrl)}
                  alt="리뷰 첨부 사진"
                />
              ) : null}
              <div className="activity-actions" aria-label="리뷰 관리">
                <Link href={`/review-edit/${r.reviewId}`}>수정</Link>
                <button onClick={() => setDeleteTarget({ type: "review", id: r.reviewId })}>삭제</button>
              </div>
            </article>
          ))
        ) : (
          <p className="empty-activity">작성한 리뷰가 없어요.</p>
        )}
      </section>
      <section id="posts" className="activity-section">
        <h2>작성한 게시글</h2>
        {data.posts.length ? (
          data.posts.map((p) => (
            <article className="activity-card" key={p.postId}>
              <Link href={`/community/${p.postId}`}>
                <strong>{p.title}</strong>
                <p>{p.content ?? "내용이 없습니다."}</p>
                <small>모집 인원 {p.targetCount}명</small>
              </Link>
              <div className="activity-actions" aria-label="게시글 관리">
                <Link href={`/community-edit/${p.postId}`}>수정</Link>
                <button onClick={() => setDeleteTarget({ type: "post", id: p.postId })}>삭제</button>
              </div>
            </article>
          ))
        ) : (
          <p className="empty-activity">작성한 게시글이 없어요.</p>
        )}
      </section>
      <DeleteModal
        open={Boolean(deleteTarget)}
        label={deleteTarget?.type === "review" ? "리뷰" : "게시글"}
        onClose={() => setDeleteTarget(null)}
        onConfirm={remove}
      />
    </section>
  );
}