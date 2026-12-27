import assert from "node:assert/strict";
import { test } from "node:test";
import { EARTHLY_BRANCHES, HEAVENLY_STEMS, getEarthlyBranchElement, getEarthlyBranchYinYang, getHeavenlyStemElement, getHeavenlyStemYinYang } from "manseryeok";
import { calculateChart } from "../astrology/calculate-chart.ts";
import { SIGNS } from "../astrology/calculate-chart.ts";
import { SPEC } from "../interpretation/payload.ts";
import { resolveBirth } from "../profile/resolve-birth.ts";
import { calculateSaju } from "../saju/calculate-saju.ts";
import { ATTRIBUTES, ATTRIBUTE_SOURCES, attributeOf, splitGanji } from "./attributes.ts";
import { validateKnowledgeBase } from "./load.ts";

const count = (type: string) => ATTRIBUTES.filter((a) => a.subject.type === type).length;

test("천간 10, 지지 12, 별자리 12가 모두 정의되고 aid가 유일하다", () => {
  assert.deepEqual([count("stem"), count("branch"), count("sign")], [10, 12, 12]);
  assert.equal(new Set(ATTRIBUTES.map((a) => a.aid)).size, 34);
  for (const a of ATTRIBUTES) assert.ok(a.aid.startsWith(`a:${a.system === "saju" ? "saju" : "astro"}:${a.subject.type}:`), a.aid);
});

test("출처 목록은 형식이 유효하고 모든 참조가 존재한다", () => {
  validateKnowledgeBase({ sources: ATTRIBUTE_SOURCES, knowledge: [] });
  const ids = new Set(ATTRIBUTE_SOURCES.map((s) => s.id));
  for (const a of ATTRIBUTES) for (const r of a.sources) assert.ok(ids.has(r.sourceId), a.aid);
});

test("허용 값 이외의 입력은 undefined이고 추정하지 않는다", () => {
  for (const [t, k] of [["stem", "자"], ["branch", "갑"], ["stem", ""], ["sign", "양"], ["sign", "Aries"], ["stem", "toString"], ["branch", "__proto__"]] as const) assert.equal(attributeOf(t, k), undefined, `${t}:${k}`);
  for (const g of ["갑축", "갑", "갑자자", "", "자갑", "을자"]) assert.equal(splitGanji(g), undefined, g); // 음양이 다른 조합 포함
});

// 아래 두 테스트는 표의 외부 기준(manseryeok 라이브러리)과 대조한다. 내부 일관성이며 문헌 기준의 정확성 검증이 아니다.
test("천간·지지 속성이 계산 라이브러리 값과 일치한다", () => {
  assert.equal(HEAVENLY_STEMS.length, 10);
  assert.equal(EARTHLY_BRANCHES.length, 12);
  for (const s of HEAVENLY_STEMS) assert.deepEqual(attributeOf("stem", s)?.props, { element: getHeavenlyStemElement(s), yinYang: getHeavenlyStemYinYang(s) }, s);
  for (const b of EARTHLY_BRANCHES) assert.deepEqual(attributeOf("branch", b)?.props, { element: getEarthlyBranchElement(b), yinYang: getEarthlyBranchYinYang(b) }, b);
});

test("60갑자 분해가 일관되고 payload가 허용하는 일주 값과 같은 집합이다", () => {
  const allowed = [...SPEC["saju:day"].values];
  assert.equal(allowed.length, 60);
  for (const g of allowed) assert.ok(splitGanji(g), g);
  const all = [...HEAVENLY_STEMS].flatMap((s) => [...EARTHLY_BRANCHES].map((b) => s + b)).filter((g) => splitGanji(g));
  assert.deepEqual(new Set(all), new Set(allowed)); // 표로 만든 60개가 payload 허용 값과 같다
});

test("계산기 출력의 기둥 속성이 표와 일치한다", () => {
  const NOW = Date.parse("2026-12-20T00:00:00Z");
  let checked = 0;
  for (let d = 0; d < 400; d += 7) {
    const date = new Date(Date.UTC(1985, 0, 1 + d)).toISOString().slice(0, 10);
    const b = resolveBirth({ date, calendar: "solar", time: "10:30", timePrecision: "exact", place: { label: "t", latitude: 37.5, longitude: 127, timezone: "Asia/Seoul" }, mbti: "INFJ" }, NOW);
    assert.ok(b.ok);
    const saju = calculateSaju(b.value).data;
    assert.ok(saju);
    for (const k of ["year", "month", "day", "hour"] as const) {
      const parts = splitGanji(saju[k].ganji);
      assert.ok(parts, saju[k].ganji);
      assert.deepEqual([parts.stem.props.element, parts.branch.props.element], saju[k].elements);
      assert.deepEqual([parts.stem.props.yinYang, parts.branch.props.yinYang], saju[k].yinYang);
      checked++;
    }
    const chart = calculateChart(b.value).data;
    assert.ok(chart);
    for (const body of Object.values(chart.bodies)) assert.ok(attributeOf("sign", body.sign), body.sign);
  }
  assert.ok(checked > 200);
});

test("별자리 원소·양식: 구조 규칙과 문서에 기록한 대조 표를 모두 만족한다", () => {
  const props = SIGNS.map((s) => attributeOf("sign", s)?.props);
  // 구조: 같은 원소는 4칸 간격, 원소×양식 12조합이 정확히 한 번씩
  assert.equal(new Set(props.map((p) => `${p?.element}/${p?.modality}`)).size, 12);
  for (let i = 0; i < 8; i++) assert.equal(props[i]?.element, props[i + 4]?.element);
  // docs/KNOWLEDGE_BASE.md 5절(S-AS-2)에 적어 둔 열람 결과와 대조
  const doc = "양 불 활동|황소 흙 고정|쌍둥이 공기 변통|게 물 활동|사자 불 고정|처녀 흙 변통|천칭 공기 활동|전갈 물 고정|사수 불 변통|염소 흙 활동|물병 공기 고정|물고기 물 변통";
  for (const row of doc.split("|")) {
    const [name, element, modality] = row.split(" ");
    assert.deepEqual(attributeOf("sign", `${name}자리`)?.props, { element, modality }, name);
  }
});

test("지지 오행 대표값: 문서 기준 대조", () => {
  const doc = "자수 축토 인목 묘목 진토 사화 오화 미토 신금 유금 술토 해수";
  for (const x of doc.split(" ")) assert.equal(attributeOf("branch", x[0])?.props.element, x[1], x);
});
