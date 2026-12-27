# Innerverse — Project Guide

## Overview
Innerverse는 사주, 서양 점성술, MBTI라는 서로 다른 해석 체계를 통해 자신을 탐구하는 한국어 우선 웹 서비스다. 단순 운세 나열이 아니라 공통점, 차이점, 해석의 한계를 함께 보여 준다.

- Brand: innerverse
- Tagline: The universe within you.
- Concept: Modern Mysticism
- Initial campaign: The Year Ahead — 2027
- Status: 초기 설계. 아래 기술 선택과 일정은 제안이며 구현 완료를 뜻하지 않는다.

## Non-negotiable rules
1. 계산 엔진과 LLM 해석을 분리한다. 계산하지 않은 값을 생성하거나 추정하지 않는다.
2. 사주와 점성술은 상징적 해석이며 과학적으로 검증된 예측이 아니다. MBTI는 자기보고 선호 정보로 취급한다.
3. 출생 시간이 없으면 시주, 상승궁, 하우스 등 시간 의존 결과를 확정하지 않는다.
4. 브랜드와 디자인 토큰을 준수하고, 임의의 색상·컴포넌트 스타일을 추가하지 않는다.
5. MVP는 로그인 없이 진행한다. 출생 정보는 기본적으로 브라우저 내에만 저장하며 외부 전송 전 안내와 동의를 받는다.
6. 구현 전에 관련 문서를 읽고 계획을 제시한다. 요청 범위 밖 변경은 승인받는다.
7. 문서와 코드가 불일치하면 임의로 결정하지 말고 차이를 보고한다.

## Documentation map
| Document | When to read |
|---|---|
| [product](docs/PRODUCT.md) | 기능 기획, 범위 결정 |
| [brand](docs/BRAND.md) | 브랜드, 네이밍, 카피 |
| [design system](docs/DESIGN_SYSTEM.md) | 모든 UI 구현 |
| [UX flow](docs/UX_FLOW.md) | 라우팅, 화면, 사용자 흐름 |
| [architecture](docs/ARCHITECTURE.md) | 기술 설계, API, 저장 |
| [domain model](docs/DOMAIN_MODEL.md) | 계산, 데이터 계약 |
| [engine research](docs/ENGINE_RESEARCH.md) | 계산 라이브러리, adapter 구현 |
| [interpretation](docs/INTERPRETATION.md) | LLM, 프롬프트, 검증 |
| [knowledge base](docs/KNOWLEDGE_BASE.md) | 해석 참고 자료, 출처, 조회 규칙 |
| [content guide](docs/CONTENT_GUIDE.md) | 사용자에게 노출되는 문장 |
| [roadmap](docs/ROADMAP.md) | 단계별 범위, 완료 조건 |
| [workflow](docs/WORKFLOW.md) | 작업 시작, 리뷰, 커밋 |

## Start here
현재 저장소를 조사하고 roadmap의 Phase 0만 계획한다. 초기 파일이 없으면 이를 명시한다. 패키지 설치나 코드 변경은 계획 승인 후 진행한다. 실제 계산 엔진 및 LLM 연동 전에는 명확히 표시한 가상 fixture를 사용한다.
