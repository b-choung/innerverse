// 사주 4기둥 adapter. 기준: docs/DOMAIN_MODEL.md '계산 기준', docs/ENGINE_RESEARCH.md.
import { calculateFourPillars } from "manseryeok";
import type { EngineResult, Evidence } from "../../lib/domain/types.ts";
import { utcBeforeTransition, utcCandidates, wallClock } from "../profile/local-time.ts";
import type { ResolvedBirth } from "../profile/resolve-birth.ts";

export type SajuPillar = { ganji: string; elements: [string, string]; yinYang: [string, string]; assumed: boolean };
export type SajuData = Record<"year" | "month" | "day" | "hour", SajuPillar> & { dayMaster: string };

const KEYS = ["year", "month", "day", "hour"] as const;
const LABELS = { year: "연주", month: "월주", day: "일주", hour: "시주" };

// 라이브러리에 UTC+9 고정 시각을 넣고 서머타임표를 끄면 절대 순간이 utc와 같아진다.
// 시간대 환산은 resolveBirth(Intl) 한 곳에서만 한다.
function pillarsAt(utc: number, longitude: number) {
  const kst = new Date(utc + 9 * 36e5);
  return calculateFourPillars({
    year: kst.getUTCFullYear(),
    month: kst.getUTCMonth() + 1,
    day: kst.getUTCDate(),
    hour: kst.getUTCHours(),
    minute: kst.getUTCMinutes(),
    dayBoundary: "splitJasi",
    trueSolarTime: { longitude, applyEquationOfTime: false, applyHistoricalDst: false },
  });
}

// 시간을 모를 때: 그날의 처음과 끝에서 연주·월주가 달라지면 확정할 수 없다.
function dayRange({ timezone, utc }: ResolvedBirth): [number, number] {
  const date = new Date(wallClock(timezone, utc)).toISOString().slice(0, 10);
  const at = (time: string) => Date.parse(`${date}T${time}:00Z`);
  const start = utcCandidates(timezone, at("00:00"))[0] ?? utcBeforeTransition(timezone, at("00:00"));
  const end = utcCandidates(timezone, at("23:59")).at(-1) ?? utcBeforeTransition(timezone, at("23:59"));
  return [start, end];
}

// 일주는 12:00 기준값을 쓰고, 날짜 경계가 되는 출생지 시계 시각을 알린다(2026-12-20 결정).
function dayBoundaryWarning({ timezone, utc, longitude }: ResolvedBirth): string | null {
  // 지방 평균시의 자정이 시계로 몇 분인지. 음수면 자정 전이다.
  const shift = Math.ceil((wallClock(timezone, utc) - utc) / 6e4 - longitude * 4);
  if (shift === 0) return null;
  const clock = (shift + 1440) % 1440;
  const time = `${Math.floor(clock / 60)}시 ${clock % 60}분`;
  return shift > 0
    ? `출생 시간을 몰라 12:00 기준 일주를 씁니다. ${time} 전에 태어났다면 일주가 하루 앞일 수 있습니다.`
    : `출생 시간을 몰라 12:00 기준 일주를 씁니다. ${time} 이후에 태어났다면 일주가 하루 뒤일 수 있습니다.`;
}

export function calculateSaju(birth: ResolvedBirth): EngineResult<SajuData> {
  const { utc, longitude, timeAssumed } = birth;
  const result = pillarsAt(utc, longitude);
  const range = timeAssumed ? dayRange(birth).map((t) => pillarsAt(t, longitude)) : [];

  const pillar = (key: (typeof KEYS)[number]): SajuPillar => ({
    ganji: result[`${key}String`],
    elements: [result[`${key}Element`].stem, result[`${key}Element`].branch],
    yinYang: [result[`${key}YinYang`].stem, result[`${key}YinYang`].branch],
    assumed: timeAssumed && (key === "hour" || (key !== "day" && range[0][`${key}String`] !== range[1][`${key}String`])),
  });
  const data: SajuData = {
    year: pillar("year"),
    month: pillar("month"),
    day: pillar("day"),
    hour: pillar("hour"),
    dayMaster: result.day.heavenlyStem + result.dayElement.stem,
  };

  const evidence: Evidence[] = [
    ...KEYS.map((key) => ({ id: `saju:${key}`, key, label: LABELS[key], value: data[key].ganji })),
    { id: "saju:day-master", key: "day" as const, label: "일간", value: data.dayMaster },
  ].map(({ key, ...item }) => ({ ...item, system: "saju", ...(data[key].assumed && { assumed: true }) }));

  const warnings = [...birth.warnings];
  const boundary = timeAssumed ? dayBoundaryWarning(birth) : null;
  if (boundary) warnings.push(boundary);
  const [before, after] = [-6e4, 6e4].map((shift) => pillarsAt(utc + shift, longitude));
  if (!timeAssumed && (before.monthString !== after.monthString || before.yearString !== after.yearString)) {
    warnings.push("절기가 바뀌는 시각과 1분 안쪽이라 연주나 월주가 다를 수 있습니다.");
  }

  return {
    status: timeAssumed ? "partial" : "complete",
    data,
    evidence,
    warnings,
    engineVersion: "manseryeok@2.0.0",
    methodVersion: `saju-1: 경도 보정, 균시차 없음, 야자시 구분, 절기 기준 연·월주${timeAssumed ? ", 기본 시간 12:00" : ""}`,
  };
}
