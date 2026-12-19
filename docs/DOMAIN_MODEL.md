# Domain model and calculation contracts

## Canonical types (proposal)
```ts
type Calendar = 'solar' | 'lunar';
type BirthInput = {
  date: string; // YYYY-MM-DD in selected calendar
  calendar: Calendar;
  leapMonth?: boolean;
  time: string | null; // HH:mm local civil time
  timePrecision: 'exact' | 'approximate' | 'unknown';
  place: { label: string; latitude: number; longitude: number; timezone: string } | null;
  mbti: string | null;
};
type Evidence = { id: string; system: 'saju' | 'astrology' | 'mbti'; label: string; value: string };
type EngineResult<T> = {
  status: 'complete' | 'partial' | 'unavailable';
  data: T | null;
  evidence: Evidence[];
  warnings: string[];
  engineVersion: string;
  methodVersion: string;
};
```
실제 구현에서는 runtime schema를 함께 정의한다. 날짜 유효성, 윤달, 좌표, IANA timezone, MBTI 16개 값 검증. 시간 모름과 자정은 구분한다.

## Saju
연·월·일·시주(천간/지지), 오행, 십성, 지장간을 단계적으로 모델링. 대운·세운은 별도 확장. 입춘 및 절입 기준, 자시 일주 변경, 표준시/진태양시 적용 여부를 methodVersion에 명시한다. 학파 차이가 있는 규칙은 결정 전 문서화. 대운 계산에 필요한 추가 입력은 목적과 이유를 안내한 뒤 별도 수집한다.

## Astrology
행성의 황경, 별자리, 역행 여부, 상승궁, MC, 하우스, 애스펙트. 초기 제안은 tropical zodiac 및 Placidus houses이며 확정 전 검증한다. 극지방 등 계산 불가 시 명시적 fallback 또는 unavailable. 출생 시간 모름 시 상승궁/하우스 미제공, 달 등 시간에 따라 달라지는 값은 범위 또는 보류. 역사적 시간대/DST 고려.

## MBTI
사용자가 직접 입력한 유형과 선호 설명만 제공. 생년월일로 유형 추론 금지. 공식 검사 문항 복제 금지. 미입력은 null. 상표·콘텐츠 사용 조건 검토.

## Year context
연도별 해석은 targetYear와 기준 날짜를 별도 입력으로 사용한다. 사주의 세운 경계와 양력 1월 1일을 동일시하지 않는다. 점성술 transit은 검증된 계산이 있을 때만 사용한다.

## Validation fixtures
일반 출생, 음력 윤달, 절기 직전/직후, 자정, DST 경계, 시간 모름, 좌표 누락, 극지방, MBTI 미입력. 각 fixture는 출처·방법·기대값을 기록한다. 실제 사용자 출생 정보는 fixture로 사용하지 않는다.
