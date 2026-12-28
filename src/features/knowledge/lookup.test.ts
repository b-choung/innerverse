import assert from "node:assert/strict";
import { test } from "node:test";
import { lookupFixture } from "../../fixtures/knowledge/lookup.ts";
import type { BirthInput } from "../../lib/domain/types.ts";
import { calculateChart } from "../astrology/calculate-chart.ts";
import { buildPayload, type Basis, type Payload, type PayloadEvidence } from "../interpretation/payload.ts";
import { resolveBirth } from "../profile/resolve-birth.ts";
import { calculateSaju } from "../saju/calculate-saju.ts";
import { KnowledgeValidationError, selectKnowledge } from "./load.ts";
import { lookup, lookupKnowledge, type Item, type Lookup } from "./lookup.ts";

const NOW = Date.parse("2026-12-20T00:00:00Z");
const SEOUL = { label: "t", latitude: 37.5683, longitude: 127, timezone: "Asia/Seoul" };
function real(over: Partial<BirthInput> = {}): Payload {
  const input: BirthInput = { date: "1994-05-17", calendar: "solar", time: "09:30", timePrecision: "exact", place: SEOUL, mbti: "INFJ", ...over };
  const b = resolveBirth(input, NOW);
  assert.ok(b.ok);
  return buildPayload({ birth: b.value, saju: calculateSaju(b.value), chart: calculateChart(b.value) });
}
const DEV = () => selectKnowledge(lookupFixture(), "dev");
const find = (r: Lookup, kid: string): Item => {
  const item = r.items.find((i) => i.kid === kid);
  assert.ok(item, kid);
  return item;
};
const ids = (item: Item) => item.links.map((l) => ("evidenceId" in l.from ? l.from.evidenceId : l.from.relationId) + "/" + l.role);

// 합성 payload: 지정한 evidence만 담는다(시험용 가상 입력).
const ev = (id: string, value: string, basis: Basis = "computed"): PayloadEvidence => ({ id, system: id.split(":")[0] === "astro" ? "astrology" : id.split(":")[0] === "mbti" ? "mbti" : "saju", label: id, value, basis });
const synth = (...evidence: PayloadEvidence[]): Payload => ({ schemaVersion: "payload-1", evidence, withheld: [] });

test("fixture 기준 조회 커버리지: 여러 명식에서 모든 조회 키에 항목이 있다(실제 콘텐츠 커버리지가 아님)", () => {
  const profiles: Partial<BirthInput>[] = [
    {}, { time: null, timePrecision: "unknown" }, { timePrecision: "approximate" }, { date: "2024-02-04", time: "17:27" }, { date: "1980-12-31", time: "23:50" },
    { place: { label: "t", latitude: 69.65, longitude: 18.96, timezone: "Europe/Oslo" }, date: "2000-06-21", time: "12:00" },
  ];
  for (const p of profiles) {
    const r = lookup(real(p), DEV());
    assert.deepEqual([r.missing, r.unavailable], [[], []], JSON.stringify(p));
    assert.ok(r.items.length > 20);
  }
});

test("유효한 갑자를 천간·지지로 나누어 조회하고 일간은 값과 역할을 따로 조회한다", () => {
  const r = lookup(real(), DEV()); // 갑술 기사 계묘 병진, 일간 계
  assert.deepEqual(ids(find(r, "k:saju:stem:갑")), ["saju:year/year-stem"]);
  assert.deepEqual(ids(find(r, "k:saju:branch:술")), ["saju:year/year-branch"]);
  assert.deepEqual(ids(find(r, "k:saju:stem:계")), ["saju:day-master/day-master"]);
  assert.deepEqual(ids(find(r, "k:saju:day-master:계")), ["saju:day-master/day-master"]);
  assert.deepEqual(ids(find(r, "k:saju:branch:묘")), ["saju:day/day-branch"]);
  assert.equal(find(r, "k:saju:stem:갑").links[0].attributeId, "a:saju:stem:갑");
  assert.ok(!r.items.some((i) => i.kid === "k:saju:day-master:갑")); // 연간 갑은 일간 역할이 아니다
});

test("십성·천간합 관계 지식은 관계 ID와 관계에 이미 적용된 제한을 그대로 가져온다", () => {
  const r = lookup(real({ time: null, timePrecision: "unknown" }), DEV());
  const item = find(r, "k:saju:ten-god:편관");
  const rel = r.relations.find((x) => x.rid === "r:saju:ten-god:month-stem");
  assert.ok(rel);
  const link = item.links[0];
  assert.deepEqual(link.from, { relationId: rel.rid });
  assert.deepEqual([link.sources, link.causes, link.restrictions, link.use], [rel.sources, rel.causes, rel.restrictions, rel.use]);
  assert.equal(link.use, "reference_only");
  const combo = find(r, "k:saju:stem-combination:갑기합").links[0]; // 연·월 합은 일간 제한을 받지 않는다
  assert.equal(combo.use, "standard");
  assert.deepEqual(combo.sources.map((s) => s.evidenceId), ["saju:year", "saju:month"]);
});

test("같은 지식이 서로 다른 basis에서 조회되면 본문은 하나고 연결은 근거별로 제한을 유지한다", () => {
  const r = lookup(synth(ev("saju:year", "갑자"), ev("saju:month", "갑자", "near_boundary"), ev("saju:day", "갑자", "default_time"), ev("saju:day-master", "갑목", "default_time")), DEV());
  assert.equal(r.items.filter((i) => i.kid === "k:saju:stem:갑").length, 1);
  const links = find(r, "k:saju:stem:갑").links;
  assert.deepEqual(links.map((l) => [l.role, l.use, l.restrictions]), [
    ["day-master", "reference_only", ["state_uncertainty", "no_confirmed_conclusion"]],
    ["month-stem", "conditional", ["state_uncertainty"]],
    ["year-stem", "standard", []],
  ]);
  assert.deepEqual(find(r, "k:saju:branch:자").links.map((l) => [l.role, l.use]), [["day-branch", "reference_only"], ["month-branch", "conditional"], ["year-branch", "standard"]]);
});

test("같은 별자리의 여러 천체와 상승궁·중천의 역할을 구분해 유지한다", () => {
  const r = lookup(synth(ev("astro:sun", "황소자리"), ev("astro:venus", "황소자리", "near_boundary"), ev("astro:ascendant", "황소자리", "approximate_time"), ev("astro:midheaven", "염소자리")), DEV());
  assert.deepEqual(find(r, "k:astro:sign:황소자리").links.map((l) => [l.role, l.use]), [["ascendant-sign", "conditional"], ["sun-sign", "standard"], ["venus-sign", "conditional"]]);
  assert.deepEqual(ids(find(r, "k:astro:planet:sun")), ["astro:sun/sun"]);
  assert.deepEqual(ids(find(r, "k:astro:angle:ascendant")), ["astro:ascendant/ascendant"]);
  assert.ok(!r.items.some((i) => ["k:astro:planet:ascendant", "k:astro:planet:midheaven"].includes(i.kid)));
  assert.ok(!r.items.some((i) => i.subject.type === "house" || i.subject.type === "aspect")); // payload에 없는 정보는 조회하지 않는다
});

test("MBTI는 유형과 네 선호 지표를 조회하고 지표는 같은 자기보고 근거에서 파생된다", () => {
  const r = lookup(synth(ev("mbti:type", "INFJ", "self_reported")), DEV());
  assert.deepEqual(r.items.map((i) => i.kid), ["k:mbti:preference:F", "k:mbti:preference:I", "k:mbti:preference:J", "k:mbti:preference:N", "k:mbti:type:INFJ"]);
  const roles = r.items.flatMap((i) => i.links.map((l) => l.role)).sort();
  assert.deepEqual(roles, ["preference-1", "preference-2", "preference-3", "preference-4", "type"]);
  for (const l of r.items.flatMap((i) => i.links)) {
    assert.deepEqual([l.from, l.use, l.restrictions, l.causes], [{ evidenceId: "mbti:type" }, "standard", ["self_report_framing"], ["self_reported"]]);
  }
});

test("보류된 Evidence는 조회도 누락 집계도 하지 않는다", () => {
  const r = lookup(real({ time: null, timePrecision: "unknown" }), DEV());
  const all = r.items.flatMap(ids).join(" ");
  for (const id of ["saju:hour", "astro:ascendant", "astro:midheaven"]) assert.ok(!all.includes(id), id);
  assert.deepEqual([r.missing, r.unavailable], [[], []]);
  assert.deepEqual(find(r, "k:saju:stem:계").links[0].use, "reference_only"); // default_time 일간은 참고용으로만 조회
});

test("일간·일주가 어긋나 관계가 생기지 않으면 관계 지식과 일주 지식을 조회하지 않는다", () => {
  const r = lookup(synth(ev("saju:year", "갑자"), ev("saju:month", "기축"), ev("saju:day", "을축"), ev("saju:day-master", "경금")), DEV());
  assert.deepEqual(r.skipped, [{ reason: "day_master_mismatch" }]);
  assert.deepEqual(r.items.map((i) => i.kid).filter((k) => k.includes("ten-god") || k.includes("day-master") || k.includes("day")), []);
  assert.ok(r.items.some((i) => i.kid === "k:saju:stem-combination:갑기합")); // 일간과 무관한 합은 조회된다
  assert.ok(!r.items.flatMap(ids).some((x) => x.includes("saju:day")));
});

test("없는 지식은 missing으로 알리고 비슷한 키로 대체하지 않는다", () => {
  const dropped = selectKnowledge(lookupFixture("fixture", "draft", (kid) => kid === "k:saju:stem:갑"), "dev");
  const r = lookup(real(), dropped);
  assert.ok(r.missing.some((g) => g.subject.type === "stem" && g.subject.key === "갑" && g.links[0].role === "year-stem"));
  assert.ok(!r.items.some((i) => i.kid === "k:saju:stem:갑"));
  assert.deepEqual(r.unavailable, []);
});

test("public: 승인 자료만 조회하고, 자료가 있어도 쓸 수 없으면 unavailable로 구분하며 대체하지 않는다", () => {
  const payload = real();
  const ok = lookup(payload, selectKnowledge(lookupFixture("content", "approved"), "public")); // 테스트용 가상 입력이며 실제 공개 콘텐츠가 아니다
  assert.equal(ok.mode, "public");
  assert.ok(ok.items.length > 20);
  assert.deepEqual([ok.missing, ok.unavailable], [[], []]);
  const fixtureOnly = lookup(payload, selectKnowledge(lookupFixture("fixture", "approved"), "public"));
  assert.deepEqual(fixtureOnly.items, []);
  assert.deepEqual(fixtureOnly.missing, []);
  assert.ok(fixtureOnly.unavailable.length > 20 && fixtureOnly.unavailable.every((g) => g.reason === "not_content"));
  const draft = lookup(payload, selectKnowledge(lookupFixture("content", "draft"), "public"));
  assert.deepEqual(draft.items, []);
  assert.ok(draft.unavailable.every((g) => g.reason === "not_approved"));
  assert.deepEqual(lookup(payload, selectKnowledge({ sources: [], knowledge: [] }, "public")).items, []); // 자료가 아예 없으면 전부 missing
  assert.ok(lookup(payload, selectKnowledge({ sources: [], knowledge: [] }, "public")).missing.length > 20);
});

test("입력 순서가 달라도 결과가 같다", () => {
  const p = real();
  const base = lookupFixture();
  const a = lookup(p, selectKnowledge(base, "dev"));
  const reversed = lookup({ ...p, evidence: [...p.evidence].reverse() }, selectKnowledge({ ...base, knowledge: [...base.knowledge].reverse() }, "dev"));
  assert.deepEqual(reversed, a);
});

test("허용되지 않은 값은 예외이고, 공개 진입점은 모드를 받지 않고 검증되지 않은 자료를 거부한다", () => {
  assert.throws(() => lookup(synth(ev("astro:sun", "Aries")), DEV()));
  assert.throws(() => lookup(synth(ev("mbti:type", "XXXX", "self_reported")), DEV()));
  assert.throws(() => lookup(synth(ev("saju:year", "갑축")), DEV()));
  assert.equal(lookupKnowledge.length, 2);
  assert.throws(() => lookupKnowledge(real(), { sources: [], knowledge: [{ kid: "x" }] }), KnowledgeValidationError);
});

test("공개 진입점은 production에서 dev 설정이어도 public이다", () => {
  const env = process.env as Record<string, string | undefined>;
  const saved = { m: env.KNOWLEDGE_MODE, n: env.NODE_ENV };
  env.KNOWLEDGE_MODE = "dev";
  env.NODE_ENV = "production";
  try {
    const r = lookupKnowledge(real(), lookupFixture());
    assert.equal(r.mode, "public");
    assert.deepEqual(r.items, []);
  } finally {
    if (saved.m === undefined) delete env.KNOWLEDGE_MODE;
    else env.KNOWLEDGE_MODE = saved.m;
    env.NODE_ENV = saved.n;
  }
});
