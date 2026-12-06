"use client";

import { FormEvent, useEffect, useState } from "react";
import { useUserStore } from "../../../store/userStore";
type Message = { messageId: string; senderId: string; content: string; createdAt: string };

export default function OwnerSupportPage() {
  const user = useUserStore(); const [conversationId, setConversationId] = useState<string | null>(null); const [messages, setMessages] = useState<Message[]>([]); const [message, setMessage] = useState(""); const [error, setError] = useState("");
  useEffect(() => { if (!user.id) return; fetch(`/api/support?userId=${encodeURIComponent(user.id)}&role=owner`, { cache: "no-store" }).then((r) => r.json()).then(async (rows) => { if (rows[0]) { setConversationId(rows[0].conversationId); const detail = await fetch(`/api/support/${rows[0].conversationId}?userId=${encodeURIComponent(user.id ?? "")}`); const data = await detail.json(); setMessages(data.messages ?? []); } }).catch(() => setError("상담 내용을 불러오지 못했어요.")); }, [user.id]);
  async function submit(event: FormEvent) { event.preventDefault(); if (!message.trim() || !user.id) return; const url = conversationId ? `/api/support/${conversationId}` : "/api/support"; const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ senderId: user.id, content: message }) }); const data = await response.json(); if (!response.ok) { setError(data.message ?? "메시지를 보낼 수 없어요."); return; } if (!conversationId) setConversationId(data.conversation.conversationId); setMessages((items) => [...items, data.message ?? data]); setMessage(""); }
  return <section className="page page-pad chat-page"><header className="subpage-header"><span aria-hidden="true" /><h1>관리자 상담</h1><span aria-hidden="true" /></header><p className="chat-intro">승인된 사장님 계정으로 관리자와 1:1 상담을 진행하세요.</p><div className="chat-thread">{messages.map((item) => <div className={`chat-bubble-row ${item.senderId === user.id ? "owner" : ""}`} key={item.messageId}><div className="chat-bubble"><small>{new Date(item.createdAt).toLocaleString("ko-KR")}</small><p>{item.content}</p></div></div>)}</div>{error && <p className="form-message">{error}</p>}<form className="chat-form" onSubmit={submit}><input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="문의 내용을 입력해주세요" /><button>전송</button></form></section>;
}
