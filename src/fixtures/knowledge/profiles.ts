// Interpretation PoC용 가상 프로필 3개. 실존 인물이 아니며 결과가 서로 맞거나 어긋나도록 고르지 않았다.
// 정확한시간·시간모름은 K7 통합 테스트의 프로필을 재사용하고, 정확한시간2는 계산 결과와 유형이 다른 프로필로 새로 정했다.
import type { BirthInput } from "../../lib/domain/types.ts";
import { calculateChart } from "../../features/astrology/calculate-chart.ts";
import { buildPayload, type Payload } from "../../features/interpretation/payload.ts";
import { resolveBirth } from "../../features/profile/resolve-birth.ts";
import { calculateSaju } from "../../features/saju/calculate-saju.ts";

const SEOUL = { label: "서울", latitude: 37.5683, longitude: 127, timezone: "Asia/Seoul" };
const BUSAN = { label: "부산", latitude: 35.18, longitude: 129.08, timezone: "Asia/Seoul" };
export const POC_PROFILES = {
  정확한시간: { date: "1994-05-17", calendar: "solar", time: "09:30", timePrecision: "exact", place: SEOUL, mbti: "INFJ" },
  정확한시간2: { date: "1988-11-03", calendar: "solar", time: "18:20", timePrecision: "exact", place: BUSAN, mbti: "ENTP" },
  시간모름: { date: "1994-05-17", calendar: "solar", time: null, timePrecision: "unknown", place: SEOUL, mbti: "INFJ" },
} satisfies Record<string, BirthInput>;

const NOW = Date.parse("2026-12-20T00:00:00Z"); // 계산 기준 시각 고정(출생일 검증에만 쓰임)
export function pocPayload(name: keyof typeof POC_PROFILES): Payload {
  const b = resolveBirth(POC_PROFILES[name], NOW);
  if (!b.ok) throw new Error(`프로필 해석 실패: ${name}`);
  return buildPayload({ birth: b.value, saju: calculateSaju(b.value), chart: calculateChart(b.value) });
}
