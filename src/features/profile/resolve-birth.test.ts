import assert from "node:assert/strict";
import { test } from "node:test";
import type { BirthInput } from "../../lib/domain/types.ts";
import reference from "../../fixtures/engine/reference.json" with { type: "json" };
import cities from "./cities.json" with { type: "json" };
import { isTimeZone } from "./local-time.ts";
import { resolveBirth } from "./resolve-birth.ts";

const NOW = Date.parse("2026-12-20T00:00:00Z");
const seoul = { label: "서울특별시", latitude: 37.58, longitude: 127, timezone: "Asia/Seoul" };
const base: BirthInput = { date: "1994-05-17", calendar: "solar", time: "09:30", timePrecision: "exact", place: seoul, mbti: "INFJ" };

const ok = (patch: Partial<BirthInput>) => {
  const result = resolveBirth({ ...base, ...patch }, NOW);
  assert.ok(result.ok, JSON.stringify(result));
  return result.value;
};
const rejects = (field: string, patch: Partial<BirthInput>) => {
  const result = resolveBirth({ ...base, ...patch }, NOW);
  assert.ok(!result.ok && field in result.errors, `${field} 거부 안 됨: ${JSON.stringify(patch)} ${JSON.stringify(result)}`);
};
const utc = (patch: Partial<BirthInput>) => new Date(ok(patch).utc).toISOString().slice(0, 16);

test("과거 표준시와 서머타임을 반영한다", () => {
  assert.equal(utc({}), "1994-05-17T00:30");
  assert.equal(utc({ date: "1988-07-01", time: "12:00" }), "1988-07-01T02:00"); // UTC+10
  assert.equal(utc({ date: "1955-01-06", time: "12:00" }), "1955-01-06T03:30"); // UTC+8:30
});

test("시간 모름은 12:00을 가정하고, 자정과 구분한다", () => {
  const unknown = ok({ time: null, timePrecision: "unknown" });
  assert.equal(unknown.timeAssumed, true);
  assert.equal(new Date(unknown.utc).toISOString().slice(11, 16), "03:00");
  assert.equal(ok({ time: "00:00" }).timeAssumed, false);
});

test("음력은 KASI 기준값과 같은 양력이 된다", () => {
  const cases = reference.lunar.cases.filter((c) => c.date >= "1920-02-20" && c.date <= "2026-12-20");
  assert.ok(cases.length > 150);
  for (const { date, lunar } of cases) {
    const [year, month, day, leapMonth] = lunar as [number, number, number, boolean];
    const input = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    assert.equal(ok({ date: input, calendar: "lunar", leapMonth }).solarDate, date);
  }
});

test("서머타임으로 없는 시각은 전환 전 시간대를 쓰고, 두 번 지나간 시각은 앞의 것을 쓴다", () => {
  const newYork = { label: "뉴욕", latitude: 40.71, longitude: -74.01, timezone: "America/New_York" };
  const skipped = ok({ place: newYork, date: "2021-03-14", time: "02:30" });
  assert.equal(new Date(skipped.utc).toISOString().slice(11, 16), "07:30");
  assert.equal(skipped.warnings.length, 1);
  const twice = ok({ place: newYork, date: "2021-11-07", time: "01:30" });
  assert.equal(new Date(twice.utc).toISOString().slice(11, 16), "05:30");
  assert.equal(twice.warnings.length, 1);
});

test("한국 서머타임 전환 시각을 처리한다", () => {
  const skipped = ok({ date: "1987-05-10", time: "02:30" });
  assert.equal(new Date(skipped.utc).toISOString().slice(0, 16), "1987-05-09T17:30");
  assert.equal(skipped.warnings.length, 1);
  const twice = ok({ date: "1988-10-09", time: "02:30" });
  assert.equal(new Date(twice.utc).toISOString().slice(0, 16), "1988-10-08T16:30");
  assert.equal(twice.warnings.length, 1);
});

test("대략의 시간과 출생지를 adapter에 그대로 넘긴다", () => {
  const value = ok({ timePrecision: "approximate" });
  assert.equal(value.warnings.length, 1);
  assert.deepEqual([value.timePrecision, value.timeAssumed, value.latitude, value.longitude], ["approximate", false, 37.58, 127]);
});

test("잘못된 입력을 거부한다", () => {
  rejects("date", { date: "" });
  rejects("date", { date: "2001-02-30" });
  rejects("date", { date: "1919-12-31" });
  rejects("date", { date: "2027-01-01" }); // NOW 기준 미래
  rejects("date", { date: "2024-04-01", calendar: "lunar", leapMonth: true }); // 없는 윤달
  rejects("date", { date: "1994-04-07", calendar: "lunar" }); // 윤달 여부 없음
  rejects("time", { time: "24:00" });
  rejects("time", { time: null });
  rejects("place", { place: { ...seoul, latitude: Number.NaN } });
  rejects("place", { place: { ...seoul, longitude: 200 } });
  rejects("place", { place: { ...seoul, timezone: "Asia/Nowhere" } });
  rejects("mbti", { mbti: "" });
  rejects("mbti", { mbti: "ABCD" });
});

test("내장 도시의 좌표와 시간대가 모두 유효하다", () => {
  assert.ok(cities.length > 1000);
  const keys = new Set(cities.map(([label, , country]) => `${label}|${country}`));
  assert.equal(keys.size, cities.length, "같은 나라에 같은 이름의 도시");
  for (const [label, , country] of cities) if (country === "KR") assert.match(String(label), /^[가-힣 ]+$/);
  for (const [label, , , latitude, longitude, timezone] of cities as [string, string, string, number, number, string][]) {
    assert.ok(label && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 && isTimeZone(timezone), String(label));
  }
});
