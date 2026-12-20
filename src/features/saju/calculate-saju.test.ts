import assert from "node:assert/strict";
import { test } from "node:test";
import reference from "../../fixtures/engine/reference.json" with { type: "json" };
import type { BirthInput } from "../../lib/domain/types.ts";
import { utcCandidates } from "../profile/local-time.ts";
import { resolveBirth } from "../profile/resolve-birth.ts";
import { calculateSaju } from "./calculate-saju.ts";

const S = "갑을병정무기경신임계";
const B = "자축인묘진사오미신유술해";
const NOW = Date.parse("2026-12-20T00:00:00Z");

function saju(local: string, timezone = "Asia/Seoul", longitude = 126.98) {
  const [date, time] = local.split("T");
  const input: BirthInput = {
    date, calendar: "solar", time: time ?? null, timePrecision: time ? "exact" : "unknown",
    place: { label: "테스트", latitude: 37.5, longitude, timezone }, mbti: "INFJ",
  };
  const birth = resolveBirth(input, NOW);
  assert.ok(birth.ok, JSON.stringify(birth));
  const result = calculateSaju(birth.value);
  assert.ok(result.data);
  return { ...result, data: result.data, utc: birth.value.utc };
}

// docs/ENGINE_RESEARCH.md의 기준 규칙 중 일주·시주.
function dayHour(utc: number, longitude: number) {
  const lmt = new Date(utc + longitude * 4 * 6e4);
  const h = lmt.getUTCHours();
  const di = (((Math.floor(lmt.getTime() / 864e5) + 2440588 + 49) % 60) + 60) % 60;
  const hb = Math.floor((h + 1) / 2) % 12;
  return [S[di % 10] + B[di % 12], S[(((di + (h === 23 ? 1 : 0)) % 10) * 2 + hb) % 10] + B[hb]];
}

test("사주 기준값과 같다", () => {
  for (const { name, local, timezone, longitude, pillars } of reference.pillars.cases) {
    const { data } = saju(local, timezone, longitude);
    assert.deepEqual([data.year, data.month, data.day, data.hour].map((p) => p.ganji), pillars, name);
  }
});

test("서머타임이 끝나며 두 번 지나간 시각은 앞의 시각으로 계산한다", () => {
  for (const date of ["1987-10-11", "1988-10-09"]) {
    assert.equal(utcCandidates("Asia/Seoul", Date.parse(`${date}T02:30:00Z`)).length, 2, date);
    const { data, utc } = saju(`${date}T02:30`);
    assert.deepEqual([data.day.ganji, data.hour.ganji], dayHour(utc, 126.98), date);
  }
});

// 서울 시각으로 바꿔 라이브러리의 서머타임표를 쓰면 1시간 어긋나는 사례.
test("해외 출생이 서울의 중복 시각에 걸려도 정확하다", () => {
  const { data, utc } = saju("1987-10-10T18:30", "Europe/London", 0);
  assert.equal(new Date(utc).toISOString(), "1987-10-10T17:30:00.000Z");
  assert.deepEqual([data.day.ganji, data.hour.ganji], dayHour(utc, 0));
});

test("해외 출생은 현지 시각과 출생지 경도를 쓴다", () => {
  const places = [["America/New_York", -74], ["Europe/London", -0.1], ["Australia/Sydney", 151.2]] as const;
  const cases = reference.lunar.cases.filter((c) => c.date >= "1920-02-20" && c.date <= "2026-12-20");
  for (const [timezone, longitude] of places) {
    for (const { date, dayGanji } of cases) {
      const { data, utc } = saju(`${date}T12:30`, timezone, longitude);
      assert.equal(data.day.ganji, dayGanji, `${timezone} ${date}`);
      assert.equal(data.hour.ganji, dayHour(utc, longitude)[1], `${timezone} ${date}`);
    }
  }
});

test("시간 모름: 일주는 12:00 기준값을 쓰고 경계 시각을 경고한다", () => {
  const plain = saju("1994-05-17");
  assert.equal(plain.status, "partial");
  assert.deepEqual([plain.data.year, plain.data.month, plain.data.day, plain.data.hour].map((p) => p.assumed), [false, false, false, true]);
  assert.equal(plain.evidence.find((e) => e.id === "saju:day-master")?.assumed, undefined);
  // 서울은 0시 33분 전이면 전날 일주다.
  assert.match(plain.warnings.join(), /0시 33분 전에/);
  assert.notEqual(saju("1994-05-17T00:32").data.day.ganji, plain.data.day.ganji);
  assert.equal(saju("1994-05-17T00:33").data.day.ganji, plain.data.day.ganji);
  // 표준 자오선 동쪽은 밤늦게 태어나면 다음날 일주다.
  const east = saju("1994-05-17", "Asia/Tokyo", 141.35);
  assert.match(east.warnings.join(), /23시 35분 이후/);
  assert.equal(saju("1994-05-17T23:34", "Asia/Tokyo", 141.35).data.day.ganji, east.data.day.ganji);
  assert.notEqual(saju("1994-05-17T23:35", "Asia/Tokyo", 141.35).data.day.ganji, east.data.day.ganji);
  // 입춘 날에는 연주와 월주를 확정할 수 없다.
  const lichun = saju("2024-02-04");
  assert.deepEqual([lichun.data.year.assumed, lichun.data.month.assumed], [true, true]);
  const exact = saju("1994-05-17T09:30");
  assert.ok(exact.evidence.every((e) => !e.assumed) && exact.warnings.length === 0);
});

test("절입 1분 안쪽은 경고한다", () => {
  const term = reference.solarTerms.cases.find((c) => c.lon === 315 && c.utc.startsWith("2024"));
  assert.ok(term);
  const local = new Date(Date.parse(term.utc) + 9 * 36e5).toISOString().slice(0, 16);
  assert.equal(saju(local).warnings.length, 1);
  assert.equal(saju("2024-02-04T17:35").warnings.length, 0);
});
