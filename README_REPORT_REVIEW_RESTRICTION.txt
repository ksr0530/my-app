쩝쩝대 신고 처리·리뷰 이용제한 수정 파일

이 ZIP은 전체 프로젝트가 아니라 신고 처리와 리뷰 이용제한에 필요한 파일만 포함합니다.
AI 추천, AI 리뷰 요약, Gemini 관련 파일은 포함하지 않았습니다.

기존 동기 최신 프로젝트에 ZIP 전체를 통째로 덮어쓰지 말고, 아래 경로만 선택적으로 복사하세요.

- prisma/schema.prisma
- app/admin/reports/page.tsx
- app/api/admin/reports/[reportId]/route.ts
- app/api/reviews/route.ts
- app/api/reviews/restriction/route.ts
- components/ReviewComposer.tsx

schema.prisma의 Community.openAt 필드는 기존 DB의 openAt 값 보존을 위해 유지되어 있습니다.

적용 후 로컬 프로젝트에서 실행:

npx prisma generate
npx prisma db push
npx tsc --noEmit

데이터 삭제 경고가 나오면 y를 누르지 말고 중단하세요.
이번 기능에 필요한 DB 변경은 User의 reviewRestrictedUntil, reviewRestrictionDays 필드입니다.
