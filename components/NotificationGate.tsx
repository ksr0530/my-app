"use client";

import { useEffect, useState } from "react";
import { useUserStore } from "../store/userStore";

type Notification = { notificationId: string; message: string; createdAt: string };

export default function NotificationGate() {
  const userId = useUserStore((state) => state.id);
  const [notification, setNotification] = useState<Notification | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) { setNotification(null); return; }
    fetch(`/api/notifications?userId=${encodeURIComponent(userId)}`, { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => setNotification(data.notifications?.[0] ?? null))
      .catch(() => setNotification(null));
  }, [userId]);

  async function confirm() {
    if (!notification || saving) return;
    setSaving(true);
    const response = await fetch(`/api/notifications/${notification.notificationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    setSaving(false);
    if (response.ok) setNotification(null);
  }

  if (!notification) return null;
  return <div className="user-notification-backdrop" role="dialog" aria-modal="true" aria-label="신고 처리 안내">
    <div className="user-notification-modal">
      <div className="user-notification-icon">!</div>
      <h2>신고 처리 안내</h2>
      <p>{notification.message}</p>
      <button type="button" onClick={confirm} disabled={saving}>{saving ? "확인 중..." : "확인"}</button>
    </div>
  </div>;
}
