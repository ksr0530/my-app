필요 파일만 포함한 신고·알림·커뮤니티 제한 기능 ZIP입니다.

포함하지 않은 것:
- AI 관련 파일
- app/globals.css
- 사진·리뷰 파일
- 홈 화면 파일

복사할 파일:
- prisma/schema.prisma
- app/api/admin/reports/[reportId]/route.ts
- app/api/community/route.ts
- app/api/community/[postId]/comments/route.ts
- app/api/community/restriction/route.ts
- app/api/notifications/route.ts
- app/api/notifications/[notificationId]/route.ts
- components/NotificationGate.tsx
- components/AppShell.tsx
- components/CommunityBoard.tsx
- components/CommunityComposer.tsx

적용 후 VS Code 터미널에서 실행:
npx prisma generate
npx prisma db push
npx tsc --noEmit

알림·제한 팝업의 디자인을 적용하려면 기존 app/globals.css를 덮어쓰지 말고, 아래 CSS를 기존 파일 맨 아래에 직접 추가하세요.
