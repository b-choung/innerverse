// K7: 생일 입력 → 계산 엔진 → payload → 속성·관계 → 조회 → 예산 선택 통합 테스트.
// 지식 자료는 가상 fixture이며 조회 커버리지만 본다. endpoint, 배포 환경의 접근 제어, 실제 전송 데이터 검증은 포함하지 않는다.
import assert from "node:assert/strict";
import { test } from "node:test";
import reference from "../../fixtures/engine/reference.json" with { type: "json" };
import { lookupFixture } from "../../fixtures/knowledge/lookup.ts";
import type { BirthInput } from "../../lib/domain/types.ts";
import { calculateChart } from "../astrology/calculate-chart.ts";
import { buildPayload, validatePayload, type Payload } from "../interpretation/payload.ts";
import { resolveBirth } from "../profile/resolve-birth.ts";
import { calculateSaju } from "../saju/calculate-saju.ts";
import { selectKnowledge } from "./load.ts";
import { lookup, type Link } from "./lookup.ts";
import { selectWithinBudget } from "./select.ts";

const NOW = Date.parse("2026-12-20T00:00:00Z");
const SEOUL = { label: "t", latitude: 37.5683, longitude: 127, timezone: "Asia/Seoul" };
function calc(over: Partial<BirthInput> = {}): Payload {
  const input: BirthInput = { date: "1994-05-17", calendar: "solar", time: "09:30", timePrecision: "exact", place: SEOUL, mbti: "INFJ", ...over };
  const b = resolveBirth(input, NOW);
  assert.ok(b.ok);
  const payload = buildPayload({ birth: b.value, saju: calculateSaju(b.value), chart: calculateChart(b.value) });
  assert.ok(validatePayload(payload).ok);
  return payload;
}
const DEV = () => selectKnowledge(lookupFixture(), "dev");
const run = (payload: Payload, budget = 1e6) => selectWithinBudget(lookup(payload, DEV()), budget);
const value = (p: Payload, id: string) => p.evidence.find((e) => e.id === id)?.value ?? "";
const linksOf = (s: ReturnType<typeof run>) => s.items.flatMap((i) => i.links);
const from = (l: Link) => ("evidenceId" in l.from ? l.from.evidenceId : l.from.relationId);

// 실제 계산기 프로필(합성 아님)
const [term] = reference.solarTerms.cases.filter((c) => c.lon === 315 && c.utc.startsWith("2024"));
const [springDate, springTime] = new Date(Date.parse(term.utc) + 9 * 36e5).toISOString().slice(0, 16).split("T");
const PROFILES: Record<string, Partial<BirthInput>> = {
  정확한시간: {},
  시간모름: { time: null, timePrecision: "unknown" },
  대략: { timePrecision: "approximate" },
  입춘경계: { date: springDate, time: springTime },
  날짜경계: { date: "1980-12-31", time: "23:50" },
  극지방: { place: { label: "트롬쇠", latitude: 70, longitude: 19, timezone: "Europe/Oslo" }, date: "2000-06-21", time: "12:00" },
};

test("모든 실제 프로필: ID 체계가 섞이지 않고 연결이 payload와 관계에 닿으며 본문은 한 번씩이다", () => {
  for (const [name, over] of Object.entries(PROFILES)) {
    const payload = calc(over);
    const s = run(payload);
    const evidenceIds = new Set(payload.evidence.map((e) => e.id));
    const rids = new Set(s.relations.map((r) => r.rid));
    assert.deepEqual([s.missing, s.unavailable, s.omitted], [[], [], []], name); // fixture 기준 조회 커버리지
    assert.equal(new Set(s.items.map((i) => i.kid)).size, s.items.length, name);
    for (const i of s.items) assert.ok(i.kid.startsWith("k:"), i.kid);
    for (const l of linksOf(s)) {
      if ("evidenceId" in l.from) assert.ok(evidenceIds.has(l.from.evidenceId), `${name} ${from(l)}`);
      else assert.ok(l.from.relationId.startsWith("r:") && rids.has(l.from.relationId), `${name} ${from(l)}`);
      if (l.attributeId) assert.ok(l.attributeId.startsWith("a:"), l.attributeId); // Attribute는 참고 연결이다
      for (const src of l.sources) assert.ok(evidenceIds.has(src.evidenceId), `${name} ${src.evidenceId}`); // 원본 Evidence ID 보존
    }
    // 보류된 Evidence는 어디에도 나오지 않는다
    for (const w of payload.withheld) {
      assert.ok(!linksOf(s).some((l) => l.sources.some((x) => x.evidenceId === w.id) || from(l) === w.id), `${name} ${w.id}`);
      assert.ok(!s.relations.some((r) => r.sources.some((x) => x.evidenceId === w.id)), `${name} ${w.id}`);
    }
  }
});

test("계산 결과와 조회 키가 일치한다(정확한 시간)", () => {
  const p = calc();
  const s = run(p);
  const has = (kid: string, evidenceId: string, role: string) => assert.ok(s.items.find((i) => i.kid === kid)?.links.some((l) => from(l) === evidenceId && l.role === role), `${kid} ${evidenceId}`);
  for (const pos of ["year", "month", "hour"]) has(`k:saju:stem:${value(p, `saju:${pos}`)[0]}`, `saju:${pos}`, `${pos}-stem`);
  for (const pos of ["year", "month", "day", "hour"]) has(`k:saju:branch:${value(p, `saju:${pos}`)[1]}`, `saju:${pos}`, `${pos}-branch`);
  has(`k:saju:day-master:${value(p, "saju:day-master")[0]}`, "saju:day-master", "day-master");
  for (const body of ["sun", "moon", "venus", "pluto"]) has(`k:astro:sign:${value(p, `astro:${body}`)}`, `astro:${body}`, `${body}-sign`);
  has("k:astro:angle:ascendant", "astro:ascendant", "ascendant");
  has("k:mbti:type:INFJ", "mbti:type", "type");
  assert.ok(s.relations.length >= 3 && s.relations.every((r) => r.use === "standard" && r.causes.length === 0));
});

test("시간 모름: 일간에서 온 관계만 reference_only이고 연·월 관계는 standard로 유지된다", () => {
  const p = calc(PROFILES.시간모름);
  const s = run(p);
  assert.ok(!s.relations.some((r) => r.rid.includes("hour")));
  for (const r of s.relations) assert.equal(r.use, r.sources.some((x) => x.evidenceId === "saju:day-master") ? "reference_only" : "standard", r.rid);
  const dm = s.items.find((i) => i.kid.startsWith("k:saju:day-master:"));
  assert.deepEqual(dm?.links.map((l) => l.use), ["reference_only"]);
  assert.ok(!s.items.some((i) => i.kid.includes("ascendant") && i.kid.includes("angle")));
});

test("대략의 시간: 시주·상승궁·중천 연결은 approximate_time 제한을 가진다", () => {
  const s = run(calc(PROFILES.대략));
  const hourLinks = linksOf(s).filter((l) => ["saju:hour", "astro:ascendant", "astro:midheaven"].includes(from(l)));
  assert.ok(hourLinks.length >= 4);
  for (const l of hourLinks) assert.deepEqual([l.use, l.restrictions], ["conditional", ["state_uncertainty", "supporting_only"]]);
  assert.ok(s.relations.filter((r) => r.rid.includes("hour")).every((r) => r.use === "conditional"));
});

test("입춘 경계: 연주·월주에서 온 연결에 near_boundary 제한이 붙고 다른 근거에는 번지지 않는다", () => {
  const p = calc(PROFILES.입춘경계);
  assert.equal(p.evidence.find((e) => e.id === "saju:year")?.basis, "near_boundary");
  const s = run(p);
  const year = linksOf(s).filter((l) => from(l) === "saju:year");
  assert.ok(year.length === 2 && year.every((l) => l.use === "conditional" && l.restrictions.join() === "state_uncertainty"));
  assert.ok(linksOf(s).filter((l) => from(l) === "saju:day-master").every((l) => l.use === "standard")); // 일간은 경계가 아니다
  for (const r of s.relations) assert.equal(r.use, r.sources.some((x) => x.basis === "near_boundary") ? "conditional" : "standard", r.rid);
});

test("날짜 경계(23:50): 계산이 끝까지 이어지고 연결이 유지된다", () => {
  const s = run(calc(PROFILES.날짜경계));
  assert.ok(s.items.length > 20 && s.missing.length === 0);
});

test("극지방: 상승궁은 not_computable로 보류되어 조회도 누락 집계도 없고 중천은 조회된다", () => {
  const p = calc(PROFILES.극지방);
  assert.ok(p.withheld.some((w) => w.id === "astro:ascendant" && w.reason === "not_computable"));
  const s = run(p);
  assert.ok(!s.items.some((i) => i.kid === "k:astro:angle:ascendant"));
  assert.ok(s.items.some((i) => i.kid === "k:astro:angle:midheaven"));
  assert.deepEqual([s.missing, s.unavailable], [[], []]);
});

// 합성 입력: 실제 계산 결과를 일부 고쳐 재현하기 어려운 오류를 만든다.
test("[합성] 시주만 engine_failed: 시주 연결과 시간 십성이 생기지 않고 누락으로 세지 않는다", () => {
  const p = calc();
  const hour = p.evidence.find((e) => e.id === "saju:hour");
  assert.ok(hour);
  const broken: Payload = { ...p, evidence: p.evidence.filter((e) => e.id !== "saju:hour"), withheld: [{ id: "saju:hour", label: hour.label, reason: "engine_failed" }] };
  assert.ok(validatePayload(broken).ok); // 허용된 보류 사유다
  const s = run(broken);
  assert.ok(!linksOf(s).some((l) => from(l).includes("hour")));
  assert.ok(!s.relations.some((r) => r.rid.includes("hour")));
  assert.deepEqual([s.missing, s.unavailable], [[], []]);
  assert.ok(s.items.some((i) => i.kid.startsWith("k:saju:ten-god:"))); // 연·월 십성은 유지
});

test("[합성] 일간과 일주가 어긋남: 관계와 일주·일간 조회가 없고 사유가 전달되며 예산 선택도 유지된다", () => {
  const p = calc();
  const bad: Payload = { ...p, evidence: p.evidence.map((e) => (e.id === "saju:day" ? { ...e, value: "을축" } : e)) };
  const s = run(bad, 700);
  assert.deepEqual(s.skipped, [{ reason: "day_master_mismatch" }]);
  assert.deepEqual(s.relations, []);
  assert.ok(!s.items.some((i) => i.kid.startsWith("k:saju:ten-god:") || i.kid.startsWith("k:saju:day-master:")));
  assert.ok(!linksOf(s).some((l) => l.sources.some((x) => x.evidenceId === "saju:day" || x.evidenceId === "saju:day-master")));
});

test("공개 승인 자료가 없으면 fixture·미승인 자료로 대체하지 않고 unavailable로 구분한다", () => {
  const p = calc();
  for (const base of [lookupFixture("fixture", "approved"), lookupFixture("content", "reviewed")]) {
    const s = selectWithinBudget(lookup(p, selectKnowledge(base, "public")), 1500);
    assert.deepEqual(s.items, []);
    assert.deepEqual(s.relations, []);
    assert.ok(s.unavailable.length > 20);
    assert.deepEqual([s.missing, s.omitted], [[], []]);
    assert.deepEqual(Object.values(s.systems).map((x) => x.candidates), [0, 0, 0]);
    assert.equal(s.budget.status, "within");
  }
});

test("예산이 매우 작아도 선택된 항목의 연결·제한·관계는 그대로이고 초과는 초과로 보고한다", () => {
  const p = calc();
  const full = run(p);
  const s = run(p, 1);
  assert.equal(s.budget.status, "exceeded");
  assert.equal(s.budget.reason, "required_items_exceed_budget");
  assert.deepEqual(Object.values(s.systems).map((x) => x.selected), [1, 1, 1]);
  for (const i of s.items) assert.deepEqual(i.links, full.items.find((x) => x.kid === i.kid)?.links);
  const wanted = new Set(linksOf(s).flatMap((l) => ("relationId" in l.from ? [l.from.relationId] : [])));
  assert.deepEqual(new Set(s.relations.map((r) => r.rid)), wanted);
  for (const r of s.relations) assert.deepEqual(r, full.relations.find((x) => x.rid === r.rid));
});

test("예산별로 선택하고 제한은 어떤 예산에서도 줄지 않는다. 같은 입력은 같은 결과다", () => {
  const p = calc(PROFILES.시간모름);
  const full = run(p);
  for (const budget of [1500, 800, 400, 1]) {
    const s = run(p, budget);
    assert.deepEqual(s, run({ ...p, evidence: [...p.evidence].reverse() }, budget));
    for (const i of s.items) assert.deepEqual(i.links, full.items.find((x) => x.kid === i.kid)?.links);
    assert.ok(s.budget.status === "within" ? s.budget.estimatedTokensAfter <= budget : s.budget.estimatedTokensAfter > budget);
  }
});
