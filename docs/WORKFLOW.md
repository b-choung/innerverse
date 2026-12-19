# Claude Code collaboration workflow

## Before implementation
CLAUDE.md와 관련 docs를 읽는다. git status, 기존 구조, package.json, 설정을 확인한다. 요구사항과 불확실성을 요약하고 변경 파일, 작업 순서, 테스트 계획을 제안한다. 조사와 구현을 분리한다. 승인 전 의존성 설치, 대규모 변경, 외부 전송 금지.

## Commit-sized work
한 작업은 하나의 목적. 예: chore: initialize design tokens / feat: build landing hero / feat: add demo report. 관련 없는 리팩터링을 섞지 않는다. 사용자가 승인하지 않은 커밋·푸시·배포 금지. 기존 변경을 덮어쓰거나 reset하지 않는다.

## Review checklist
- 요구사항과 docs 일치
- UI 토큰, 반응형, 키보드 접근, reduced motion
- 계산과 해석 분리, 근거 참조, 누락값 처리
- 개인정보/비밀키/로그 확인
- lint/typecheck/test/build 중 실제 존재하는 명령 실행
- 실행하지 못한 검증과 이유 보고

## Decision log
중요 결정은 해당 문서에 날짜, 선택, 대안, 이유, 영향 기록. 미결정 사항은 proposed로 유지. 문서 변경이 필요한 경우 구현과 함께 검토 요청.

## End-of-task report
완료 내용, 변경 파일, 실행한 검증과 결과, 미해결 사항, 다음 작업 후보를 짧게 정리한다. 테스트하지 않은 것을 성공으로 보고하지 않는다.

## Initial request template
CLAUDE.md 및 관련 docs를 읽고 현재 저장소를 조사해 줘. roadmap Phase 0의 구현 계획을 작성하되 아직 코드 수정이나 패키지 설치는 하지 마. 기존 구조, 디자인 시스템 적용 방식, 가상 데이터 구조, 변경 파일 목록, 커밋 단위 작업 순서, 검증 계획, 결정이 필요한 사항을 알려 줘. 내가 승인하면 첫 작업부터 진행해 줘.
