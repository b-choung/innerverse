// P1: 개발용 해석 자료(draft) 검증. 내용의 정확성이나 해석 품질은 검증하지 않는다. 구조, 조회 연결, 공개 모드 제외만 본다.
import assert from "node:assert/strict";
import { test } from "node:test";
import { POC_PROFILES, pocPayload } from "../../fixtures/knowledge/profiles.ts";
import { lookupFixture } from "../../fixtures/knowledge/lookup.ts";
import { KnowledgeValidationError, selectKnowledge, validateKnowledgeBase } from "./load.ts";
import { lookup } from "./lookup.ts";
import { POC_BASE } from "./poc-content.ts";
import { selectWithinBudget } from "./select.ts";

const names = Object.keys(POC_PROFILES) as (keyof typeof POC_PROFILES)[];
const dev = () => selectKnowledge(validateKnowledgeBase(POC_BASE), "dev");

test("자료는 스키마를 통과하고 content·draft이며 가상 표시나 검토 기록이 없다", () => {
  validateKnowledgeBase(POC_BASE);
  assert.equal(POC_BASE.knowledge.length, 52);
  for (const k of POC_BASE.knowledge) {
    assert.equal(k.channel, "content", k.kid);
    assert.equal(k.review.status, "draft", k.kid);
    assert.ok(!k.review.by, k.kid); // 검토자를 적지 않는다
    assert.ok(!k.text.core.startsWith("[가상"), k.kid);
    assert.ok(k.sources.some((r) => r.sourceId === "S-DEV-1" && r.support === "unchecked"), k.kid); // 작성자 초안임을 항상 밝힌다
    assert.ok(k.sources.every((r) => r.support !== "supports"), k.kid); // 내용을 뒷받침한다고 확인한 출처는 없다
  }
  assert.equal(new Set(POC_BASE.knowledge.map((k) => k.text.core)).size, 52); // 같은 문장 반복 없음
});

test("문장은 단정·보장 표현을 쓰지 않는다", () => {
  for (const k of POC_BASE.knowledge) for (const t of [k.text.core, k.text.extended ?? ""]) assert.ok(!/반드시|틀림없|항상|확실히|100%|운명이다/.test(t), `${k.kid}: ${t}`);
});

test("세 프로필의 모든 조회 키에 자료가 있다(누락·사용 불가 0)", () => {
  const used = new Set<string>();
  for (const n of names) {
    const s = lookup(pocPayload(n), dev());
    assert.deepEqual([s.missing, s.unavailable, s.skipped], [[], [], []], n);
    s.items.forEach((i) => used.add(i.kid));
  }
  assert.deepEqual([...used].sort(), POC_BASE.knowledge.map((k) => k.kid).sort()); // 필요한 키의 합집합만 작성했다
});

test("공개 모드에서는 개발용 자료가 하나도 조회되지 않고 미승인으로 기록된다", () => {
  const pub = selectKnowledge(validateKnowledgeBase(POC_BASE), "public");
  assert.equal(pub.items.length, 0);
  assert.ok(pub.excluded.every((x) => x.reason === "not_approved"));
  for (const n of names) {
    const s = lookup(pocPayload(n), pub);
    assert.deepEqual([s.items, s.missing], [[], []], n);
    assert.ok(s.unavailable.length > 0 && s.unavailable.every((g) => g.reason === "not_approved"), n);
  }
});

test("가상 fixture 자료와 한 목록에 합칠 수 없다(kid 공간이 같아 중복으로 거부)", () => {
  const merged = { sources: [...POC_BASE.sources.filter((s) => !lookupFixture().sources.some((f) => f.id === s.id)), ...lookupFixture().sources], knowledge: [...POC_BASE.knowledge, ...lookupFixture().knowledge] };
  assert.throws(() => validateKnowledgeBase(merged), (e) => e instanceof KnowledgeValidationError && /Knowledge ID 중복/.test(e.message));
});

test("1,500 추정 예산 선택에서도 남은 항목의 연결·제한과 관계가 보존된다", () => {
  for (const n of names) {
    const found = lookup(pocPayload(n), dev());
    const sel = selectWithinBudget(found, 1500);
    const before = new Map(found.items.map((i) => [i.kid, i.links]));
    for (const i of sel.items) assert.deepEqual(i.links, before.get(i.kid), `${n} ${i.kid}`);
    const rids = new Set(sel.relations.map((r) => r.rid));
    for (const l of sel.items.flatMap((i) => i.links)) if ("relationId" in l.from) assert.ok(rids.has(l.from.relationId), `${n} ${l.from.relationId}`);
  }
});
