const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const applicationId = process.argv[2] && process.argv[2] !== "-" ? process.argv[2] : undefined;
  const postId = process.argv[3];

  if (applicationId) {
    await prisma.ownerApplication.deleteMany({ where: { applicationId } });
    console.log(`가입 신청 삭제 완료: ${applicationId}`);
  }

  if (postId) {
    const result = await prisma.community.updateMany({ where: { postId }, data: { deletedAt: new Date() } });
    console.log(result.count ? `커뮤니티 글 숨김 완료: ${postId}` : `커뮤니티 글을 찾지 못했습니다: ${postId}`);
  }

  const migrated = await prisma.community.updateMany({ where: { category: "디저트", deletedAt: null }, data: { category: "기타" } });
  if (migrated.count) console.log(`기존 디저트 게시글 ${migrated.count}개를 기타로 이동했습니다.`);

  if (!applicationId && !postId) {
    console.log("사용법: node scripts/cleanup-demo-data.js <가입신청ID> <커뮤니티글ID>");
    console.log("예시: node scripts/cleanup-demo-data.js owner-application-pending post-006");
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
