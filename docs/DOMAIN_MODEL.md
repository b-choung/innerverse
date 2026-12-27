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
  place: { label: string; latitude: number; longitude: number; timezone: string };
  mbti: string;
};
type Evidence = { id: string; system: 'saju' | 'astrology' | 'mbti'; label: string; value: string; assumed?: boolean };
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

## 입력 필수 여부
2026-12-20 결정: 출생 시간만 '모름'을 허용하고 나머지 입력(생년월일, 양력/음력, 음력의 윤달 여부, 출생 도시와 시간대, MBTI)은 필수다. 관심 분야는 선택이다. 대안: MBTI 모름 허용(두 관점만 비교). 영향: MBTI를 모르는 사용자는 리포트를 만들 수 없고, 출생 시간을 모르는 경우의 처리는 아래 '출생 시간 모름'을 따른다.

## 출생 시간 모름
2026-12-20 결정: 출생 시간을 모르면 12:00(출생 지역의 현지 시각)을 기본 시간으로 계산한다. 입력은 `time: null`, `timePrecision: 'unknown'`으로 그대로 두고 adapter가 기본 시간을 적용하며 methodVersion에 기록한다. 시간에 의존하는 evidence(시주, 상승궁, 하우스 등. 일주와 달은 아래 예외)는 `assumed: true`로 두고 화면에 '기본 시간 가정'을 표시한다. 가정값은 공통점·차이점, 아키타입, 주제별 성찰, 연도별 테마의 근거로 쓰지 않는다. 대안: 해당 값 미제공. 영향: 가정값(특히 상승궁·하우스)은 실제와 다를 가능성이 높다.

2026-12-20 결정(일주 예외): 시간을 몰라도 일주와 일간은 12:00 기준값을 확정값처럼 쓰고, 날짜 경계가 되는 시계 시각을 경고로 표시한다. 이 시각은 출생지 경도와 시간대에 따라 다르며, 현재 도시 목록의 서울(경도 127)은 0시 32분이다. 대안: 가정값으로 두고 종합 답에서 제외. 영향: 출생 시각이 날짜 경계 부근이면 일주와 이를 쓴 풀이가 달라질 수 있다. 서울은 하루(1,440분) 중 32분(약 2.2%)이 해당하는 시간 구간의 비율이며 실제 오류 확률이 아니다. 연주·월주는 그날 안에서 값이 바뀌면 가정값이다.

2026-12-20 결정(달 예외): 시간을 모를 때 천체(달 포함)는 그날 안에 별자리가 바뀔 때만 가정값이다. 바뀌지 않으면 출생 시간과 무관하게 같으므로 확정값으로 쓴다. 상승궁, 중천, 하우스, 시주는 항상 가정값이다. 대안: 달을 항상 가정값으로 둠. 영향: 별자리가 바뀌는 날의 천체는 종합 답에서 빠진다.

## 계산 기준
2026-12-20 결정.
- 계산 위치: 브라우저. 출생 정보를 외부로 보내지 않는다. 대안: 서버.
- 출생 도시: 내장 목록(국내와 해외 주요 도시). 대안: 지도 API(동의 필요).
- 사주 시간 기준: 출생 도시 경도 보정, 균시차 없음, 과거 표준시·서머타임 반영. 대안: 표준시 그대로.
- 자시: 자정에 일주 변경(야자시 구분). 23시대는 당일 일주에 다음날 일간 기준의 시주 천간. 대안: 23시에 일주 변경.
- 점성술: tropical, Placidus. 극지방은 '계산 불가'. 대안: Whole sign.
- 도시 목록: GeoNames(CC BY 4.0, 소개 페이지에 출처 표기). `scripts/build-cities.py`로 만든다. 한글 이름이 없는 해외 도시는 영문으로 표시한다.
- 도시 범위: 국내 시·군·구와 광역시, 해외는 인구 50만 이상 도시와 수도.
- 입력 검증: 미래 날짜는 거부한다. 서머타임 시작으로 존재하지 않는 시각은 전환 전 시간대로 계산하고 경고를 표시한다(대안: 거부).
- '대략'인 출생 시간: 선택지를 유지하고 '대략의 시간 기준'이라고 표시한다. 확정값으로 다루지 않는다.
- 라이브러리: `manseryeok` 2.0.0(사주, 음양력), `celestine` 0.10.0(천체, 상승궁, 하우스), 버전 고정. 대안: `astronomy-engine` + 직접 작성한 하우스 계산.
- 입력 범위: 검증한 1920~2027년. 범위 밖은 거부한다.
- 서머타임 종료로 두 번 지나간 시각: 앞의 것을 쓰고 경고를 표시한다.

영향: 학파에 따라 결과가 다를 수 있어 methodVersion에 위 기준을 기록한다. 근거는 [ENGINE_RESEARCH](ENGINE_RESEARCH.md).

## Saju
연·월·일·시주(천간/지지), 오행, 십성, 지장간을 단계적으로 모델링. 대운·세운은 별도 확장. 입춘 및 절입 기준, 자시 일주 변경, 표준시/진태양시 적용 여부를 methodVersion에 명시한다. 학파 차이가 있는 규칙은 결정 전 문서화. 대운 계산에 필요한 추가 입력은 목적과 이유를 안내한 뒤 별도 수집한다.

## Astrology
행성의 황경, 별자리, 역행 여부, 상승궁, MC, 하우스, 애스펙트. 초기 제안은 tropical zodiac 및 Placidus houses이며 확정 전 검증한다. 극지방 등 계산 불가 시 명시적 fallback 또는 unavailable. 출생 시간 모름 시의 처리는 아래 '출생 시간 모름'을 따른다. 역사적 시간대/DST 고려.

## MBTI
사용자가 직접 입력한 유형과 선호 설명만 제공. 생년월일로 유형 추론 금지. 공식 검사 문항 복제 금지. 필수 입력. 상표·콘텐츠 사용 조건 검토.

## Year context
연도별 해석은 targetYear와 기준 날짜를 별도 입력으로 사용한다. 사주의 세운 경계와 양력 1월 1일을 동일시하지 않는다. 점성술 transit은 검증된 계산이 있을 때만 사용한다.

## Validation fixtures
일반 출생, 음력 윤달, 절기 직전/직후, 자정, DST 경계, 시간 모름, 좌표 누락(입력 거부), 극지방, MBTI 미입력(입력 거부). 각 fixture는 출처·방법·기대값을 기록한다. 실제 사용자 출생 정보는 fixture로 사용하지 않는다.

## 출생 시간 불확실성과 payload (2026-12-26)
- 계산기는 시간 불확실성을 `assumed`(시간 모름으로 하루 안에 값이 바뀜)와 경고 문장으로만 알린다. 외부 전송 전에는 [INTERPRETATION](INTERPRETATION.md)의 `basis`(computed, near_boundary, approximate_time, default_time, self_reported)로 바꾼다.
- 시간 모름에서 일주·일간은 12:00 값을 확정으로 쓰되(2026-12-20 결정) 외부 전송과 해석에서는 `default_time`으로 구분한다. 규칙은 바뀌지 않았고 표시만 추가했다.
- '대략'은 현재 계산기에서 정확한 시간과 똑같이 계산한다. 오차 폭이 정의되어 있지 않아 payload 단계에서 ±2시간으로 가정해 흔들리는 항목을 표시한다(임시). 계산기가 오차 폭을 직접 받는 방식은 별도 작업으로 분리한다.
