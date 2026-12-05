[중요] 이 폴더의 내용물을 프로젝트 루트에 덮어쓰세요.

기타 입력창:
- components/ActionModals.tsx
- 기타를 선택하면 textarea가 나타납니다.
- 기타 상세 사유만 Report.detail에 저장됩니다.

기존 DB의 신고용 예시 리뷰/신고 데이터 갱신:
- DB 초기화 없이 아래 명령만 실행하세요.
  node scripts/update-report-demo.js

주의:
- npm run db:seed는 실행하지 않아도 됩니다.
- 반드시 덮어쓰기 후 개발 서버를 재시작하세요.
  taskkill /F /IM node.exe
  npm run dev
