const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const naturalSpamPost = "이번 주말 부천역 근처에서 배달을 함께 주문할 분을 모집합니다. 인원이 모이면 배달비와 할인 혜택을 나눌 수 있어요.";
  const naturalCommunityPost = "부천역 근처에서 배달 주문하실 분을 찾습니다. 세 명이 모이면 배달비를 아낄 수 있고, 주문 시 할인코드도 함께 나눠드려요.";

  await prisma.review.updateMany({
    where: { content: { contains: "맛있어요 맛있어요 맛있어요 맛있어요" } },
    data: { content: "맛은 괜찮았지만 실제로 먹어 본 메뉴와 달라서 아쉬웠어요." },
  });
  await prisma.review.updateMany({
    where: { reviewId: "review-report-false" },
    data: { content: "방문했는데 음식에서 이물질이 나왔어요." },
  });
  await prisma.review.updateMany({
    where: { reviewId: "review-report-duplicate" },
    data: { content: "최고예요. 최고예요. 최고예요." },
  });
  await prisma.community.updateMany({
    where: { content: { contains: "외부 오픈채팅방" } },
    data: { content: naturalCommunityPost },
  });
  await prisma.community.updateMany({
    where: { postId: "post-report-spam" },
    data: { content: naturalSpamPost },
  });
  await prisma.report.updateMany({
    where: { reason: { not: "기타" } },
    data: { detail: null },
  });
  await prisma.report.updateMany({
    where: { reportId: "report-demo-review-duplicate" },
    data: { reason: "기타", detail: "같은 내용이 반복되어 보여요." },
  });
  const invalidAdReports = await prisma.report.findMany({
    where: { reason: "광고·홍보성 글", targetType: "REVIEW" },
    include: { review: true },
  });
  for (const report of invalidAdReports) {
    if (report.review?.content === "신선하고 소스 선택지가 많아서 좋습니다.") {
      await prisma.report.delete({ where: { reportId: report.reportId } });
    }
  }
  console.log("신고용 리뷰·게시글 원문과 신고 상세 사유를 갱신했습니다.");
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
