# Engine research (2026-12-20)

Phase 1의 라이브러리 평가 게이트 결과. 임시 폴더에서 설치 스크립트를 끄고 실행했다. 기준값은 `src/fixtures/engine/reference.json`.

## 결론 (2026-12-20 승인)
| 용도 | 채택 | 라이선스 |
|---|---|---|
| 사주 4기둥, 음양력 변환 | `manseryeok` 2.0.0 | MIT |
| 행성, 상승궁, MC, Placidus | `celestine` 0.10.0 | MIT |

버전은 고정한다. 둘 다 관리자가 한 명이므로 올릴 때마다 기준 fixture를 다시 통과시킨다.

## 음양력 (KASI 200일, 1920~2027, 윤달 10건)
| 라이브러리 | 양력→음력 불일치 |
|---|---|
| `manseryeok`, `@fullstackfamily/manseryeok` 1.3.0, `korean-lunar-calendar` 0.4.0, `kor-lunar` 1.7.0 | 0 |
| `lunar-typescript` 1.8.8 (중국력) | 15 → 제외 |

`manseryeok`의 음력→양력도 200건 일치. 없는 날짜, 없는 윤달, 작은달 30일은 오류로 거부한다.

## 사주 (기준: 아래 결정 규칙, 서울 경도)
| 표본 | `manseryeok` | `@fullstackfamily` (일주/시주 불일치) |
|---|---|---|
| 무작위 3,000 | 0 | 73 / 87 |
| 23시~1시 800 | 0 | 128 / 145 |
| 서머타임·UTC+8:30 800 | 0 | 9 / 38 |
| 절입 ±3분 120 | 0 | 2 / 3 |

`@fullstackfamily`의 불일치에는 라이브러리의 23시 처리 방식이 우리 결정과 다른 영향이 섞여 있을 수 있다. 원인을 나눠 분석하지 않았다.

- 설정(2026-12-20 adapter에서 변경): `dayBoundary: 'splitJasi'`, `trueSolarTime: { longitude, applyEquationOfTime: false, applyHistoricalDst: false }`.
- 입력에는 출생 순간의 UTC+9 고정 시각과 출생지 경도를 넣는다. 그러면 라이브러리의 절대 순간이 UTC와 같아지고, 시간대·서머타임 환산은 `Intl` 한 곳에서만 한다.
- 이전 안(`Asia/Seoul` 벽시계 + `applyHistoricalDst: true`)은 서울의 서머타임 중복 시각에 걸린 해외 출생에서 1시간 어긋난다. 위 표는 이전 설정으로 잰 값이며, 새 설정은 `src/features/saju/calculate-saju.test.ts`로 확인한다.
- 음력 생일은 먼저 `lunarToSolar`로 바꾼 뒤 같은 경로를 탄다.

## 점성술
- `astronomy-engine` 2.1.19: 행성 황경이 JPL과 0.23분각 이내(10개 천체 × 5시점), 12절 절입 72건은 39초 이내. 상승궁·하우스 기능이 없다.
- `celestine` 0.10.0: **`getPosition(body, C.toTT(jdUT), { includeNutation: true })`로 호출해야 한다.** 이렇게 하면 같은 JPL 50건과 0.04분각 이내, 무작위 3,000시점에서 `astronomy-engine`과 0.35분각 이내(별자리가 갈린 값 2건)다. 기본 옵션에 UT를 넣으면 달이 약 1분각 어긋난다. adapter 종료 조건에 이 호출 방식을 포함한다.
- 상승궁과 Placidus 커스프 11·12·2·3은 무작위 5,000건(위도 ±64°)에서 수학적 정의를 만족했다. `greenwichApparentSiderealTime`(UT)은 `astronomy-engine`과 0.3초각 이내(108시점).
- **극권(|위도| ≥ 90° − 황도경사)에서 `placidusHouses`는 오류 없이 30° 간격 값을 돌려준다.** adapter가 먼저 검사해 '계산 불가'로 처리한다.
- 번들(gzip, 사용 함수만): `celestine` 72KB, `astronomy-engine` 22KB, `manseryeok` 17KB.
- 대안: `astronomy-engine` + 직접 작성한 상승궁·Placidus. 50KB 작지만 하우스 계산 코드를 직접 관리해야 한다.
- Swiss Ephemeris 계열은 AGPL이라 평가하지 않았다. `circular-natal-horoscope-js`는 2022년 이후 배포가 없어 제외했다.

## 기본 시간 12:00과 시주
12:00은 지역의 시계 시각이라 보정 뒤의 시주가 모두 같지 않다. 서울 평소에는 오시, 서울 1988년 서머타임(지방평균시 10:27)과 마드리드 여름(09:45)은 사시다. 값은 계속 `assumed`로 둔다.

## 자시 규칙의 결과
- 경도 보정 때문에 서울의 00:00~00:32 출생은 전날 일주가 된다. 보정하지 않는 만세력과 다르게 나온다.
- '야자시 구분'은 `splitJasi`(23시대: 당일 일주, 다음날 일간의 시주 천간)로 해석했다. `midnight`(당일 일간의 시주 천간)은 다른 관법이다.

## 사주 기준값을 만든 규칙
`reference.json`의 `pillars`는 아래 코드로 만들었다(`astronomy-engine` 2.1.19). 저장소에서 실행하는 파일은 아니다.

```js
const S = "갑을병정무기경신임계", B = "자축인묘진사오미신유술해";
const gz = (i) => S[((i % 10) + 10) % 10] + B[((i % 12) + 12) % 12];
const dayIndex = (ms) => (((Math.floor(ms / 864e5) + 2440588 + 49) % 60) + 60) % 60;
// utc: 출생 순간(ms). 현지 시각 → UTC는 Intl의 IANA 시간대로 환산한다. lon: 출생지 동경.
function reference(utc, lon) {
  const L = A.SunPosition(new Date(utc)).elon, m = Math.floor(((L - 315 + 360) % 360) / 30); // 0 = 인월
  const d = new Date(utc), y = d.getUTCFullYear() - (m >= 10 && d.getUTCMonth() < 2 ? 1 : 0);
  const month = S[(((y - 4) % 10) * 2 + 2 + m) % 10] + B[(m + 2) % 12];
  const lmt = utc + lon * 4 * 6e4, h = new Date(lmt).getUTCHours();
  const di = dayIndex(lmt), hb = Math.floor((h + 1) / 2) % 12;
  const hour = S[(((di + (h === 23 ? 1 : 0)) % 10) * 2 + hb) % 10] + B[hb];
  return [gz(y - 4), month, gz(di), hour];
}
```

## adapter에서 처리할 것
- 서머타임 종료로 두 번 지나간 시각: 앞의 것을 쓰고 경고를 표시한다.
- 지원 연도: 검증한 범위인 1920~2027년으로 입력을 제한한다.
- 절입 ±1분, 별자리 경계 ±1분각 이내는 경계값 경고.

## 확인하지 않은 것
- 절기 시각은 JPL로 검증했고 KASI 발표 시각과는 대조하지 않았다.
- 십신·오행 등 파생값, 역행, 애스펙트.
- 1920년 이전.
- 브라우저 실행은 확인했다(2026-12-21, 360px 뷰포트 Chromium): 서울 1994-05-17 09:30의 사주와 천체 10개가 Node 결과와 같다. 결과 단계 진입부터 표시까지 약 56ms(로컬 서버, 계산기 두 개 로드 포함). 저사양 기기와 Safari는 확인하지 않았다.
- 출생 도시 목록의 출처와 라이선스.
