// 입력 검증과 정규화. 계산 adapter는 이 결과만 받는다.
import { lunarToSolar } from "manseryeok";
import { DEFAULT_BIRTH_TIME, type BirthInput } from "../../lib/domain/types.ts";
import { isTimeZone, utcBeforeTransition, utcCandidates, wallClock } from "./local-time.ts";

// docs/DOMAIN_MODEL.md '계산 기준': 검증한 범위.
export const MIN_YEAR = 1920;
export const MAX_YEAR = 2027;

export type ResolvedBirth = {
  solarDate: string; // YYYY-MM-DD, 출생지 기준
  utc: number; // 출생 순간(ms)
  timeAssumed: boolean;
  // 'approximate'는 가정값은 아니지만 확정값으로 다루지 않는다(docs/UX_FLOW.md).
  timePrecision: BirthInput["timePrecision"];
  latitude: number;
  longitude: number;
  timezone: string;
  mbti: string;
  warnings: string[];
};

export type BirthErrors = Partial<Record<"date" | "time" | "place" | "mbti", string>>;

export type BirthResult = { ok: true; value: ResolvedBirth } | { ok: false; errors: BirthErrors };

const pad = (n: number) => String(n).padStart(2, "0");

function toSolarDate({ date, calendar, leapMonth }: BirthInput): { solarDate: string } | { error: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return { error: "생년월일을 입력해 주세요." };
  let [year, month, day] = match.slice(1).map(Number);

  if (calendar === "lunar") {
    if (leapMonth === undefined) return { error: "윤달 여부를 선택해 주세요." };
    try {
      ({ year, month, day } = lunarToSolar(year, month, day, leapMonth));
    } catch (error) {
      return { error: error instanceof Error ? error.message : "음력 날짜를 확인해 주세요." };
    }
  } else {
    const check = new Date(Date.UTC(year, month - 1, day));
    if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return { error: "존재하지 않는 날짜입니다." };
  }

  if (year < MIN_YEAR || year > MAX_YEAR) return { error: `${MIN_YEAR}년부터 ${MAX_YEAR}년까지 계산할 수 있습니다.` };
  return { solarDate: `${year}-${pad(month)}-${pad(day)}` };
}

export function resolveBirth(input: BirthInput, now: number = Date.now()): BirthResult {
  const errors: BirthErrors = {};
  const { time, timePrecision, place, mbti } = input;

  const date = toSolarDate(input);
  if ("error" in date) errors.date = date.error;

  if ((time === null) !== (timePrecision === "unknown") || (time !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) {
    errors.time = "출생 시간을 입력하거나 '모름'을 선택해 주세요.";
  }

  const validPlace =
    place.label.trim() !== "" && Math.abs(place.latitude) <= 90 && Math.abs(place.longitude) <= 180 && isTimeZone(place.timezone);
  if (!validPlace) errors.place = "출생 도시를 선택해 주세요.";

  if (!/^[EI][NS][FT][JP]$/.test(mbti)) errors.mbti = "MBTI 유형을 선택해 주세요.";

  if (errors.date || errors.time || errors.place || errors.mbti || "error" in date) return { ok: false, errors };

  const wall = Date.parse(`${date.solarDate}T${time ?? DEFAULT_BIRTH_TIME}:00Z`);
  const candidates = utcCandidates(place.timezone, wall);
  const utc = candidates[0] ?? utcBeforeTransition(place.timezone, wall);
  if (date.solarDate > new Date(wallClock(place.timezone, now)).toISOString().slice(0, 10)) {
    return { ok: false, errors: { date: "미래의 날짜는 입력할 수 없습니다." } };
  }

  const warnings: string[] = [];
  if (candidates.length === 0) warnings.push("시계를 건너뛰어 존재하지 않는 시각이라 전환 전 시간대로 계산했습니다.");
  if (candidates.length > 1) warnings.push("서머타임이 끝나며 두 번 지나간 시각이라 앞의 시각으로 계산했습니다.");
  if (timePrecision === "approximate") warnings.push("대략의 시간 기준으로 계산했습니다.");
  const { latitude, longitude, timezone } = place;
  const value = { solarDate: date.solarDate, utc, timeAssumed: time === null, timePrecision, latitude, longitude, timezone, mbti, warnings };
  return { ok: true, value };
}
