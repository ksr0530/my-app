import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams; const userId = params.get("userId"); const role = params.get("role");
  if (!userId) return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || (role === "admin" ? user.role !== "ADMIN" : user.role !== "OWNER" || user.ownerApprovalStatus !== "APPROVED")) return NextResponse.json({ message: "상담 권한이 없습니다." }, { status: 403 });
  const where = role === "admin" ? {} : { ownerId: userId };
  const rows = await prisma.adminConversation.findMany({ where, include: { owner: { select: { id: true, name: true, email: true } }, messages: { orderBy: { createdAt: "desc" }, take: 1 } }, orderBy: { updatedAt: "desc" } });
  return NextResponse.json(rows);
}
export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { senderId?: string; ownerId?: string; content?: string } | null;
  if (!body?.senderId || !body.content?.trim()) return NextResponse.json({ message: "메시지를 입력해주세요." }, { status: 400 });
  const sender = await prisma.user.findUnique({ where: { id: body.senderId } });
  if (!sender || (sender.role !== "ADMIN" && (sender.role !== "OWNER" || sender.ownerApprovalStatus !== "APPROVED"))) return NextResponse.json({ message: "상담 권한이 없습니다." }, { status: 403 });
  const ownerId = sender.role === "OWNER" ? sender.id : body.ownerId;
  if (!ownerId) return NextResponse.json({ message: "상담할 사장님을 선택해주세요." }, { status: 400 });
  const owner = await prisma.user.findUnique({ where: { id: ownerId } });
  if (!owner || owner.role !== "OWNER" || owner.ownerApprovalStatus !== "APPROVED") return NextResponse.json({ message: "승인된 사장님 계정만 상담할 수 있습니다." }, { status: 400 });
  const conversation = await prisma.adminConversation.upsert({ where: { ownerId }, update: {}, create: { ownerId, adminId: sender.role === "ADMIN" ? sender.id : (await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } })).id } });
  const message = await prisma.supportMessage.create({ data: { conversationId: conversation.conversationId, senderId: sender.id, content: body.content.trim() } });
  return NextResponse.json({ conversation, message }, { status: 201 });
}
