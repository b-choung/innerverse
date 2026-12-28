import assert from "node:assert/strict";
import { test } from "node:test";
import { getTenGod } from "manseryeok";
import type { BirthInput } from "../../lib/domain/types.ts";
import { calculateChart } from "../astrology/calculate-chart.ts";
import { buildPayload, STEMS, type Basis, type PayloadEvidence } from "../interpretation/payload.ts";
import { resolveBirth } from "../profile/resolve-birth.ts";
import { calculateSaju } from "../saju/calculate-saju.ts";
import { ATTRIBUTE_SOURCES, attributeOf } from "./attributes.ts";
import { detectRelations, RELATION_SOURCES, tenGod } from "./relations.ts";

// 한국어 위키백과 '사주명리학' 십성 표(2026-12-27 열람). 행=일간(갑~계), 열=대상 천간(갑~계). 구현과 독립된 기대값이다.
const DOC = [
  "비견 겁재 식신 상관 편재 정재 편관 정관 편인 정인",
  "겁재 비견 상관 식신 정재 편재 정관 편관 정인 편인",
  "편인 정인 비견 겁재 식신 상관 편재 정재 편관 정관",
  "정인 편인 겁재 비견 상관 식신 정재 편재 정관 편관",
  "편관 정관 편인 정인 비견 겁재 식신 상관 편재 정재",
  "정관 편관 정인 편인 겁재 비견 상관 식신 정재 편재",
  "편재 정재 편관 정관 편인 정인 비견 겁재 식신 상관",
  "정재 편재 정관 편관 정인 편인 겁재 비견 상관 식신",
  "식신 상관 편재 정재 편관 정관 편인 정인 비견 겁재",
  "상관 식신 정재 편재 정관 편관 정인 편인 겁재 비견",
].map((r) => r.split(" "));

test("십성 100가지가 문서 표와 일치한다", () => {
  STEMS.forEach((d, i) => STEMS.forEach((t, j) => assert.equal(tenGod(d, t), DOC[i][j], `${d}→${t}`)));
});

test("십성이 계산 라이브러리 값과 일치하고 일간마다 10가지가 한 번씩 나온다", () => {
  for (const d of STEMS) {
    const names = STEMS.map((t) => tenGod(d, t));
    assert.equal(new Set(names).size, 10, d);
    STEMS.forEach((t, j) => assert.equal(names[j], getTenGod(d as never, t as never), `${d}→${t}`));
  }
});

test("방향과 음양 구분: 생하는 쪽/생받는 쪽, 극하는 쪽/극받는 쪽, 같은 오행의 음양", () => {
  const inverse: Record<string, string> = { 비견: "비견", 겁재: "겁재", 식신: "편인", 상관: "정인", 편재: "편관", 정재: "정관", 편관: "편재", 정관: "정재", 편인: "식신", 정인: "상관" };
  for (const d of STEMS) for (const t of STEMS) assert.equal(tenGod(t, d), inverse[tenGod(d, t)], `${d}↔${t}`); // 반대 방향은 짝 십성이다
  assert.equal(tenGod("갑", "병"), "식신"); // 갑(목)이 병(화)을 생함
  assert.equal(tenGod("병", "갑"), "편인"); // 병이 갑에게 생을 받음
  assert.equal(tenGod("갑", "무"), "편재"); // 갑이 무를 극함
  assert.equal(tenGod("무", "갑"), "편관"); // 무가 갑에게 극을 받음
  assert.equal(tenGod("갑", "을"), "겁재"); // 같은 오행, 음양 다름
  assert.throws(() => tenGod("자", "갑"));
});

// 합성 사주 evidence: 천간 위치별 값과 basis만 정한다(지지는 임의). 시험용 가상 입력이다.
const ev = (id: string, value: string, basis: Basis = "computed"): PayloadEvidence => ({ id, system: "saju", label: id, value, basis });
function chart(stems: Partial<Record<"year" | "month" | "day" | "hour", string>>, basis: Partial<Record<"year" | "month" | "day" | "hour", Basis>> = {}) {
  const pair = (s: string) => s + (attributeOf("stem", s)?.props.yinYang === "양" ? "자" : "축");
  const out: PayloadEvidence[] = [];
  for (const [pos, s] of Object.entries(stems) as ["year" | "month" | "day" | "hour", string][]) {
    out.push(ev(`saju:${pos}`, pair(s), basis[pos]));
    if (pos === "day") out.push(ev("saju:day-master", s + attributeOf("stem", s)?.props.element, basis.day));
  }
  return { evidence: out };
}
const byRid = (r: ReturnType<typeof detectRelations>) => Object.fromEntries(r.relations.map((x) => [x.rid, x]));

test("십성은 일간 대 연간·월간·시간이며 같은 천간이 여러 기둥에 있어도 위치별로 보존한다", () => {
  const { relations } = detectRelations(chart({ year: "경", month: "경", day: "갑", hour: "경" }));
  const tg = relations.filter((r) => r.kind === "ten-god");
  assert.deepEqual(tg.map((r) => r.rid), ["r:saju:ten-god:year-stem", "r:saju:ten-god:month-stem", "r:saju:ten-god:hour-stem"]);
  assert.ok(tg.every((r) => r.result === "편관"));
  assert.deepEqual(tg.map((r) => r.sources.map((s) => s.evidenceId)), [["saju:day-master", "saju:day", "saju:year"], ["saju:day-master", "saju:day", "saju:month"], ["saju:day-master", "saju:day", "saju:hour"]]);
  assert.ok(!relations.some((r) => r.rid.includes("day-stem"))); // 일간 자신은 대상이 아니다
});

test("천간합 5쌍을 탐지하고 위치 순서가 바뀌어도 같은 위치 쌍은 하나다", () => {
  for (const pair of ["갑기", "을경", "병신", "정임", "무계"]) {
    const [a, b] = [...pair];
    const ab = detectRelations(chart({ year: a, month: b }));
    const ba = detectRelations(chart({ year: b, month: a }));
    assert.deepEqual(ab.relations.map((r) => [r.rid, r.result]), [["r:saju:stem-combination:year-month", `${pair}합`]]);
    assert.deepEqual(ba.relations.map((r) => [r.rid, r.result]), [["r:saju:stem-combination:year-month", `${pair}합`]]);
  }
});

test("합이 아닌 조합과 같은 글자끼리는 관계를 만들지 않는다", () => {
  for (const [a, b] of [["갑", "을"], ["갑", "경"], ["갑", "갑"], ["기", "기"], ["갑", "무"], ["을", "기"]]) assert.equal(detectRelations(chart({ year: a, month: b })).relations.length, 0, a + b);
});

test("같은 글자가 여러 위치에 있으면 위치마다 별개의 합 관계를 보존한다", () => {
  const { relations } = detectRelations(chart({ year: "갑", month: "갑", day: "기", hour: "기" }));
  const combos = relations.filter((r) => r.kind === "stem-combination");
  assert.deepEqual(combos.map((r) => r.rid), ["r:saju:stem-combination:year-day", "r:saju:stem-combination:year-hour", "r:saju:stem-combination:month-day", "r:saju:stem-combination:month-hour"]);
  assert.equal(new Set(relations.map((r) => r.rid)).size, relations.length);
  assert.deepEqual(combos[0].sources.map((s) => s.evidenceId), ["saju:year", "saju:day-master", "saju:day"]);
});

test("일간과 일주의 천간이 어긋나면 일간이 걸린 관계를 만들지 않고 알린다", () => {
  const c = chart({ year: "갑", month: "기", day: "경" });
  c.evidence = c.evidence.map((e) => (e.id === "saju:day" ? ev("saju:day", "을축") : e)); // 일간 경 vs 일주 천간 을
  const r = detectRelations(c);
  assert.deepEqual(r.skipped, [{ reason: "day_master_mismatch" }]);
  assert.deepEqual(r.relations.map((x) => x.rid), ["r:saju:stem-combination:year-month"]); // 일간과 무관한 합은 유지
  const bad = chart({ year: "갑", day: "경" });
  bad.evidence = bad.evidence.map((e) => (e.id === "saju:day-master" ? ev("saju:day-master", "경수") : e)); // 오행 표기 불일치
  assert.deepEqual(detectRelations(bad).skipped, [{ reason: "day_master_mismatch" }]);
  const missing = { evidence: chart({ year: "갑", month: "기", day: "경" }).evidence.filter((e) => e.id !== "saju:day-master") };
  assert.deepEqual(detectRelations(missing).skipped, [{ reason: "day_master_missing" }]);
});

test("관계에 쓴 근거의 제한만 전파한다: 일간이 default_time이어도 연·월 합은 standard", () => {
  const r = byRid(detectRelations(chart({ year: "갑", month: "기", day: "무", hour: "임" }, { day: "default_time" })));
  assert.equal(r["r:saju:stem-combination:year-month"].use, "standard");
  assert.deepEqual(r["r:saju:stem-combination:year-month"].restrictions, []);
  const tg = r["r:saju:ten-god:year-stem"];
  assert.equal(tg.use, "reference_only");
  assert.deepEqual(tg.causes, ["default_time"]);
  assert.deepEqual(tg.sources, [{ evidenceId: "saju:day-master", basis: "default_time" }, { evidenceId: "saju:day", basis: "default_time" }, { evidenceId: "saju:year", basis: "computed" }]);
  assert.equal(r["r:saju:ten-god:month-stem"].use, "reference_only");
  assert.ok(!("r:saju:stem-combination:month-day" in r)); // 기-무는 합이 아니다
});

test("near_boundary와 approximate_time이 함께 있어도 관계마다 사용한 근거의 제한만 합친다", () => {
  const r = byRid(detectRelations(chart({ year: "갑", month: "경", day: "무", hour: "기" }, { year: "near_boundary", hour: "approximate_time" })));
  const yearHour = r["r:saju:stem-combination:year-hour"];
  assert.deepEqual(yearHour.causes, ["near_boundary", "approximate_time"]);
  assert.deepEqual(yearHour.restrictions, ["state_uncertainty", "supporting_only"]);
  assert.equal(yearHour.use, "conditional");
  assert.equal(r["r:saju:ten-god:month-stem"].use, "standard"); // 일간·월간은 computed
  assert.equal(r["r:saju:ten-god:year-stem"].use, "conditional");
  assert.deepEqual(r["r:saju:ten-god:year-stem"].restrictions, ["state_uncertainty"]);
});

test("일간과 일주의 값이 같고 basis가 다르면 두 근거의 제한을 모두 반영한다", () => {
  const c = chart({ year: "갑", month: "기", day: "경" });
  c.evidence = c.evidence.map((e) => (e.id === "saju:day" ? { ...e, basis: "near_boundary" as const } : e)); // 일간은 computed, 일주는 near_boundary
  const r = byRid(detectRelations(c));
  assert.deepEqual(r["r:saju:ten-god:year-stem"].restrictions, ["state_uncertainty"]);
  assert.equal(r["r:saju:ten-god:year-stem"].use, "conditional");
  assert.equal(r["r:saju:stem-combination:year-month"].use, "standard"); // 일간이 걸리지 않은 관계는 영향 없음
});

test("입력 순서가 달라도 결과가 같고 관계 ID는 유일하다", () => {
  const c = chart({ year: "갑", month: "기", day: "무", hour: "계" });
  const a = detectRelations(c);
  assert.deepEqual(detectRelations({ evidence: [...c.evidence].reverse() }), a);
  assert.equal(new Set(a.relations.map((r) => r.rid)).size, a.relations.length);
});

// 실제 계산기 → payload → 관계
const NOW = Date.parse("2026-12-20T00:00:00Z");
function real(over: Partial<BirthInput> = {}) {
  const input: BirthInput = { date: "1994-05-17", calendar: "solar", time: "09:30", timePrecision: "exact", place: { label: "t", latitude: 37.5683, longitude: 127, timezone: "Asia/Seoul" }, mbti: "INFJ", ...over };
  const b = resolveBirth(input, NOW);
  assert.ok(b.ok);
  const payload = buildPayload({ birth: b.value, saju: calculateSaju(b.value), chart: calculateChart(b.value) });
  return { payload, detected: detectRelations(payload) };
}

test("정확한 시간 명식: 십성 3개이고 모두 standard, 계산기 십성과 일치한다", () => {
  const { payload, detected } = real();
  const tg = detected.relations.filter((r) => r.kind === "ten-god");
  assert.deepEqual(tg.map((r) => r.rid), ["r:saju:ten-god:year-stem", "r:saju:ten-god:month-stem", "r:saju:ten-god:hour-stem"]);
  assert.ok(detected.relations.every((r) => r.use === "standard" && r.causes.length === 0));
  const dm = payload.evidence.find((e) => e.id === "saju:day-master")?.value[0] ?? "";
  for (const r of tg) {
    const pos = r.rid.split(":")[3].split("-")[0];
    const stem = payload.evidence.find((e) => e.id === `saju:${pos}`)?.value[0] ?? "";
    assert.equal(r.result, getTenGod(dm as never, stem as never));
  }
  assert.deepEqual(detected.skipped, []);
});

test("시간 모름 명식: 시주 관계가 없고 일간이 걸린 관계만 reference_only다", () => {
  const { detected } = real({ time: null, timePrecision: "unknown" });
  assert.ok(!detected.relations.some((r) => r.rid.includes("hour")));
  assert.deepEqual(detected.relations.filter((r) => r.kind === "ten-god").map((r) => r.rid), ["r:saju:ten-god:year-stem", "r:saju:ten-god:month-stem"]);
  for (const r of detected.relations) {
    const usesDay = r.sources.some((s) => s.evidenceId === "saju:day-master");
    assert.equal(r.use, usesDay ? "reference_only" : "standard", r.rid);
    assert.deepEqual(r.causes, usesDay ? ["default_time"] : []);
  }
});

test("대략의 시간 명식: 시주가 걸린 관계는 approximate_time 제한을 받는다", () => {
  const { detected } = real({ timePrecision: "approximate" });
  const hour = detected.relations.find((r) => r.rid === "r:saju:ten-god:hour-stem");
  assert.ok(hour);
  assert.equal(hour.use, "conditional");
  assert.deepEqual(hour.restrictions, ["state_uncertainty", "supporting_only"]);
});

test("규칙 출처는 존재하는 출처를 가리킨다", () => {
  const ids = new Set(ATTRIBUTE_SOURCES.map((s) => s.id));
  for (const r of RELATION_SOURCES) assert.ok(ids.has(r.sourceId));
});
