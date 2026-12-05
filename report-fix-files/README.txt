신고 기능 수정 파일

포함:
- components/ActionModals.tsx
- app/api/reports/route.ts
- app/admin/reports/page.tsx
- prisma/seed.js

수정:
- 기타 선택 시에만 상세 사유 입력창 표시
- 기타 상세 사유만 Report.detail에 저장
- 관리자 카드에는 신고 대상 원문만 표시
- 기타 신고의 직접 입력 상세 사유만 원문 아래 표시
- 신고 제목을 사용자 선택지와 통일

prisma/seed.js는 기존 신고용 예시 데이터를 수정한 파일입니다.
기존 DB 데이터를 자동으로 삭제하거나 seed하지 않았습니다.
