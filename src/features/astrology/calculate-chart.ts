// 서양 점성술 adapter. 기준: docs/DOMAIN_MODEL.md '계산 기준', docs/ENGINE_RESEARCH.md.
import {
  calculateAscendant,
  calculateMidheaven,
  getPosition,
  greenwichApparentSiderealTime,
  placidusHouses,
  Planet,
  toTT,
  trueObliquity,
} from "celestine";
import type { EngineResult, Evidence } from "../../lib/domain/types.ts";
import { dayRange } from "../profile/local-time.ts";
import type { ResolvedBirth } from "../profile/resolve-birth.ts";

export const SIGNS = "양 황소 쌍둥이 게 사자 처녀 천칭 전갈 사수 염소 물병 물고기".split(" ").map((name) => `${name}자리`);
const BODIES = [
  ["sun", Planet.Sun, "태양"],
  ["moon", Planet.Moon, "달"],
  ["mercury", Planet.Mercury, "수성"],
  ["venus", Planet.Venus, "금성"],
  ["mars", Planet.Mars, "화성"],
  ["jupiter", Planet.Jupiter, "목성"],
  ["saturn", Planet.Saturn, "토성"],
  ["uranus", Planet.Uranus, "천왕성"],
  ["neptune", Planet.Neptune, "해왕성"],
  ["pluto", Planet.Pluto, "명왕성"],
] as const;

export type BodyKey = (typeof BODIES)[number][0];
export type Position = { longitude: number; sign: string; assumed: boolean };
export type ChartData = {
  bodies: Record<BodyKey, Position>;
  midheaven: Position;
  ascendant: Position | null; // 극지방은 null
  cusps: number[] | null; // Placidus 1~12하우스 시작 황경
};

const julianDay = (utc: number) => utc / 864e5 + 2440587.5;
const signOf = (longitude: number) => SIGNS[Math.floor(longitude / 30) % 12];
const longitudeOf = (body: Planet, utc: number) =>
  getPosition(body, toTT(julianDay(utc)), { includeNutation: true, includeSpeed: false }).longitude;

export function calculateChart(birth: ResolvedBirth): EngineResult<ChartData> {
  const { utc, latitude, longitude, timeAssumed } = birth;
  const jd = julianDay(utc);
  const obliquity = trueObliquity(toTT(jd));
  const siderealTime = (greenwichApparentSiderealTime(jd) + longitude + 360) % 360;
  const range = timeAssumed ? dayRange(birth.timezone, utc) : null;

  const position = (value: number, assumed: boolean): Position => ({ longitude: value, sign: signOf(value), assumed });
  const bodies = Object.fromEntries(
    BODIES.map(([key, body]) => {
      // 시간을 모르면 그날 안에 별자리가 바뀔 때만 가정값이다(달도 같다).
      const [start, end] = (range ?? []).map((t) => signOf(longitudeOf(body, t)));
      return [key, position(longitudeOf(body, utc), timeAssumed && start !== end)];
    }),
  ) as Record<BodyKey, Position>;

  // 극권에서는 Placidus가 정의되지 않고 라이브러리가 오류 없이 다른 값을 돌려준다.
  const polar = Math.abs(latitude) >= 90 - obliquity;
  const midheaven = calculateMidheaven(siderealTime, obliquity);
  const ascendant = polar ? null : calculateAscendant(siderealTime, obliquity, latitude);
  const data: ChartData = {
    bodies,
    midheaven: position(midheaven, timeAssumed),
    ascendant: ascendant === null ? null : position(ascendant, timeAssumed),
    cusps: ascendant === null ? null : placidusHouses(ascendant, midheaven, latitude, obliquity).cusps,
  };

  const points: [string, string, Position][] = BODIES.map(([key, , label]) => [key, label, bodies[key]]);
  if (data.ascendant) points.push(["ascendant", "상승궁", data.ascendant]);
  points.push(["midheaven", "중천", data.midheaven]);

  const evidence: Evidence[] = points.map(([key, label, { sign, assumed }]) => ({
    id: `astro:${key}`,
    system: "astrology",
    label,
    value: sign,
    ...(assumed && { assumed }),
  }));

  const warnings = [...birth.warnings];
  if (polar) warnings.push("극지방 출생은 상승궁과 하우스를 계산할 수 없습니다.");
  for (const [, label, { longitude: value, assumed }] of points) {
    const offset = value % 30;
    if (!assumed && Math.min(offset, 30 - offset) <= 1 / 60) {
      warnings.push(`${label}이 별자리 경계에 가까워 별자리가 다를 수 있습니다.`);
    }
  }

  return {
    status: timeAssumed || polar ? "partial" : "complete",
    data,
    evidence,
    warnings,
    engineVersion: "celestine@0.10.0",
    methodVersion: `astrology-1: tropical, Placidus, 장동 포함, TT${timeAssumed ? ", 기본 시간 12:00" : ""}`,
  };
}
