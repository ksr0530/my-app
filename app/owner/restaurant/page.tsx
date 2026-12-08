"use client";

import { useEffect, useState } from "react";
import { useUserStore } from "../../../store/userStore";
import PhotoSlider from "../../../components/PhotoSlider";

type Review = { reviewId: string; content: string; rating: number; createdAt: string; user: { name: string }; photos?: string[] };
type RestaurantPhoto = { photoId: string; photoUrl: string };
type Restaurant = { restaurantId: string; name: string; description: string | null; imageUrl: string | null; roadAddress: string | null; addressName: string | null; avgRating: number | null; reviews: Review[]; photos?: RestaurantPhoto[] };

function Stars({ rating }: { rating: number }) {
  return <span className="restaurant-stars" aria-label={`${rating}점`}>{[1, 2, 3, 4, 5].map((star) => <span key={star} className={star <= Math.round(rating) ? "filled" : "empty"}>★</span>)}</span>;
}

export default function OwnerRestaurantPage() {
  const ownerId = useUserStore((s) => s.id) ?? "demo-owner";
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [editing, setEditing] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<RestaurantPhoto[]>([]);
  const [newPhotos, setNewPhotos] = useState<File[]>([]);
  const [roadAddress, setRoadAddress] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/owner/restaurants?ownerId=${encodeURIComponent(ownerId)}`, { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => {
        const item = data.restaurants?.[0] as Restaurant | undefined;
        if (!item) { setMessage("등록된 식당 정보를 찾지 못했습니다."); return; }
        setRestaurant(item);
        setName(item.name);
        setDescription(item.description ?? "");
        setPhotos(item.photos ?? (item.imageUrl ? [{ photoId: "legacy", photoUrl: item.imageUrl }] : []));
        setRoadAddress(item.roadAddress ?? "");
      })
      .catch(() => setMessage("식당 정보를 불러오지 못했습니다."));
  }, [ownerId]);

  function selectImages(files: File[]) {
    const valid = files.filter((file) => file.type.startsWith("image/") && file.size <= 5 * 1024 * 1024);
    if (valid.length !== files.length) setMessage("사진은 이미지 파일이며 5MB 이하만 추가할 수 있어요.");
    setNewPhotos((current) => [...current, ...valid].slice(0, Math.max(0, 5 - photos.length)));
  }

  function removeExistingPhoto(photoId: string) {
    setPhotos((current) => current.filter((photo) => photo.photoId !== photoId));
    setMessage("");
  }

  function removeNewPhoto(index: number) {
    setNewPhotos((current) => current.filter((_, photoIndex) => photoIndex !== index));
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!restaurant || saving) return;
    setSaving(true);
    setMessage("");
    const uploadedUrls: string[] = [];
    for (const file of newPhotos) {
      const form = new FormData();
      form.append("file", file);
      const upload = await fetch("/api/uploads", { method: "POST", body: form });
      const uploadData = await upload.json().catch(() => ({}));
      if (!upload.ok) { setMessage(uploadData.message ?? "사진 업로드에 실패했습니다."); setSaving(false); return; }
      uploadedUrls.push(uploadData.url);
    }
    const photoUrls = [...photos.map((photo) => photo.photoUrl), ...uploadedUrls].slice(0, 5);
    const response = await fetch("/api/owner/restaurants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ownerId, restaurantId: restaurant.restaurantId, name, description, photoUrls, imageUrl: photoUrls[0] ?? "", roadAddress }),
    });
    const data = await response.json().catch(() => ({}));
    setSaving(false);
    if (!response.ok) { setMessage(data.message ?? "저장에 실패했습니다."); return; }
    const savedRestaurant = data.restaurant as Restaurant;
    setRestaurant((current) => current ? { ...current, ...savedRestaurant } : current);
    setPhotos(savedRestaurant.photos ?? photoUrls.map((photoUrl, index) => ({ photoId: `saved-${index}`, photoUrl })));
    setNewPhotos([]);
    setEditing(false);
    setMessage("식당 정보가 저장되었습니다.");
  }

  function closeEdit() {
    setNewPhotos([]);
    setMessage("");
    setEditing(false);
    if (restaurant) setPhotos(restaurant.photos ?? (restaurant.imageUrl ? [{ photoId: "legacy", photoUrl: restaurant.imageUrl }] : []));
  }

  const photoCount = photos.length + newPhotos.length;

  return <section className="page page-pad owner-restaurant-page">
    <header className="subpage-header">{editing ? <button type="button" className="owner-back-button" onClick={closeEdit} aria-label="식당 정보로 돌아가기">‹</button> : <span aria-hidden="true" />}<h1>내 식당</h1><span aria-hidden="true" /></header>
    {editing ? <form className="owner-restaurant-form" onSubmit={save}>
      <div className="owner-edit-heading"><div><p className="kicker">식당 정보 수정</p><h2>내 식당 정보</h2></div></div>
      <label>식당 이름<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
      <label>식당 소개<textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={5} /></label>
      <label>도로명 주소<input value={roadAddress} onChange={(e) => setRoadAddress(e.target.value)} placeholder="도로명 주소를 입력해주세요" /></label>
      <label className="owner-photo-add">식당 사진<span className="owner-photo-button">▣ 사진 추가<input type="file" accept="image/*" multiple hidden disabled={photoCount >= 5} onChange={(e) => { selectImages(Array.from(e.target.files ?? [])); e.currentTarget.value = ""; }} /></span></label>
      {(photos.length > 0 || newPhotos.length > 0) && <div className="edit-photo-grid owner-edit-photo-grid">
        {photos.map((photo) => <div className="edit-photo-item" key={photo.photoId}><img src={photo.photoUrl} alt="기존 식당 사진" /><button type="button" onClick={() => removeExistingPhoto(photo.photoId)} aria-label="기존 식당 사진 삭제">×</button></div>)}
        {newPhotos.map((file, index) => <div className="edit-photo-item" key={`${file.name}-${file.lastModified}-${index}`}><img src={URL.createObjectURL(file)} alt="새 식당 사진" /><button type="button" onClick={() => removeNewPhoto(index)} aria-label="새 식당 사진 삭제">×</button></div>)}
      </div>}
      <p className="edit-photo-help">사진은 최대 5장까지 등록할 수 있어요. ×를 누르면 저장할 때 삭제됩니다.</p>
      {message && <p className="form-message">{message}</p>}
      <button className="primary-wide" disabled={saving}>{saving ? "저장 중..." : "저장하기"}</button>
    </form> : <main className="owner-restaurant-view">
      {photos.length ? <PhotoSlider className="owner-restaurant-photo-slider" photos={photos.map((photo) => photo.photoUrl)} alt="식당 사진" /> : <div className="owner-restaurant-image"><span>🍽️</span></div>}
      <div className="owner-restaurant-title-row"><div><p className="kicker">식당 정보</p><h2>{restaurant?.name ?? "식당 정보 불러오는 중"}</h2></div><button type="button" className="outline-small-button" onClick={() => { setMessage(""); setEditing(true); }} disabled={!restaurant}>수정</button></div>
      <p className="owner-restaurant-description">{restaurant?.description || "등록된 식당 소개가 없습니다."}</p>
      <p className="owner-restaurant-address">📍 <span>{restaurant?.roadAddress || "도로명 주소가 없습니다."}</span></p>
      <div className="owner-restaurant-score"><Stars rating={restaurant?.avgRating ?? 0} /><strong>{(restaurant?.avgRating ?? 0).toFixed(1)}</strong><span>({restaurant?.reviews.length ?? 0})</span></div>
      <section className="owner-reviews-section"><div className="reviews-heading"><h3>리뷰</h3><span>★ {(restaurant?.avgRating ?? 0).toFixed(1)}({restaurant?.reviews.length ?? 0})</span></div>{restaurant?.reviews.length ? <><div className="review-list">{restaurant.reviews.slice(0, showAllReviews ? undefined : 3).map((review) => <article className="review-item" key={review.reviewId}><div className="review-avatar">●</div><div className="review-content"><div className="review-meta"><strong>{review.user.name}</strong><Stars rating={review.rating} /><span>{new Date(review.createdAt).toLocaleDateString("ko-KR")}</span></div><p>{review.content}</p>{review.photos?.length ? <PhotoSlider className="review-photo-slider" photos={review.photos} alt="리뷰 첨부 사진" /> : null}</div></article>)}</div>{restaurant.reviews.length > 3 && <button type="button" className="review-more-button" onClick={() => setShowAllReviews((visible) => !visible)}>{showAllReviews ? "접기" : "더보기"}</button>}</> : <p className="empty-review">아직 작성된 리뷰가 없어요.</p>}</section>
      {message && <p className="form-message">{message}</p>}
    </main>}
  </section>;
}