# UX and information architecture

## Routes (proposed)
| Route | Purpose |
|---|---|
| / | 랜딩, 3개 관점, 2027 캠페인 |
| /explore | 단계별 출생 정보 입력 |
| /report | 종합 리포트 및 Intersection |
| /report/saju | 사주 상세 |
| /report/astrology | 출생 차트 상세 |
| /report/personality | MBTI 상세 |
| /report/year-ahead | 연도별 테마 |
| /about | 해석 체계 및 한계, 개인정보 안내 |

후속: /connection, /oracle. 개인정보를 URL에 넣지 않는다.

## Landing hierarchy
Header → Hero(Discover the universe within you.) → Three perspectives → Intersection 미리보기 → 2027 special edition → 방법론 및 한계 → Footer. 메인 CTA는 /explore. 가상 예시는 명시한다.

## Input flow
출생 시간만 모름을 허용한다. 관심 분야는 선택이고 나머지는 필수다.

1. 생년월일, 양력/음력, 음력 윤달 여부.
2. 출생 시간(모름 가능), 출생 도시, 시간대 확인.
3. MBTI, 관심 분야(선택).
4. 입력 요약 및 데이터 사용 안내, 외부 해석 요청 동의.
이전 단계로 이동해도 입력 유지. 출생 시간을 모르면 12:00을 기본 시간으로 계산하고, 시간에 의존하는 결과에는 '기본 시간 가정'을 표시한다. 정확하지 않은 시간은 확정값으로 취급하지 않는다. 도시 검색 실패 시 시간대/좌표를 확인하거나 계산 보류.

## Report hierarchy
프로필 요약 → 3개 독립 결과 → 교차 해석 → 주제별 성찰 → 2027 테마 → 입력 수정/삭제. 각 주장에 근거 출처를 표시한다.

## States
- No profile: 입력 CTA.
- Calculating: 계산 진행, 중복 제출 방지.
- Partial: 가능한 결과만 표시, 누락 필드 설명.
- Interpretation unavailable: 계산 결과 유지, 재시도.
- Stale: 입력 수정 시 이전 리포트 무효화.
- Demo: 가상 예시 화면(`/report`)에 표시한다. 실제 입력의 계산 결과 화면에는 표시하지 않는다.

## Acceptance
모바일/키보드로 전체 흐름 완료 가능. 새로고침 후 저장 정책대로 복원. 삭제하면 로컬 정보 제거. 외부 전송 동의 없이 LLM 호출 금지.

## 구현 기록 (2026-12-20, Phase 0)
- `/explore`는 4단계 입력 폼이다(2026-12-20). 입력은 전송하지 않고, 마지막 단계의 '이 브라우저에 저장하기'를 켰을 때만 localStorage(`innerverse:birth`, schemaVersion 1)에 둔다. 저장된 값이 있으면 첫 단계에서 불러오기·삭제를 보여 주고, 체크를 풀어도 삭제된다. 리포트는 저장하지 않는다. 
- 관심 분야(선택)는 선택지가 정해지지 않아 아직 묻지 않는다.
- `/report`는 가상 리포트다. `?example=b`는 출생 시간을 모르는 예시이며 개인정보를 담지 않는다.
- **실제 계산 결과(2026-12-21):** `/explore`의 확인 단계에서 '결과 보기'를 누르면 같은 화면에 사주, 서양 점성술, MBTI 값을 보여 준다. 출생 정보를 URL에 넣을 수 없고 저장하지 않은 사용자는 화면 이동 뒤 상태가 없어서 별도 경로를 만들지 않았다. 제안한 `/report/saju`, `/report/astrology`, `/report/personality`는 만들지 않았고 `/report`는 가상 예시로 남는다. 대안: 경로 분리. 영향: 상세 화면이 필요해지면 저장 정책부터 다시 정한다.
- 결과 화면은 계산한 값, 기본 시간 가정, '대략의 시간 기준'(시주·상승궁·중천), 경고만 보여 준다. 해석 문장과 종합 답은 아직 없다(Phase 2). 두 계산기는 결과 단계에서 불러오고, 하나가 실패해도 나머지는 보여 준다. 입력을 고치면 다시 계산한다.
- 상세 경로 `/report/*`는 아직 없다.
- `/report/personality`의 시스템 ID는 `mbti`다.
