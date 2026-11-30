import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
export async function GET(request: Request, { params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await params; const userId = new URL(request.url).searchParams.get("userId");
  const conversation = await prisma.adminConversation.findUnique({ where: { conversationId }, include: { owner: true, messages: { include: { sender: { select: { id: true, role: true } } }, orderBy: { createdAt: "asc" } } } });
  if (!conversation) return NextResponse.json({ message: "상담방을 찾을 수 없습니다." }, { status: 404 });
  if (!userId || (userId !== conversation.ownerId && userId !== conversation.adminId)) return NextResponse.json({ message: "상담방 접근 권한이 없습니다." }, { status: 403 });
  return NextResponse.json(conversation);
}
export async function POST(request: Request, { params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await params; const body = await request.json().catch(() => null) as { senderId?: string; content?: string } | null;
  if (!body?.senderId || !body.content?.trim()) return NextResponse.json({ message: "메시지를 입력해주세요." }, { status: 400 });
  const conversation = await prisma.adminConversation.findUnique({ where: { conversationId } });
  if (!conversation || (body.senderId !== conversation.ownerId && body.senderId !== conversation.adminId)) return NextResponse.json({ message: "상담방 접근 권한이 없습니다." }, { status: 403 });
  const message = await prisma.supportMessage.create({ data: { conversationId, senderId: body.senderId, content: body.content.trim() } });
  return NextResponse.json(message, { status: 201 });
}
