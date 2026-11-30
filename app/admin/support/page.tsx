"use client";
import { FormEvent, useEffect, useState } from "react";
import { useUserStore } from "../../../store/userStore";

type Conversation = { conversationId: string; owner: { id: string; name: string; email: string }; messages: { content: string; createdAt: string }[] };
type Message = { messageId: string; senderId: string; content: string; createdAt: string };

export default function AdminSupportPage() {
  const user = useUserStore();
  const [rows, setRows] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user.id) return;
    fetch(`/api/support?userId=${encodeURIComponent(user.id)}&role=admin`, { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch(() => setError("상담 목록을 불러오지 못했어요."));
  }, [user.id]);

  async function openConversation(row: Conversation) {
    setError("");
    setSelected(row);
    const response = await fetch(`/api/support/${row.conversationId}?userId=${encodeURIComponent(user.id ?? "")}`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) {
      setError(data.message ?? "대화 내용을 불러오지 못했어요.");
      return;
    }
    setMessages(data.messages ?? []);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!selected || !text.trim() || !user.id) return;
    const response = await fetch(`/api/support/${selected.conversationId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ senderId: user.id, content: text }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.message ?? "메시지 전송에 실패했어요.");
      return;
    }
    setMessages((items) => [...items, data]);
    setText("");
  }

  if (selected) {
    return (
      <section className="page page-pad admin-page chat-page">
        <header className="subpage-header">
          <button type="button" className="chat-back-button" onClick={() => setSelected(null)} aria-label="상담 목록으로 돌아가기">‹</button>
          <h1>사장님 상담</h1>
          <span aria-hidden="true" />
        </header>
        <p className="chat-intro">{selected.owner.name} 사장님과 1:1 상담을 진행하세요.</p>
        <div className="chat-thread">
          {messages.map((item) => (
            <div className={`chat-bubble-row ${item.senderId === user.id ? "owner" : ""}`} key={item.messageId}>
              <div className="chat-bubble"><small>{new Date(item.createdAt).toLocaleString("ko-KR")}</small><p>{item.content}</p></div>
            </div>
          ))}
        </div>
        {error && <p className="form-message">{error}</p>}
        <form className="chat-form" onSubmit={send}><input value={text} onChange={(event) => setText(event.target.value)} placeholder="문의 내용을 입력해주세요" /><button>전송</button></form>
      </section>
    );
  }

  return (
    <section className="page page-pad admin-page">
      <header className="admin-header"><div><p className="kicker">쩝쩝대 관리센터</p><h1>사장님 상담</h1></div><span>♛ 관리자</span></header>
      <p className="chat-intro">승인 완료된 사장님 계정과만 1:1 상담할 수 있어요.</p>
      <div className="conversation-list">
        {rows.map((row) => <button className="conversation-card" key={row.conversationId} onClick={() => void openConversation(row)}><span className="owner-icon">♟</span><span className="conversation-copy"><strong>{row.owner.name}</strong><small>{row.owner.email} · {row.messages[0]?.content ?? "새 상담"}</small></span></button>)}
      </div>
      {rows.length === 0 && <p className="empty-activity">아직 연결된 승인 사장님 상담이 없어요.</p>}
      {error && <p className="form-message">{error}</p>}
    </section>
  );
}
