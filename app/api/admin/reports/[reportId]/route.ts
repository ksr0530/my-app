import { NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";

const ACTIONS = new Set([
  "리뷰/게시물 숨김",
  "리뷰/커뮤니티 이용제한 1일",
  "리뷰/커뮤니티 이용제한 7일",
  "주의 안내만 전송",
  "허위신고로 판단 별도 조치 없음",
  "사용자 7일 정지",
]);

type TargetType = "REVIEW" | "COMMUNITY" | "COMMENT";

function targetLabel(targetType: TargetType) {
  return targetType === "REVIEW" ? "리뷰" : "게시글";
}

function targetMessagePart(report: {
  review: { content: string } | null;
  post: { title: string; content: string | null } | null;
  comment: { content: string } | null;
}) {
  const raw = report.post?.title || report.review?.content || report.comment?.content || "신고된 게시물";
  return raw.replace(/\s+/g, " ").trim().slice(0, 60) || "신고된 게시물";
}

export async function PATCH(request: Request, { params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
  const body = await request.json().catch(() => null) as { action?: string } | null;
  const action = body?.action ?? "";
  if (!ACTIONS.has(action)) return NextResponse.json({ message: "신고 처리 방법을 선택해주세요." }, { status: 400 });

  const report = await prisma.report.findUnique({
    where: { reportId },
    include: {
      review: { select: { content: true, userId: true } },
      post: { select: { title: true, content: true, userId: true } },
      comment: { select: { content: true, userId: true } },
    },
  });
  if (!report) return NextResponse.json({ message: "신고 내역을 찾을 수 없습니다." }, { status: 404 });

  const targetType = report.targetType as TargetType;
  const targetUserId = report.review?.userId ?? report.post?.userId ?? report.comment?.userId;
  const subject = targetMessagePart(report);
  const isReview = targetType === "REVIEW";
  const label = targetLabel(targetType);
  const hideTarget = action === "리뷰/게시물 숨김" || action === "리뷰/커뮤니티 이용제한 1일" || action === "리뷰/커뮤니티 이용제한 7일" || action === "사용자 7일 정지";
  const restrictionDays = action === "리뷰/커뮤니티 이용제한 1일" ? 1 : action === "리뷰/커뮤니티 이용제한 7일" || action === "사용자 7일 정지" ? 7 : null;
  const falseReport = action === "허위신고로 판단 별도 조치 없음";

  await prisma.$transaction(async (tx) => {
    if (hideTarget) {
      const now = new Date();
      if (targetType === "REVIEW" && report.reviewId) await tx.review.update({ where: { reviewId: report.reviewId }, data: { deletedAt: now } });
      if (targetType === "COMMUNITY" && report.postId) await tx.community.update({ where: { postId: report.postId }, data: { deletedAt: now } });
      if (targetType === "COMMENT" && report.commentId) await tx.communityComment.update({ where: { commentId: report.commentId }, data: { isHidden: true } });
    }

    if (targetUserId && !falseReport) {
      let message = `${subject} ${label}에 신고가 들어왔습니다. 사용에 각별히 주의해주세요.`;
      if (action === "리뷰/게시물 숨김") message = `${subject} ${label}의 신고로 인해 숨김처리하였습니다. 사용에 각별히 주의해주세요.`;
      if (restrictionDays && action !== "사용자 7일 정지") message = isReview
        ? `다른 사용자가 불편을 느낄 수 있는 리뷰를 작성하셨습니다. 리뷰는 숨김처리하였고 리뷰 작성 이용제한 ${restrictionDays}일입니다.`
        : `다른 사용자가 불편을 느낄 수 있는 게시글을 작성하셨습니다. 게시글은 숨김처리하였고 커뮤니티 이용제한 ${restrictionDays}일입니다.`;
      if (action === "사용자 7일 정지") message = `신고 처리 결과 사용자 7일 정지 조치되었습니다. ${isReview ? "리뷰" : "커뮤니티"} 이용이 제한됩니다.`;

      const until = restrictionDays ? new Date(Date.now() + restrictionDays * 24 * 60 * 60 * 1000) : null;
      if (until && isReview) {
        await tx.user.update({ where: { id: targetUserId }, data: { reviewRestrictedUntil: until, reviewRestrictionDays: restrictionDays, ...(action === "사용자 7일 정지" ? { communityRestrictedUntil: until, communityRestrictionDays: restrictionDays } : {}) } });
      } else if (until) {
        await tx.user.update({ where: { id: targetUserId }, data: { communityRestrictedUntil: until, communityRestrictionDays: restrictionDays, ...(action === "사용자 7일 정지" ? { reviewRestrictedUntil: until, reviewRestrictionDays: restrictionDays } : {}) } });
      }
      await tx.userNotification.create({ data: { userId: targetUserId, message } });
    }

    await tx.report.update({ where: { reportId }, data: { status: "RESOLVED", action, processedAt: new Date() } });
  });

  return NextResponse.json({ ok: true, reportId, action, targetUserId: targetUserId ?? null });
}
