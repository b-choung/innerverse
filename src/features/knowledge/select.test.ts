import assert from "node:assert/strict";
import { test } from "node:test";
import { lookupFixture } from "../../fixtures/knowledge/lookup.ts";
import type { BirthInput } from "../../lib/domain/types.ts";
import { calculateChart } from "../astrology/calculate-chart.ts";
import { buildPayload, type Basis, type Payload, type PayloadEvidence } from "../interpretation/payload.ts";
import { resolveBirth } from "../profile/resolve-birth.ts";
import { calculateSaju } from "../saju/calculate-saju.ts";
import { selectKnowledge, type KnowledgeBase } from "./load.ts";
import { lookup, type Lookup } from "./lookup.ts";
import { DEFAULT_ESTIMATED_TOKEN_BUDGET, estimateTokens, selectWithinBudget } from "./select.ts";

const NOW = Date.parse("2026-12-20T00:00:00Z");
function real(over: Partial<BirthInput> = {}): Payload {
  const input: BirthInput = { date: "1994-05-17", calendar: "solar", time: "09:30", timePrecision: "exact", place: { label: "t", latitude: 37.5683, longitude: 127, timezone: "Asia/Seoul" }, mbti: "INFJ", ...over };
  const b = resolveBirth(input, NOW);
  assert.ok(b.ok);
  return buildPayload({ birth: b.value, saju: calculateSaju(b.value), chart: calculateChart(b.value) });
}
// 길이가 다양한 가상 문장(실제 해석이 아니다). 세 항목마다 extended가 있다.
function sized(base: KnowledgeBase = lookupFixture()): KnowledgeBase {
  base.knowledge.forEach((k, i) => {
    k.text = { core: `[가상 fixture] ${"가".repeat(10 + ((i * 7) % 50))}`, ...(i % 3 === 0 ? { extended: `[가상 fixture] ${"나".repeat(80)}` } : {}) };
  });
  return base;
}
const found = (payload = real(), base = sized()): Lookup => lookup(payload, selectKnowledge(base, "dev"));
const ev = (id: string, value: string, basis: Basis = "computed"): PayloadEvidence => ({ id, system: id.startsWith("astro") ? "astrology" : id.startsWith("mbti") ? "mbti" : "saju", label: id, value, basis });
const synth = (...evidence: PayloadEvidence[]): Payload => ({ schemaVersion: "payload-1", evidence, withheld: [] });

test("추정 공식: ASCII 0.3, 그 밖 1, 올림. 실제 토큰 수가 아니다", () => {
  assert.equal(estimateTokens(""), 0);
  assert.equal(estimateTokens("가나다"), 3);
  assert.equal(estimateTokens("abcd"), 2); // 1.2 → 2
  assert.equal(DEFAULT_ESTIMATED_TOKEN_BUDGET, 1500);
});

test("충분한 예산에서는 조회된 자료가 모두 유지되고 상태는 within이다", () => {
  const f = found();
  const s = selectWithinBudget(f, 1e6);
  assert.deepEqual(s.items, f.items);
  assert.deepEqual(s.omitted, []);
  assert.equal(s.budget.status, "within");
  assert.equal(s.budget.estimatedTokensBefore, s.budget.estimatedTokensAfter);
  assert.equal(s.budget.reason, undefined);
});

test("예산이 줄면 extended부터 빠지고 그다음 항목이 빠지며, 작은 예산의 선택은 큰 예산의 부분집합이다", () => {
  const f = found();
  const full = selectWithinBudget(f, 1e6).budget.estimatedTokensAfter;
  let previous = new Set(f.items.map((i) => i.kid));
  let sawExtended = false;
  let sawItem = false;
  for (const budget of [full - 1, Math.floor(full * 0.8), Math.floor(full * 0.6), Math.floor(full * 0.4), Math.floor(full * 0.2)]) {
    const s = selectWithinBudget(f, budget);
    assert.equal(s.budget.estimatedTokenBudget, budget);
    if (s.budget.status === "within") assert.ok(s.budget.estimatedTokensAfter <= budget);
    else assert.ok(s.budget.estimatedTokensAfter > budget); // 초과를 준수로 보고하지 않는다
    const kids = new Set(s.items.map((i) => i.kid));
    assert.ok([...kids].every((k) => previous.has(k)));
    previous = kids;
    if (s.omitted.some((o) => o.what === "extended")) sawExtended = true;
    if (s.omitted.some((o) => o.what === "item")) sawItem = true;
    // extended가 먼저: 항목이 빠진 결과에는 남은 항목의 extended가 모두 제거되어 있다
    if (s.omitted.some((o) => o.what === "item")) assert.ok(s.items.every((i) => i.text.extended === undefined));
    for (const o of s.omitted.filter((x) => x.what === "extended")) {
      const kept = s.items.find((i) => i.kid === o.kid); // 항목째 빠지지 않았다면 core는 유지
      if (kept) assert.ok(kept.text.core);
    }
  }
  assert.ok(sawExtended && sawItem);
});

test("제외 순서: 세대 천체와 reference_only뿐인 항목이 먼저 빠지고 일반 항목은 나중이다", () => {
  const f = found();
  const full = selectWithinBudget(f, 1e6).budget.estimatedTokensAfter;
  let budget = full;
  while (!selectWithinBudget(f, budget).omitted.some((o) => o.what === "item")) budget -= 5; // 처음으로 항목이 빠지는 예산
  const s = selectWithinBudget(f, budget);
  const dropped = s.omitted.filter((o) => o.what === "item").map((o) => f.items.find((i) => i.kid === o.kid));
  assert.ok(dropped.length > 0);
  const tierOf = (i = dropped[0]) => (i?.links.every((l) => ["uranus", "neptune", "pluto"].includes(l.role.replace(/-sign$/, ""))) ? 0 : 2);
  assert.equal(tierOf(dropped[0]), 0); // 첫 제외는 세대 천체 근거뿐인 항목
});

test("reference_only 연결이 섞인 항목은 reference_only뿐인 항목보다 늦게 제외된다", () => {
  const p = synth(ev("saju:year", "갑자"), ev("saju:day", "갑자", "default_time"), ev("saju:day-master", "갑목", "default_time"));
  const f = lookup(p, selectKnowledge(sized(), "dev"));
  const mixed = f.items.find((i) => i.kid === "k:saju:stem:갑");
  assert.deepEqual(mixed?.links.map((l) => l.use).sort(), ["reference_only", "standard"]);
  const s = selectWithinBudget(f, 1);
  const order = s.omitted.filter((o) => o.what === "item").map((o) => o.kid);
  assert.ok(order.indexOf("k:saju:day-master:갑") < order.indexOf("k:saju:stem:갑"));
  assert.ok(order.indexOf("k:saju:ten-god:비견") < order.indexOf("k:saju:stem:갑")); // 관계 항목이라는 이유로 낮추지 않고 연결의 use로 정한다
});

test("필수 항목만으로 예산을 넘으면 초과 상태와 사유를 반환하고 체계별 최소 항목을 유지한다", () => {
  const f = found();
  const s = selectWithinBudget(f, 1);
  assert.equal(s.budget.status, "exceeded");
  assert.equal(s.budget.reason, "required_items_exceed_budget");
  assert.ok(s.budget.estimatedTokensAfter > 1);
  assert.deepEqual(Object.values(s.systems).map((x) => x.selected), [1, 1, 1]);
  assert.ok(s.systems.saju.candidates > 1);
  // 남긴 항목의 연결과 제한은 원본 그대로
  for (const i of s.items) assert.deepEqual(i.links, f.items.find((x) => x.kid === i.kid)?.links);
});

test("선택된 관계 지식은 원본 관계와 근거를 유지하고, 빠진 관계 지식의 관계는 보내지 않는다", () => {
  const f = found();
  const full = selectWithinBudget(f, 1e6);
  assert.deepEqual(full.relations.map((r) => r.rid), f.relations.map((r) => r.rid)); // 관계 지식이 모두 선택되면 관계도 모두
  for (const budget of [1e6, 900, 500, 200, 1]) {
    const s = selectWithinBudget(f, budget);
    const wanted = new Set(s.items.flatMap((i) => i.links.flatMap((l) => ("relationId" in l.from ? [l.from.relationId] : []))));
    assert.deepEqual(new Set(s.relations.map((r) => r.rid)), wanted, String(budget));
    for (const r of s.relations) assert.deepEqual(r, f.relations.find((x) => x.rid === r.rid));
  }
});

test("자료가 없는 체계는 채우지 않고, missing·unavailable·omitted를 구분한다", () => {
  const p = real();
  const noMbti = sized();
  noMbti.knowledge = noMbti.knowledge.filter((k) => k.system !== "mbti");
  const s = selectWithinBudget(lookup(p, selectKnowledge(noMbti, "dev")), 1);
  assert.deepEqual(s.systems.mbti, { candidates: 0, selected: 0 });
  assert.ok(s.missing.some((g) => g.system === "mbti"));
  assert.ok(!s.items.some((i) => i.system === "mbti"));
  assert.ok(s.omitted.length > 0 && s.omitted.every((o) => o.reason === "estimated_budget"));
  assert.deepEqual(s.unavailable, []);

  const pub = selectWithinBudget(lookup(p, selectKnowledge(lookupFixture("fixture", "approved"), "public")), 1500); // 공개 승인 자료 없음
  assert.deepEqual(pub.items, []);
  assert.deepEqual(Object.values(pub.systems), [{ candidates: 0, selected: 0 }, { candidates: 0, selected: 0 }, { candidates: 0, selected: 0 }]);
  assert.ok(pub.unavailable.length > 0 && pub.missing.length === 0 && pub.omitted.length === 0);
  assert.equal(pub.budget.status, "within");
});

test("입력 순서가 달라도 결과가 같고 잘못된 예산은 거부한다", () => {
  const p = real();
  const base = sized();
  const a = selectWithinBudget(lookup(p, selectKnowledge(base, "dev")), 700);
  const reversed = selectWithinBudget(lookup({ ...p, evidence: [...p.evidence].reverse() }, selectKnowledge({ ...base, knowledge: [...base.knowledge].reverse() }, "dev")), 700);
  assert.deepEqual(reversed, a);
  for (const b of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) assert.throws(() => selectWithinBudget(found(), b));
});
