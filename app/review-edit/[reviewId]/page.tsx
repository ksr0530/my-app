"use client";

import Link from "next/link";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useUserStore } from "../../../store/userStore";

type ExistingPhoto = { photoId: string; photoUrl: string };
type ActivityReview = { reviewId: string; content: string; rating: number; photos?: ExistingPhoto[] };

export default function ReviewEditPage() {
  const { reviewId } = useParams<{ reviewId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const restaurantId = searchParams.get("restaurantId");
  const userId = useUserStore((s) => s.id) ?? "demo-user";
  const backHref = restaurantId ? `/restaurant/${restaurantId}` : "/my-activity";
  const [content, setContent] = useState("");
  const [rating, setRating] = useState(5);
  const [existingPhotos, setExistingPhotos] = useState<ExistingPhoto[]>([]);
  const [removedPhotoIds, setRemovedPhotoIds] = useState<string[]>([]);
  const [newPhotos, setNewPhotos] = useState<File[]>([]);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/activity?userId=${encodeURIComponent(userId)}`, { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => {
        const review = data.reviews?.find((item: ActivityReview) => item.reviewId === reviewId) as ActivityReview | undefined;
        if (!review) {
          setMessage("리뷰 정보를 불러오지 못했습니다.");
          return;
        }
        setContent(review.content);
        setRating(review.rating);
        setExistingPhotos(review.photos ?? []);
      })
      .catch(() => setMessage("리뷰 정보를 불러오지 못했습니다."));
  }, [reviewId, userId]);

  function removeExistingPhoto(photoId: string) {
    setExistingPhotos((photos) => photos.filter((photo) => photo.photoId !== photoId));
    setRemovedPhotoIds((ids) => ids.includes(photoId) ? ids : [...ids, photoId]);
  }

  function addPhotos(files: File[]) {
    const valid = files.filter((file) => file.type.startsWith("image/") && file.size <= 5 * 1024 * 1024);
    if (valid.length !== files.length) setMessage("사진은 이미지 파일이며 5MB 이하만 추가할 수 있어요.");
    setNewPhotos((photos) => [...photos, ...valid].slice(0, 5 - existingPhotos.length));
  }

  function removeNewPhoto(index: number) {
    setNewPhotos((photos) => photos.filter((_, photoIndex) => photoIndex !== index));
  }

  async function save() {
    if (saving || !content.trim() || !rating) return;
    setSaving(true);
    setMessage("");
    const photoUrls: string[] = [];
    for (const file of newPhotos) {
      const form = new FormData();
      form.append("file", file);
      const upload = await fetch("/api/uploads", { method: "POST", body: form });
      const data = await upload.json().catch(() => ({}));
      if (!upload.ok) {
        setMessage(data.message ?? "사진 업로드에 실패했습니다.");
        setSaving(false);
        return;
      }
      photoUrls.push(data.url);
    }

    const response = await fetch(`/api/reviews/${reviewId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, content, rating, removePhotoIds: removedPhotoIds, photoUrls }),
    });
    const data = await response.json().catch(() => ({}));
    setSaving(false);
    if (!response.ok) {
      setMessage(data.message ?? "리뷰 수정에 실패했습니다.");
      return;
    }
    router.push(backHref);
    router.refresh();
  }

  const photoCount = existingPhotos.length + newPhotos.length;

  return (
    <section className="page page-pad edit-page">
      <header className="subpage-header"><Link href={backHref}>‹</Link><h1>리뷰 수정</h1><span /></header>
      <label className="edit-label">별점<div className="edit-stars">{[1, 2, 3, 4, 5].map((number) => <button type="button" key={number} className={number <= rating ? "selected" : ""} onClick={() => setRating(number)}>★</button>)}</div></label>
      <label className="edit-label">리뷰 사진
        <span className="edit-photo-add-button">사진 추가<input type="file" accept="image/*" multiple hidden disabled={photoCount >= 5} onChange={(event) => { addPhotos(Array.from(event.target.files ?? [])); event.currentTarget.value = ""; }} /></span>
      </label>
      {(existingPhotos.length > 0 || newPhotos.length > 0) && <div className="edit-photo-grid">
        {existingPhotos.map((photo) => <div className="edit-photo-item" key={photo.photoId}><img src={photo.photoUrl} alt="기존 리뷰 사진" /><button type="button" onClick={() => removeExistingPhoto(photo.photoId)} aria-label="기존 사진 삭제">×</button></div>)}
        {newPhotos.map((file, index) => <div className="edit-photo-item" key={`${file.name}-${file.lastModified}-${index}`}><img src={URL.createObjectURL(file)} alt="새 리뷰 사진" /><button type="button" onClick={() => removeNewPhoto(index)} aria-label="새 사진 삭제">×</button></div>)}
      </div>}
      <p className="edit-photo-help">사진은 최대 5장까지 등록할 수 있어요. 기존 사진의 ×를 누르면 저장할 때 삭제됩니다.</p>
      <label className="edit-label">리뷰 내용<textarea value={content} onChange={(event) => setContent(event.target.value)} /></label>
      {message && <p className="form-message">{message}</p>}
      <button className="primary-wide" onClick={save} disabled={saving || !content.trim()}>{saving ? "저장 중..." : "수정 완료"}</button>
    </section>
  );
}
