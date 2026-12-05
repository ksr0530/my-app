/* eslint-disable @typescript-eslint/no-require-imports */
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const users = [
  {
    id: "demo-user",
    name: "홍길동",
    email: "demo@jjupjjupdae.test",
    password: "demo1234",
    university: "부천대학교",
    isStudentVerified: true,
  },
  {
    id: "user-sarang",
    name: "김사랑",
    email: "sarang@jjupjjupdae.test",
    password: "demo1234",
    university: "우리대학교",
    isStudentVerified: true,
  },
  {
    id: "user-hyemin",
    name: "이혜민",
    email: "hyemin@jjupjjupdae.test",
    password: "demo1234",
    university: "우리대학교",
    isStudentVerified: true,
  },
  {
    id: "user-minjun",
    name: "박민준",
    email: "minjun@jjupjjupdae.test",
    password: "demo1234",
    university: "우리대학교",
    isStudentVerified: true,
  },
  {
    id: "user-seoyeon",
    name: "최서연",
    email: "seoyeon@jjupjjupdae.test",
    password: "demo1234",
    university: "우리대학교",
    isStudentVerified: false,
  },
  {
    id: "user-junho",
    name: "정준호",
    email: "junho@jjupjjupdae.test",
    password: "demo1234",
    university: "우리대학교",
    isStudentVerified: true,
  },
  { id: "demo-owner", name: "청춘치킨 사장님", email: "owner@jjupjjupdae.test", password: "demo1234", university: "사업자", role: "OWNER", ownerApprovalStatus: "APPROVED" },
  { id: "owner-pending", name: "캠퍼스김밥 사장님", email: "pending-owner@jjupjjupdae.test", password: "demo1234", university: "사업자", role: "OWNER", ownerApprovalStatus: "PENDING" },
  { id: "owner-rejected", name: "마루덮밥 사장님", email: "rejected-owner@jjupjjupdae.test", password: "demo1234", university: "사업자", role: "OWNER", ownerApprovalStatus: "APPROVED" },
];

const restaurants = [
  { restaurantId: "restaurant-001", name: "학생식당 오늘한끼", description: "음식점 > 한식", addressName: "경기도 부천시 원미구 심곡동 424", roadAddress: "경기도 부천시 원미구 신흥로56번길 25", latitude: 37.4889, longitude: 126.7828, avgRating: 4.5 },
  { restaurantId: "restaurant-002", name: "캠퍼스 김밥", description: "음식점 > 분식", addressName: "경기도 부천시 원미구 심곡동 175-9", roadAddress: "경기도 부천시 원미구 부천로198번길 18", latitude: 37.4893, longitude: 126.7838, avgRating: 4.0 },
  { restaurantId: "restaurant-003", name: "골목 즉석떡볶이", description: "음식점 > 분식", addressName: "경기도 부천시 원미구 심곡동 170-7", roadAddress: "경기도 부천시 원미구 부천로167번길 17", latitude: 37.4879, longitude: 126.7845, avgRating: 4.5 },
  { restaurantId: "restaurant-004", name: "소담 국수집", description: "음식점 > 한식", addressName: "경기도 부천시 원미구 심곡동 176-2", roadAddress: "경기도 부천시 원미구 부일로237번길 23", latitude: 37.4876, longitude: 126.7819, avgRating: 4.0 },
  { restaurantId: "restaurant-005", name: "마루 덮밥", description: "음식점 > 한식", addressName: "경기도 부천시 원미구 심곡동 176-8", roadAddress: "경기도 부천시 원미구 부천로3번길 41", latitude: 37.4897, longitude: 126.7818, avgRating: 4.5 },
  { restaurantId: "restaurant-006", name: "우리동네 카페", description: "음식점 > 기타", addressName: "경기도 부천시 원미구 심곡동 176-11", roadAddress: "경기도 부천시 원미구 부일로251번길 49", latitude: 37.4869, longitude: 126.7832, avgRating: 4.0 },
  { restaurantId: "restaurant-007", name: "청춘 치킨", description: "음식점 > 패스트푸드", addressName: "경기도 부천시 원미구 심곡동 176-14", roadAddress: "경기도 부천시 원미구 신흥로59번길 61", latitude: 37.4901, longitude: 126.7841, avgRating: 4.5 },
  { restaurantId: "restaurant-008", name: "정든 부대찌개", description: "음식점 > 한식", addressName: "경기도 부천시 원미구 심곡동 176-16", roadAddress: "경기도 부천시 원미구 부천로198번길 18", latitude: 37.4867, longitude: 126.7809, avgRating: 4.0 },
  { restaurantId: "restaurant-009", name: "한입 샐러드", description: "음식점 > 기타", addressName: "경기도 부천시 원미구 심곡동 176-19", roadAddress: "경기도 부천시 원미구 부천로3번길 41", latitude: 37.4890, longitude: 126.7850, avgRating: 5.0 },
  { restaurantId: "restaurant-010", name: "학생회관 석식당", description: "음식점 > 한식", addressName: "경기도 부천시 원미구 심곡동 424", roadAddress: "경기도 부천시 원미구 신흥로56번길 25", latitude: 37.4882, longitude: 126.7854, avgRating: 4.0 },
];

const restaurantMeta = {
  "restaurant-001": { category: "한식", suitableFor: "1,2,4,6" },
  "restaurant-002": { category: "분식", suitableFor: "1,2" },
  "restaurant-003": { category: "분식", suitableFor: "2,4,6" },
  "restaurant-004": { category: "한식", suitableFor: "1,2,4" },
  "restaurant-005": { category: "한식", suitableFor: "1,2" },
  "restaurant-006": { category: "기타", suitableFor: "1,2,4" },
  "restaurant-007": { category: "패스트푸드", suitableFor: "2,4,6" },
  "restaurant-008": { category: "한식", suitableFor: "2,4,6" },
  "restaurant-009": { category: "기타", suitableFor: "1,2" },
  "restaurant-010": { category: "한식", suitableFor: "1,2,4,6" },
};

const reviews = [
  ["review-003", "user-minjun", "restaurant-002", "방문하지 않고 작성한 허위 리뷰입니다.", 1, "2026-10-07"],
  ["review-004", "user-seoyeon", "restaurant-002", "참치김밥이 맛있어요. 포장도 빨라요.", 4, "2026-10-08"],
  ["review-005", "user-junho", "restaurant-003", "맵기는 하지만 튀김과 같이 먹으면 딱 좋아요.", 5, "2026-10-08"],
  ["review-006", "user-sarang", "restaurant-004", "국물이 깔끔하고 양이 넉넉합니다.", 4, "2026-10-09"],
  ["review-007", "user-hyemin", "restaurant-005", "제육덮밥 양이 많아서 든든하게 먹었어요.", 5, "2026-10-09"],
  ["review-008", "user-minjun", "restaurant-005", "키오스크 주문이라 점심에도 편합니다.", 4, "2026-10-10"],
  ["review-009", "user-seoyeon", "restaurant-006", "콘센트가 많고 조용해서 공부하기 좋아요.", 4, "2026-10-10"],
  ["review-010", "user-junho", "restaurant-007", "치킨이 바삭하고 배달이 빨랐어요.", 5, "2026-10-11"],
  ["review-011", "user-sarang", "restaurant-008", "여럿이 먹기 좋고 사리가 다양해요.", 4, "2026-10-11"],
  ["review-012", "user-hyemin", "restaurant-009", "신선하고 소스 선택지가 많아서 좋습니다.", 5, "2026-10-12"],
  ["review-013", "user-minjun", "restaurant-010", "수업 끝나고 먹기 좋은 든든한 석식 메뉴예요.", 4, "2026-10-12"],
  ["review-014", "user-junho", "restaurant-003", "친구들과 나눠 먹기 좋은 메뉴예요.", 4, "2026-10-13"],
  ["review-015", "user-sarang", "restaurant-007", "배달메이트를 구해서 배달비를 아꼈어요.", 4, "2026-10-13"],
  ["review-report-false", "user-minjun", "restaurant-002", "직접 먹어보지는 않았지만 이 가게 음식은 전부 상한 재료를 쓴다고 들었습니다.", 1, "2026-10-14"],
  ["review-report-duplicate", "user-seoyeon", "restaurant-005", "별점만 남기고 내용은 비워 둔 리뷰를 짧은 시간에 여러 번 올렸습니다.", 1, "2026-10-15"],
];

const reportExamples = [
  { reportId: "report-demo-review-false", reporterId: "user-sarang", targetType: "REVIEW", reviewId: "review-report-false", reason: "허위 리뷰", detail: "직접 방문하지 않았다고 밝히면서 확인되지 않은 사실을 단정한 리뷰입니다.", status: "PENDING" },
  { reportId: "report-demo-review-duplicate", reporterId: "user-hyemin", targetType: "REVIEW", reviewId: "review-report-duplicate", reason: "도배 리뷰", detail: "내용 없이 별점만 반복해서 등록한 도배성 리뷰입니다.", status: "PENDING" },
  { reportId: "report-demo-comment", reporterId: "user-seoyeon", targetType: "COMMENT", commentId: "comment-report-demo", reason: "욕설·비방", detail: "다른 이용자를 향해 비속어와 모욕적인 표현을 사용한 댓글입니다.", status: "PENDING" },
  { reportId: "report-demo-done", reporterId: "user-hyemin", targetType: "COMMUNITY", postId: "post-report-abuse", reason: "욕설·비방", detail: "게시글의 모욕적 표현 신고를 처리한 완료 사례입니다.", status: "RESOLVED", action: "주의 안내만 전송", processedAt: new Date("2026-10-25") },
  { reportId: "report-demo-spam-post", reporterId: "demo-user", targetType: "COMMUNITY", postId: "post-report-spam", reason: "광고·홍보성 글", detail: "반복적인 구매 유도와 외부 판매 링크가 포함된 게시글입니다.", status: "PENDING" },
  { reportId: "report-demo-abuse-post", reporterId: "user-sarang", targetType: "COMMUNITY", postId: "post-report-personal", reason: "욕설·비방", detail: "특정 이용자를 지목해 비난하고 모욕하는 표현이 포함된 게시글입니다.", status: "PENDING" },
  { reportId: "report-demo-false-post", reporterId: "user-hyemin", targetType: "COMMUNITY", postId: "post-report-false", reason: "허위 정보", detail: "확인되지 않은 식당 폐업 사실을 단정적으로 퍼뜨린 게시글입니다.", status: "PENDING" },
];
const ownerApplications = [
  { applicationId: "owner-application-pending", userId: "owner-pending", restaurantName: "캠퍼스 김밥", businessNumber: "123-45-67890", reason: "식당 사장님 가입 승인 요청", status: "PENDING" },
  { applicationId: "owner-application-approved", userId: "demo-owner", restaurantName: "청춘 치킨", businessNumber: "234-56-78901", reason: "승인 완료 예시", status: "APPROVED", reviewedAt: new Date("2026-10-26") },
  { applicationId: "owner-application-approved-maru", userId: "owner-rejected", restaurantName: "마루 덮밥", businessNumber: "345-67-89012", reason: "가입 승인 완료", status: "APPROVED", reviewedAt: new Date("2026-10-26") },
];
const communities = [
  ["post-001", "user-sarang", "오늘 점심 청춘 치킨 같이 시켜요!", 4, 2, false],
  ["post-002", "user-hyemin", "마루 덮밥 배달메이트 구합니다", 3, 1, false],
  ["post-003", "user-minjun", "오늘 저녁 정든 부대찌개 드실 분", 5, 3, false],
  ["post-004", "user-seoyeon", "최소주문금액 맞춰서 같이 주문해요", 4, 4, true],
  ["post-005", "user-junho", "오늘 저녁 학생회관 석식 같이 먹을 사람", 4, 2, false],
  ["post-006", "user-seoyeon", "[홍보] 부천역 배달 할인코드 공동구매", 4, 1, false, "외부 오픈채팅방 https://open.kakao.com/o/example 로 들어오면 특정 업체 배달 5,000원 할인코드를 드립니다. 선착순 홍보 이벤트예요."],
  ["post-report-abuse", "user-minjun", "정든 부대찌개 모집 글", 4, 1, false, "참여하지 않을 거면 댓글 달지 마세요. 쓸데없이 참견하는 사람은 진짜 꺼져."],
  ["post-report-spam", "user-seoyeon", "이번 주말 특별 할인 공동구매", 4, 1, false, "지금 주문하면 무조건 이득입니다. 아래 외부 판매 링크에서 결제하고 친구 세 명에게도 이 글을 공유해주세요. https://example.com/promo"],
  ["post-report-personal", "user-minjun", "배달메이트 구합니다", 4, 1, false, "김사랑님은 여기서 계속 민폐만 끼치네요. 아무것도 모르면서 나서지 말고 이 커뮤니티에서 나가세요."],
  ["post-report-false", "user-junho", "학생식당 오늘한끼 폐업했대요", 4, 1, false, "학생식당 오늘한끼가 이번 달에 폐업한다는 이야기를 들었습니다. 확인되지 않은 내용이지만 주변에도 꼭 알려주세요."],
];

async function main() {
  await prisma.review.deleteMany({ where: { restaurantId: "restaurant-001" } });
  await prisma.community.deleteMany({ where: { title: "dd" } });
  for (const user of users) await prisma.user.upsert({ where: { id: user.id }, update: user, create: user });
  for (const restaurant of restaurants.map((item) => ({ ...item, ...restaurantMeta[item.restaurantId] }))) await prisma.restaurant.upsert({ where: { restaurantId: restaurant.restaurantId }, update: restaurant, create: restaurant });
  for (const [reviewId, userId, restaurantId, content, rating, createdAt] of reviews) await prisma.review.upsert({ where: { reviewId }, update: { userId, restaurantId, content, rating, createdAt: new Date(createdAt) }, create: { reviewId, userId, restaurantId, content, rating, createdAt: new Date(createdAt) } });
  for (const [postId, userId, title, targetCount, currentCount, isClosed, content] of communities) await prisma.community.upsert({ where: { postId }, update: { userId, title, content, targetCount, currentCount, isClosed }, create: { postId, userId, title, content, targetCount, currentCount, isClosed } });
  await prisma.communityComment.upsert({ where: { commentId: "comment-report-demo" }, update: { postId: "post-report-abuse", userId: "user-minjun", content: "이런 것도 못 하냐? 진짜 멍청하네, 꺼져." }, create: { commentId: "comment-report-demo", postId: "post-report-abuse", userId: "user-minjun", content: "이런 것도 못 하냐? 진짜 멍청하네, 꺼져." } });
  for (const report of reportExamples) await prisma.report.upsert({ where: { reportId: report.reportId }, update: report, create: report });
  for (const application of ownerApplications) await prisma.ownerApplication.upsert({ where: { applicationId: application.applicationId }, update: application, create: application });
  await prisma.restaurant.update({ where: { restaurantId: "restaurant-007" }, data: { ownerId: "demo-owner" } });
  console.log(`Seed completed: ${users.length} users, ${restaurants.length} restaurants, ${reviews.length} reviews, ${communities.length} community posts`);
}

main().catch((error) => { console.error("Seed failed:", error); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect(); });
