"use client";

import { useEffect, useState } from "react";

type Report = {
  reportId: string;
  targetType: string;
  reason: string;
  detail?: string | null;
  status: string;
  createdAt: string;
  reporter?: { id: string };
  review?: { content: string; restaurant: { name: string }; user: { id: string } };
  post?: { title: string; content?: string | null; user: { id: string } };
  comment?: { content: string; user: { id: string } };
};

const processOptions = [
  "게시물 숨김",
  "커뮤니티 이용 제한 1일",
  "커뮤니티 이용 제한 7일",
  "주의 안내만 전송",
  "허위 신고로 판단 · 별도 조치 없음",
];

export default function AdminReports() {
  const [tab, setTab] = useState("ALL");
  const [rows, setRows] = useState<Report[]>([]);
  const [selected, setSelected] = useState<Report | null>(null);
  const [processAction, setProcessAction] = useState("게시물 숨김");

  useEffect(() => {
    fetch(`/api/reports?${tab === "처리완료" ? "status=RESOLVED" : tab === "ALL" ? "type=ALL" : `type=${tab === "게시글" ? "COMMUNITY" : "REVIEW"}`}`)
      .then((response) => response.json())
      .then(setRows)
      .catch(() => {});
  }, [tab]);

  function openProcessModal(report: Report) {
    setSelected(report);
    setProcessAction("게시물 숨김");
  }

  async function process() {
    if (!selected) return;
    await fetch(`/api/admin/reports/${selected.reportId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "RESOLVED", action: processAction }),
    });
    setRows((current) => current.map((item) => item.reportId === selected.reportId ? { ...item, status: "RESOLVED" } : item));
    setSelected(null);
  }

  return (
    <section className="page page-pad admin-page">
      <header className="admin-header">
        <div><p className="kicker">쩝쩝대 관리센터</p><h1>신고 관리</h1></div>
        <span>♛ 관리자</span>
      </header>
      <nav className="admin-tabs">
        {["ALL", "게시글", "리뷰", "처리완료"].map((item) => <button className={tab === item ? "active" : ""} onClick={() => setTab(item)} key={item}>{item}</button>)}
      </nav>
      <div className="admin-list">
        {rows.filter((item) => tab === "처리완료" ? item.status === "RESOLVED" : item.status !== "RESOLVED").map((item) => (
          <article className="admin-card" key={item.reportId}>
            <div>
              <span className="admin-badge">{item.targetType === "REVIEW" ? "리뷰" : item.targetType === "COMMENT" ? "댓글" : "게시글"}</span>
              <strong>{item.reason === "기타" && item.detail ? `기타 (${item.detail})` : item.reason}</strong>
              <p>{item.review?.content ?? item.comment?.content ?? (item.post ? `${item.post.title}${item.post.content ? `: ${item.post.content}` : ""}` : "신고 대상 원문 없음")}</p>
              <small>신고자 @{item.reporter?.id ?? "확인 불가"} · 신고 대상자 @{item.review?.user.id ?? item.comment?.user.id ?? item.post?.user.id ?? "확인 불가"}</small>
              <small>{new Date(item.createdAt).toLocaleDateString()} · {item.status === "RESOLVED" ? "처리완료" : "처리 대기"}</small>
            </div>
            <button onClick={() => openProcessModal(item)}>{item.status === "RESOLVED" ? "처리완료" : "신고 처리"}</button>
          </article>
        ))}
      </div>
      {selected && <div className="action-modal-backdrop"><div className="action-modal">
        <h2>신고 처리</h2>
        <p>처리 방법을 선택해주세요.</p>
        <select value={processAction} onChange={(event) => setProcessAction(event.target.value)}>
          {processOptions.map((option) => <option key={option}>{option}</option>)}
        </select>
        <div className="modal-actions">
          <button onClick={() => setSelected(null)}>취소</button>
          <button className="primary-action" onClick={process}>처리 완료</button>
        </div>
      </div></div>}
    </section>
  );
}
