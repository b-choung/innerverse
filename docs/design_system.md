# Design system

## Tokens
| Token | Value | Usage |
|---|---|---|
| background | #F5F2EB | 기본 종이 배경 |
| surface | #E7E1D5 | 보조 영역 |
| foreground | #282C26 | 본문, CTA |
| accent | #777F69 | 세이지 장식 |
| gold | #B49A6C | 선화, 장식 |
| muted-foreground | #555B50 | 보조 본문 |
| border | #D6D0C3 | 구분선 |
| error | #9B3D35 | 오류 텍스트 |

CSS custom properties를 단일 원천으로 두고 Tailwind 및 shadcn/ui에 매핑한다. 골드와 세이지는 작은 본문에 무조건 사용하지 않는다. 실제 조합의 WCAG AA 대비를 확인한다.

## Typography
영문 Display: Cormorant Garamond; 한글 Display: 마루부리; Body/UI: Pretendard. 폰트 라이선스 및 로딩 방식을 확인하고 실패 시 serif/sans-serif fallback. 제목 36–64px, 섹션 24–36px, 본문 16px, 캡션 12–14px. 한글 본문 줄높이 1.65 이상 권장.

## Layout
최대 폭 1200px, 본문 읽기 폭 680–760px. 4/8px 기반 spacing, 모바일 좌우 20px, 데스크톱 48px. 섹션 여백 48–96px. 카드 radius 0–8px, 얇은 테두리, 그림자 최소화. 모바일 1열, 넓은 화면에서 2–3열.

## Components
- Header: 워드마크, 탐색, 모바일 메뉴.
- PrimaryButton: 먹색 배경, 아이보리 글자, 명확한 focus.
- SectionHeading: 번호 또는 eyebrow + 세리프 제목.
- PerspectivePanel: 출처 라벨, 결과, 근거, 제한 사항.
- IntersectionPanel: 공통점 / 차이점 / 해석 보류.
- ChartFrame: 제목, 범례, 텍스트 대체, 장식 여부.
- BirthForm: 명시적 라벨, 필드별 오류, 시간 모름 선택.
- Loading/Error/Empty: 별도 상태 및 재시도.

## Motion
150–300ms 전환, 작은 opacity/translate. 천체 궤도 애니메이션은 장식으로 제한. prefers-reduced-motion 존중. 로딩 연출 때문에 결과를 인위적으로 지연하지 않는다.

## Accessibility
키보드 접근, focus-visible, 의미론적 HTML, 입력 오류 연결, 색상 외 상태 표현, 차트 텍스트 요약. 360px 화면부터 검증한다.
