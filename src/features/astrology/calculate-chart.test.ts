import assert from "node:assert/strict";
import { test } from "node:test";
import { greenwichApparentSiderealTime, toTT, trueObliquity } from "celestine";
import reference from "../../fixtures/engine/reference.json" with { type: "json" };
import type { ResolvedBirth } from "../profile/resolve-birth.ts";
import { calculateChart } from "./calculate-chart.ts";

function chart(iso: string, patch: Partial<ResolvedBirth> = {}) {
  const birth: ResolvedBirth = {
    solarDate: iso.slice(0, 10), utc: Date.parse(iso), timeAssumed: false, timePrecision: "exact",
    latitude: 37.58, longitude: 127, timezone: "Asia/Seoul", mbti: "INFJ", warnings: [], ...patch,
  };
  const result = calculateChart(birth);
  assert.ok(result.data);
  return { ...result, data: result.data };
}
const arcminutes = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180) * 60;

test("행성 황경은 JPL과 0.1분각 이내다", () => {
  for (const { body, utc, lon } of reference.planets.cases) {
    const key = body.toLowerCase() as "sun";
    const actual = chart(`${utc.replace(" ", "T")}Z`).data.bodies[key].longitude;
    assert.ok(arcminutes(actual, lon) < 0.1, `${body} ${utc}: ${actual} != ${lon}`);
  }
});

test("상승궁과 중천은 구면천문 공식과 같다", () => {
  const rad = Math.PI / 180;
  for (const [latitude, longitude] of [[37.58, 127], [40.7, -74], [-33.9, 151.2], [0, 0]]) {
    for (const hour of ["00", "07", "13", "19"]) {
      const iso = `1994-05-17T${hour}:00Z`;
      const jd = Date.parse(iso) / 864e5 + 2440587.5;
      const t = (greenwichApparentSiderealTime(jd) + longitude) * rad;
      const e = trueObliquity(toTT(jd)) * rad;
      const mc = Math.atan2(Math.sin(t), Math.cos(t) * Math.cos(e)) / rad;
      const asc = Math.atan2(Math.cos(t), -(Math.sin(t) * Math.cos(e) + Math.tan(latitude * rad) * Math.sin(e))) / rad;
      const { data } = chart(iso, { latitude, longitude });
      assert.ok(data.ascendant && data.cusps);
      assert.ok(arcminutes(data.midheaven.longitude, mc) < 0.01, `MC ${iso} ${latitude}`);
      assert.ok(arcminutes(data.ascendant.longitude, asc) < 0.01, `ASC ${iso} ${latitude}`);
      assert.ok(arcminutes(data.cusps[0], asc) < 0.01 && arcminutes(data.cusps[9], mc) < 0.01);
    }
  }
});

test("극지방은 상승궁과 하우스를 내지 않는다", () => {
  const result = chart("1994-05-17T00:30Z", { latitude: 70 });
  assert.equal(result.status, "partial");
  assert.equal(result.data.ascendant, null);
  assert.equal(result.data.cusps, null);
  assert.ok(!result.evidence.some((e) => e.id === "astro:ascendant"));
  assert.equal(result.warnings.length, 1);
});

test("시간 모름: 상승궁·중천과 그날 별자리가 바뀌는 천체는 가정값이다", () => {
  const plain = chart("1994-05-17T03:00Z", { timeAssumed: true });
  assert.equal(plain.status, "partial");
  assert.deepEqual(plain.evidence.filter((e) => e.assumed).map((e) => e.id), ["astro:ascendant", "astro:midheaven"]);
  // 춘분 날에는 태양도 확정할 수 없다(2024-03-20 12:06 KST).
  assert.equal(chart("2024-03-20T03:00Z", { timeAssumed: true }).data.bodies.sun.assumed, true);
  assert.equal(chart("2024-03-21T03:00Z", { timeAssumed: true }).data.bodies.sun.assumed, false);
  // 달은 별자리를 넘는 날에만 가정값이다.
  const moon = [...Array(30)].map((_, i) => chart(`1994-05-${String(i % 28 + 1).padStart(2, "0")}T03:00Z`, { timeAssumed: true }).data.bodies.moon.assumed);
  assert.ok(moon.includes(true) && moon.includes(false));
});

test("별자리 경계 1분각 안쪽은 경고한다", () => {
  assert.match(chart("2024-03-20T03:06Z").warnings.join(), /태양/);
  assert.ok(!chart("2024-03-20T06:00Z").warnings.join().includes("태양"));
});
