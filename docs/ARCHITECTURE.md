# Technical architecture

## Proposed stack
Next.js App Router, TypeScript strict, Tailwind CSS, shadcn/ui, SVG, 필요 시 Framer Motion. 기존 저장소 버전을 우선 확인하고 신규 설치는 호환성을 검토한다. LLM은 Claude API 후보이며 모델 ID는 설정으로 관리한다. 사주/점성술 라이브러리는 아직 미선정이다.

## Structure
```text
src/
  app/                 # routes, server handlers
  components/ui/       # shared primitives
  features/profile/    # form, local persistence
  features/saju/       # engine adapter, presentation
  features/astrology/
  features/personality/
  features/report/
  lib/domain/          # schemas, shared types
  lib/interpretation/  # server-only prompt and validation
  lib/storage/         # versioned storage
  styles/              # design tokens
  fixtures/            # synthetic examples
```

## Data flow
Input → validate/normalize → deterministic adapters → canonical profile → optional server LLM → validate report → render. UI에서 계산 공식을 중복 구현하지 않는다. 각 adapter는 독립 테스트 가능해야 한다.

## Boundaries
서버 컴포넌트 기본, 입력·차트 조작만 client. API 키는 서버 전용 환경 변수, NEXT_PUBLIC 금지. LLM 요청은 서버에서 스키마 검증, 크기 제한, timeout, rate limit 적용. MVP는 계정/DB 없음. 외부 계산이 필요한 라이브러리는 별도 검토 후 결정한다.

## Storage and privacy
localStorage는 opt-in 저장, schemaVersion 포함. 원본 출생 정보와 리포트 분리. 브라우저 저장은 암호화된 비밀 저장소가 아님을 안내한다. 외부 요청에는 가능하면 파생된 결과만 전송하고 생년월일/정확한 출생 위치는 제외한다. 서버 로그·분석 도구에 입력값 기록 금지. 공급자 데이터 보존 정책은 공개 전 확인한다.

## Quality
공통 UI는 shadcn 기반, 단일 컴포넌트 200줄 이내를 기본 목표로 하되 응집도를 해치는 분리는 피한다. 타입 단언과 any 남용 금지. 테스트: 단위(계산/스키마), 통합(API/저장), E2E(입력/결과/오류), 접근성. 실제 명령은 package.json 확인 후 실행한다.

## Library evaluation gate
만세력: 절기, 음력/윤달, 일주 경계, 시간대 지원. 점성술: ephemeris 정확성, 하우스, 라이선스, 배포 환경. Swiss Ephemeris는 라이선스 조건을 검토하기 전 채택하지 않는다. 신뢰할 수 있는 기준 데이터와 비교하고 차이를 기록한다.

## 구현 기록 (2026-12-20, Phase 0)
- **버전:** Next.js 16.5.3, React 19.3.1, TypeScript 5.9.3, Tailwind CSS 4.3.5, ESLint 9.39.5, pnpm 10. TypeScript 7과 ESLint 10은 린트 플러그인이 지원하지 않아 제외했다. ESLint 9는 지원이 종료되어 플러그인이 10을 지원하면 올린다.
- **클래스 병합:** `cn`은 `src/lib/utils.ts`에서 가져온다. 패키지를 직접 import하면 커스텀 글자 크기(`text-section` 등)가 지워진다. shadcn 컴포넌트를 추가하면 import를 바꾼다.
- **모바일 메뉴:** shadcn Sheet 대신 Radix Dialog를 직접 사용한다(추가 아이콘 패키지와 토큰 밖 색상 방지).
- **에이전트 파일:** `next.config.ts`에서 `agentRules`, `experimental.agentUpgrade`를 끈다. 지침은 CLAUDE.md에서 관리한다.
- **가상 데이터:** `src/fixtures/demo/`는 화면 확인용이며 계산 검증용이 아니다. `pnpm check:fixtures`로 근거 참조 규칙을 확인한다.
- **입력 검증:** `src/features/profile/resolve-birth.ts`의 직접 작성한 검증을 쓴다. 테스트는 `pnpm test`(`node:test`).
- **미도입:** 애니메이션 라이브러리.
- **저장:** `src/features/profile/storage.ts`. 입력(BirthInput)만 저장하고 리포트는 입력으로 다시 계산한다. 대안: 리포트도 저장. 이유: 계산이 브라우저에서 즉시 끝나고, 저장하면 방법이 바뀔 때 낡은 값이 남는다.

## Phase 2 조사: LLM·호스팅 (2026-12-24)
조사만 했고 결정은 아직 없다. 아래 '제안'은 사용자 승인 전이다.

### 모델과 비용 (공식 가격 페이지, 2026-12-24 확인)
- `claude-sonnet-5-5`: 입력 $2, 출력 $10 / 100만 토큰. 길이별 구간 없음. `claude-haiku-5-5`: 프롬프트 10만 토큰까지 입력 $0.10, 출력 $0.50(넘으면 $0.50/$2.50). Batch는 50% 할인이지만 즉시 응답이 필요해 쓰지 않는다.
- 추정(가정: 입력 3,000, 출력 1,500 토큰, 실측 전): 종합 답 1회에 Sonnet 약 $0.02(약 30원), Haiku 약 $0.001. 하루 1,000회면 Sonnet 약 $21, Haiku 약 $1. 실제 토큰 수는 7번 작업 뒤 측정해 고친다.
- 제안: 모델 ID는 환경 변수로 두고 Sonnet으로 시작한다. 평가(8번)에서 Haiku가 통과하면 Haiku로 낮춘다.

### 데이터 보존
- 공식 문서: "Conversation content (your prompts and Claude's outputs) is not retained by default." 30일 의무 보존 대상 모델 목록에 Sonnet 5.5와 Haiku 5.5는 없다. 단, 세션이 부정 사용으로 표시되면 최대 2년 보존될 수 있고 이는 ZDR 계약에도 적용된다.
- 확인하지 못함: 상업 약관의 기본 학습 사용 여부. 보존된 데이터는 허가 없이 학습에 쓰지 않는다는 문장만 확인했다. 공개 전 약관 원문과 개인정보 안내 문구를 맞춘다.
- 영향: 사용자 안내에는 "외부 AI에 어떤 값이 전송되는지"와 "공급자가 부정 사용 점검을 위해 일정 기간 보관할 수 있음"을 쓴다.

### 호스팅 (광고 때문에 Vercel Hobby 제외, [ROADMAP](ROADMAP.md) '광고')
| 후보 | 광고·상업 사용 | 서버 기능 |
|---|---|---|
| Cloudflare Workers/Pages 무료 | 가입 약관에 광고·상업 제한 문구 없음(2026-12-14 서비스별 약관 확인) | 하루 요청 10만, 요청당 CPU 10ms. Next.js 지원은 문서에서 확인하지 못함 |
| Netlify 무료 | 웹 약관은 구독 계약을 따른다고만 함. 계약서 PDF를 읽지 못해 미확인 | 월 300 크레딧 한도. Next.js 지원 미확인 |
| Vercel Pro 등 유료 | 상업 사용 허용 | Next.js 기본 지원, 월 비용 발생 |
- 결론: 광고 가능 여부는 어느 쪽도 원문으로 확정하지 못했다. 둘 다 사람이 약관 원문을 확인해야 한다. Cloudflare는 10ms CPU 한도가 SSR에 빠듯할 수 있어 Next.js 동작을 먼저 시험해야 한다.
- 제안: LLM endpoint는 계산 결과 화면과 달리 서버가 필요하므로, 호스팅은 (1) Cloudflare에서 Next.js 시험 배포, 안 되면 (2) 유료 플랜 중 선택한다. 결정 전까지 endpoint는 호스팅에 의존하지 않는 형태(표준 Route Handler)로 만든다.

### 속도·비용 제한 (DB 없음)
- 서버 메모리 카운터는 인스턴스마다 따로라 정확하지 않다. 제안: 요청당 `max_tokens`와 입력 크기 상한을 고정하고, 하루 전체 호출 상한은 공급자 콘솔의 월 사용 한도로 막는다. 코드의 메모리 카운터는 보조로만 둔다.

## LLM endpoint 요구 사항 (2026-12-26 승인)
- 모델 ID는 환경 변수 또는 서버 설정으로만 정하고 서버 allowlist로 제한한다. 클라이언트가 모델을 지정할 수 없다. 특정 모델에 종속되지 않게 만든다.
- endpoint는 호스팅 확정 전까지 표준 Next.js Route Handler로 구현한다.
- 이번 단계에서 반영: 서버 입력 스키마 검증(`validatePayload`), 본문 바이트 상한, 최대 출력 토큰 제한, API timeout, 재시도 횟수 제한, 모델 allowlist, 민감 정보 로그 금지.
- 공개 배포 전에 따로 검증하고 결정: Rate limiting, 봇·자동화 호출 방지, 일일 호출량 또는 비용 상한, 공급자 월 사용 한도의 실제 동작. 서버 메모리 카운터와 공급자 월 한도만으로 비용을 통제하지 않는다. 지금은 DB나 외부 인프라를 추가하지 않는다.
- 호스팅은 Cloudflare를 우선 검토하되 실제 배포 시험으로 Next.js·OpenNext 호환성, Anthropic SDK, 스트리밍, 환경 변수, CPU 제한을 확인한다. 상업적 이용과 광고 약관은 미확정이며 확인되지 않은 내용을 사실로 쓰지 않는다.
- 데이터 보존 정책과 학습 사용 여부는 서로 다른 항목이고 둘 다 공식 약관을 확인하기 전까지 미확정이다.
- 외부 API 전송 데이터의 원칙: 해석에 필요한 정규화된 계산 결과만 보낸다. 계산 결과도 개인과 연결될 수 있어 익명으로 보지 않는다. 자세한 항목은 [INTERPRETATION](INTERPRETATION.md)의 '전송 payload'.
