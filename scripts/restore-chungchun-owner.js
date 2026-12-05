const fs = require("node:fs");
for (const envFile of [".env.local", ".env"]) {
  try {
    const text = fs.readFileSync(envFile, "utf8");
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*DATABASE_URL\s*=\s*(.+?)\s*$/);
      if (match && !process.env.DATABASE_URL) process.env.DATABASE_URL = match[1].replace(/^['"]|['"]$/g, "");
    }
  } catch { /* 환경 파일이 없으면 기존 환경변수 사용 */ }
}
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const status = String(process.argv[2] || "PENDING").toUpperCase() === "APPROVED" ? "APPROVED" : "PENDING";
  const user = await prisma.user.findUnique({ where: { id: "demo-owner" } });
  if (!user) throw new Error("demo-owner 계정을 찾을 수 없습니다.");

  await prisma.user.update({ where: { id: "demo-owner" }, data: { name: "청춘치킨 사장님", email: "owner@jjupjjupdae.test" } });
  const application = await prisma.ownerApplication.upsert({
    where: { applicationId: "owner-application-approved" },
    update: { userId: "demo-owner", restaurantName: "청춘 치킨", businessNumber: "234-56-78901", reason: "식당 사장님 가입 요청", status, reviewedAt: status === "APPROVED" ? new Date() : null, rejectReason: null },
    create: { applicationId: "owner-application-approved", userId: "demo-owner", restaurantName: "청춘 치킨", businessNumber: "234-56-78901", reason: "식당 사장님 가입 요청", status, reviewedAt: status === "APPROVED" ? new Date() : null },
  });
  await prisma.user.update({ where: { id: "demo-owner" }, data: { role: status === "APPROVED" ? "OWNER" : "USER", ownerApprovalStatus: status } });
  await prisma.restaurant.updateMany({ where: { ownerId: "demo-owner" }, data: { ownerId: null } });
  await prisma.restaurant.updateMany({ where: { restaurantId: "restaurant-007" }, data: { ownerId: status === "APPROVED" ? "demo-owner" : null } });
  console.log(`청춘치킨 가입신청 복구 완료: ${application.applicationId} (${status === "PENDING" ? "대기" : "승인"})`);
}

main().catch((error) => { console.error("복구 실패:", error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
