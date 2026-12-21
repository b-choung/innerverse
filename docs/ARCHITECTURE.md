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
