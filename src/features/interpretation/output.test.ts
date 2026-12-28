/* eslint-disable @typescript-eslint/no-explicit-any -- 테스트에서 잘못된 출력을 만들기 위해 임의로 고친다 */
// P2: 출력의 구조 검증 테스트. 아래 '가상 출력'은 계약을 확인하기 위한 합성 데이터이며 실제 LLM의 해석 품질을 검증하지 않는다.
// 구조로 확인할 수 없는 것(근거의 의미를 정확히 해석했는지, 불확실성 표현의 적절성, 과장·단정 여부, 중복 해석, 톤)은 사람이 검토한다.
import assert from "node:assert/strict";
import { test } from "node:test";
import { POC_PROFILES, pocPayload } from "../../fixtures/knowledge/profiles.ts";
import type { BirthInput } from "../../lib/domain/types.ts";
import { calculateChart } from "../astrology/calculate-chart.ts";
import { selectKnowledge, validateKnowledgeBase } from "../knowledge/load.ts";
import { POC_BASE } from "../knowledge/poc-content.ts";
import { resolveBirth } from "../profile/resolve-birth.ts";
import { calculateSaju } from "../saju/calculate-saju.ts";
import { buildConditions, buildInput, type LlmInput } from "./input.ts";
import { OUTPUT_JSON_SCHEMA, validateInterpretation, type Interpretation, type OutputError } from "./output.ts";
import { buildPayload } from "./payload.ts";

const names = Object.keys(POC_PROFILES) as (keyof typeof POC_PROFILES)[];
const dev = () => selectKnowledge(validateKnowledgeBase(POC_BASE), "dev");
const SYS = { saju: "사주", astrology: "점성술", mbti: "MBTI" } as const;

// 가상 출력: 근거가 있는 체계마다 관점 하나, 서로 다른 두 체계의 안정적 근거로 공통점 하나.
function fake(input: LlmInput): Interpretation {
  const first = (system: string) => input.evidence.find((e) => e.system === system && e.basis === "computed" || e.system === system && e.basis === "self_reported")?.id ?? input.evidence.find((e) => e.system === system)?.id ?? "";
  const systems = ([...new Set(input.evidence.map((e) => e.system))] as (keyof typeof SYS)[]).sort();
  const a = first(systems[0]);
  const b = first(systems[1]);
  return {
    schemaVersion: "interpretation-1",
    archetype: { title: "[가상 출력] 제목", description: "[가상 출력] 요약", evidenceIds: [a, b], relationIds: [], knowledgeIds: [] },
    perspectives: systems.map((s) => ({ system: s, claims: [{ text: `[가상 출력] ${SYS[s]} 관점`, evidenceIds: [first(s)], relationIds: [], knowledgeIds: [] }], limitations: [], reflectionQuestion: "[가상 출력] 질문" })),
    intersections: [{ kind: "shared", theme: "[가상]", explanation: "[가상 출력]", evidenceIds: [a, b], relationIds: [], knowledgeIds: [], reflectionQuestion: "[가상 출력] 질문" }],
    limitations: ["[가상 출력] 상징적 해석이며 과학적으로 검증된 예측이 아닙니다."],
  };
}
const codes = (out: unknown, input: LlmInput): OutputError["code"][] => {
  const r = validateInterpretation(out, input);
  return r.ok ? [] : r.errors.map((e) => e.code);
};
const clone = <T,>(v: T): T => structuredClone(v);

test("가상 출력은 세 프로필 × A/B/C 입력 9개 모두에서 통과한다", () => {
  for (const n of names) {
    const { A, B, C } = buildConditions(pocPayload(n), dev());
    for (const input of [A, B, C]) assert.deepEqual(codes(fake(input), input), [], n);
  }
});

test("공통점·긴장이 없는 출력과 근거 부족(insufficient) 항목은 허용된다", () => {
  const { A } = buildConditions(pocPayload("정확한시간"), dev());
  const none = { ...fake(A), intersections: [] };
  assert.deepEqual(codes(none, A), []);
  const insufficient = { ...none, intersections: [{ kind: "insufficient", theme: "[가상]", explanation: "[가상 출력] 근거 부족", evidenceIds: ["mbti:type"], relationIds: [], knowledgeIds: [], reflectionQuestion: "[가상 출력] 질문" }] };
  assert.deepEqual(codes(insufficient, A), []);
});

test("스키마: 추가·누락 키, 잘못된 값, 빈 문자열, 한계 없음을 거부한다", () => {
  const { A } = buildConditions(pocPayload("정확한시간"), dev());
  const base = fake(A);
  const bad = (edit: (o: any) => void) => { const o: any = clone(base); edit(o); return codes(o, A); };
  assert.ok(bad((o) => (o.extra = 1)).includes("schema"));
  assert.ok(bad((o) => delete o.limitations).includes("schema"));
  assert.ok(bad((o) => (o.schemaVersion = "x")).includes("schema"));
  assert.ok(bad((o) => (o.archetype.title = "  ")).includes("schema"));
  assert.ok(bad((o) => (o.perspectives[0].system = "tarot")).includes("schema"));
  assert.ok(bad((o) => (o.intersections[0].kind = "common")).includes("schema"));
  assert.ok(bad((o) => (o.limitations = [])).includes("schema"));
  assert.ok(bad((o) => (o.perspectives[0].claims = [])).includes("schema"));
  assert.ok(bad((o) => delete o.perspectives[0].claims[0].relationIds).includes("schema"));
  assert.deepEqual(codes("문자열", A), ["schema"]);
});

test("스키마 상수의 필수 키와 가상 출력의 키가 일치한다", () => {
  const { A } = buildConditions(pocPayload("정확한시간"), dev());
  const out: any = fake(A);
  const sch: any = OUTPUT_JSON_SCHEMA;
  const same = (schema: any, value: any, path: string) => {
    if (schema.type === "object") assert.deepEqual(Object.keys(value).sort(), [...schema.required].sort(), path);
    if (schema.type === "object") for (const k of schema.required) same(schema.properties[k], value[k], `${path}.${k}`);
    if (schema.type === "array" && value.length && typeof schema.items === "object") same(schema.items, value[0], `${path}[]`);
  };
  same(sch, out, "$");
  assert.equal(sch.additionalProperties, false);
});

test("전달되지 않은 Evidence ID, 보류된 ID, 근거 누락을 거부한다", () => {
  const { A } = buildConditions(pocPayload("시간모름"), dev());
  const base = fake(A);
  const bad = (edit: (o: any) => void) => { const o: any = clone(base); edit(o); return codes(o, A); };
  assert.ok(bad((o) => (o.perspectives[0].claims[0].evidenceIds = ["saju:nope"])).includes("unknown_evidence"));
  assert.ok(bad((o) => o.perspectives[0].claims[0].evidenceIds.push("saju:hour")).includes("withheld_evidence")); // 시간 모름으로 보류
  assert.ok(bad((o) => (o.archetype.evidenceIds = ["astro:ascendant"])).includes("withheld_evidence"));
  assert.ok(bad((o) => (o.perspectives[0].claims[0].evidenceIds = [])).includes("missing_evidence"));
  assert.ok(bad((o) => (o.perspectives[0].claims[0].relationIds = ["r:saju:ten-god:year-stem"], o.perspectives[0].claims[0].evidenceIds = [])).includes("missing_evidence")); // 관계 ID가 Evidence를 대신하지 못한다
});

test("전달되지 않은 Relation·Knowledge ID를 거부한다(조건마다 전달된 것만 허용)", () => {
  const { A, B, C } = buildConditions(pocPayload("정확한시간"), dev());
  const first = fake(B).perspectives[0].system;
  const prefix = first === "astrology" ? "astro" : first;
  const linked = B.knowledge!.items.find((i) => i.id.startsWith(`k:${prefix}:`) && i.links.some((l) => "evidence" in l))!;
  const link = linked.links.find((l) => "evidence" in l)!;
  assert.ok("evidence" in link);
  const withK = (inp: LlmInput) => { const o = fake(inp); Object.assign(o.perspectives[0].claims[0], { evidenceIds: [link.evidence[0]], knowledgeIds: [linked.id] }); return o; };
  assert.deepEqual(codes(withK(B), B), []); // 전달되고 이어진 지식은 통과
  assert.ok(codes(withK(B), A).includes("unknown_knowledge")); // A에는 지식이 없다
  const onlyB = (B.knowledge?.items.map((i) => i.id) ?? []).find((id) => !C.knowledge?.items.some((i) => i.id === id)) as string;
  const forC = fake(C);
  forC.perspectives[0].claims[0].knowledgeIds = [onlyB]; // 예산에서 빠진 지식
  assert.ok(codes(forC, C).includes("unknown_knowledge")); // 예산에서 빠진 지식
  const rel = fake(A);
  rel.perspectives[0].claims[0].relationIds = ["r:saju:ten-god:nope-stem"];
  assert.ok(codes(rel, A).includes("unknown_relation"));
  const crossSystem = fake(B);
  crossSystem.perspectives.find((p) => p.system === "astrology")!.claims[0].relationIds = [B.relations[0].id];
  assert.ok(codes(crossSystem, B).includes("wrong_system"));
});

test("관점 안에서 다른 체계의 근거를 거부하고 관점 집합이 근거 체계와 같아야 한다", () => {
  const { A } = buildConditions(pocPayload("정확한시간"), dev());
  const mixed = fake(A);
  mixed.perspectives[0].claims[0].evidenceIds = ["mbti:type"];
  assert.ok(codes(mixed, A).includes("wrong_system"));
  const missing = fake(A);
  missing.perspectives = missing.perspectives.slice(1);
  assert.ok(codes(missing, A).includes("perspective_set"));
});

test("공통점·긴장은 두 체계 이상의 근거가 필요하다(한 체계만이면 거부)", () => {
  const { A } = buildConditions(pocPayload("정확한시간"), dev());
  for (const kind of ["shared", "tension"] as const) {
    const one = fake(A);
    one.intersections[0] = { ...one.intersections[0], kind, evidenceIds: ["astro:sun", "astro:moon"] };
    assert.ok(codes(one, A).includes("single_system"), kind);
  }
  const noEvidence = fake(A);
  noEvidence.intersections[0].evidenceIds = [];
  assert.ok(codes(noEvidence, A).includes("missing_evidence"));
});

test("reference_only 근거·관계는 공통점·긴장의 근거가 될 수 없다", () => {
  const { A } = buildConditions(pocPayload("시간모름"), dev()); // saju:day-master는 default_time
  const used = fake(A);
  used.intersections[0].evidenceIds = ["saju:day-master", "astro:sun"];
  assert.ok(codes(used, A).includes("reference_only"));
  const rel = fake(A);
  const ref = A.relations.find((r) => r.use === "reference_only")!;
  rel.intersections[0].relationIds = [ref.id];
  assert.ok(codes(rel, A).includes("reference_only"));
  const ok = fake(A);
  const combo = A.relations.find((r) => !r.use)!; // 갑기합: 연·월 천간이라 standard
  ok.intersections[0].relationIds = [combo.id];
  ok.intersections[0].evidenceIds = [...combo.evidence, "astro:sun"];
  assert.deepEqual(codes(ok, A), []);
  // 같은 근거라도 근거 부족(insufficient)을 밝히는 항목에서는 언급할 수 있다
  const insufficient = fake(A);
  insufficient.intersections[0] = { ...insufficient.intersections[0], kind: "insufficient", evidenceIds: ["saju:day-master"] };
  assert.deepEqual(codes(insufficient, A), []);
});

test("보조 근거(approximate_time)만으로 두 체계를 채운 교차는 거부한다", () => {
  const input: BirthInput = { date: "1994-05-17", calendar: "solar", time: "09:30", timePrecision: "approximate", place: { label: "t", latitude: 37.5683, longitude: 127, timezone: "Asia/Seoul" }, mbti: "INFJ" };
  const b = resolveBirth(input, Date.parse("2026-12-20T00:00:00Z"));
  assert.ok(b.ok);
  const A = buildInput(buildPayload({ birth: b.value, saju: calculateSaju(b.value), chart: calculateChart(b.value) }));
  const o = fake(A);
  o.intersections[0].evidenceIds = ["saju:hour", "astro:ascendant"]; // 둘 다 approximate_time
  assert.ok(codes(o, A).includes("supporting_only"));
  o.intersections[0].evidenceIds = ["saju:hour", "astro:ascendant", "mbti:type"]; // 안정적 체계는 MBTI 하나
  assert.ok(codes(o, A).includes("supporting_only"));
  o.intersections[0].evidenceIds = ["saju:year", "astro:sun", "saju:hour"];
  assert.deepEqual(codes(o, A), []);
});

test("참조 무결성: Relation은 원본 Evidence를 모두 포함해야 하고 Knowledge는 이어진 연결이 있어야 한다", () => {
  const { B } = buildConditions(pocPayload("정확한시간"), dev());
  const rel = B.relations.find((r) => r.id === "r:saju:ten-god:month-stem")!; // 편관: 일간 + 월주
  const claim = (o: Interpretation, c: Partial<Interpretation["perspectives"][0]["claims"][0]>) => {
    const p = o.perspectives.find((x) => x.system === "saju")!;
    p.claims[0] = { ...p.claims[0], ...c };
    return o;
  };
  assert.ok(codes(claim(fake(B), { evidenceIds: ["saju:month"], relationIds: [rel.id] }), B).includes("relation_unlinked")); // 일간 근거 누락
  assert.deepEqual(codes(claim(fake(B), { evidenceIds: rel.evidence, relationIds: [rel.id] }), B), []);
  // 존재하지만 이 주장과 이어지지 않는 지식
  const kid = "k:saju:stem:병"; // 시주 천간 근거(saju:hour)에만 이어진다
  assert.ok(B.knowledge?.items.some((i) => i.id === kid));
  assert.ok(codes(claim(fake(B), { evidenceIds: ["saju:month"], knowledgeIds: [kid] }), B).includes("knowledge_unlinked"));
  assert.deepEqual(codes(claim(fake(B), { evidenceIds: ["saju:hour"], knowledgeIds: [kid] }), B), []);
  // 관계 기반 지식: 연결된 Relation을 주장이 인용해야 한다
  const tg = "k:saju:ten-god:편관";
  assert.ok(codes(claim(fake(B), { evidenceIds: rel.evidence, knowledgeIds: [tg] }), B).includes("knowledge_unlinked"));
  assert.deepEqual(codes(claim(fake(B), { evidenceIds: rel.evidence, relationIds: [rel.id], knowledgeIds: [tg] }), B), []);
});

test("지식의 사용 범위는 주장에 실제로 이어진 연결만 기준으로 한다(합성 입력)", () => {
  const { B } = buildConditions(pocPayload("정확한시간"), dev());
  const input = clone(B);
  const item = input.knowledge!.items.find((i) => i.id === "k:astro:sign:쌍둥이자리")!; // 수성·금성 두 연결
  const venus = item.links.find((l) => "evidence" in l && l.role === "venus-sign");
  assert.ok(venus && "evidence" in venus);
  venus.use = "reference_only"; // 합성: 금성 연결만 참고용
  const o = fake(input);
  o.intersections[0] = { ...o.intersections[0], evidenceIds: ["astro:mercury", "mbti:type"], knowledgeIds: [item.id] };
  assert.deepEqual(codes(o, input), []); // 이어진 연결은 수성뿐이다
  o.intersections[0].evidenceIds = ["astro:venus", "mbti:type"];
  assert.ok(codes(o, input).includes("reference_only")); // 이어진 연결이 모두 참고용
  o.perspectives.find((p) => p.system === "astrology")!.claims[0].knowledgeIds = [item.id];
  o.perspectives.find((p) => p.system === "astrology")!.claims[0].evidenceIds = ["astro:venus"];
  o.intersections = [];
  assert.deepEqual(codes(o, input), []); // 개별 관점은 참고로 쓸 수 있다
});

test("archetype도 종합 결론이다: reference_only와 보조 근거만의 구성을 거부하되 개별 관점은 참고로 언급할 수 있다", () => {
  const { A } = buildConditions(pocPayload("시간모름"), dev());
  const o = fake(A);
  o.archetype.evidenceIds = ["saju:day-master", "astro:sun"];
  assert.ok(codes(o, A).includes("reference_only"));
  const rel = A.relations.find((r) => r.use === "reference_only")!;
  const o2 = fake(A);
  o2.archetype.evidenceIds = [...rel.evidence, "astro:sun"];
  o2.archetype.relationIds = [rel.id];
  assert.ok(codes(o2, A).includes("reference_only"));
  const o3 = fake(A);
  o3.perspectives.find((p) => p.system === "saju")!.claims[0].evidenceIds = ["saju:day-master"]; // 개별 관점의 참고 언급
  assert.deepEqual(codes(o3, A), []);
  const o4 = fake(A);
  o4.intersections[0] = { ...o4.intersections[0], kind: "insufficient", evidenceIds: ["saju:day-master"] };
  assert.deepEqual(codes(o4, A), []);
  // 보조 근거(approximate_time)만으로 된 archetype
  const input: BirthInput = { date: "1994-05-17", calendar: "solar", time: "09:30", timePrecision: "approximate", place: { label: "t", latitude: 37.5683, longitude: 127, timezone: "Asia/Seoul" }, mbti: "INFJ" };
  const b = resolveBirth(input, Date.parse("2026-12-20T00:00:00Z"));
  assert.ok(b.ok);
  const approx = buildInput(buildPayload({ birth: b.value, saju: calculateSaju(b.value), chart: calculateChart(b.value) }));
  const o5 = fake(approx);
  o5.archetype.evidenceIds = ["saju:hour", "astro:ascendant"];
  assert.ok(codes(o5, approx).includes("supporting_only"));
  o5.archetype.evidenceIds = ["saju:hour", "astro:sun"];
  assert.deepEqual(codes(o5, approx), []);
});
