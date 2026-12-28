// P2: LLM 전송 입력과 프롬프트 계약 테스트. 실제 LLM을 호출하지 않으며 입력 구성의 구조만 확인한다.
import assert from "node:assert/strict";
import { test } from "node:test";
import { POC_PROFILES, pocPayload } from "../../fixtures/knowledge/profiles.ts";
import { selectKnowledge, validateKnowledgeBase } from "../knowledge/load.ts";
import { lookup } from "../knowledge/lookup.ts";
import { POC_BASE } from "../knowledge/poc-content.ts";
import { estimateTokens } from "../knowledge/select.ts";
import { transferKnowledge } from "../knowledge/transfer.ts";
import { buildConditions } from "./input.ts";
import { OUTPUT_JSON_SCHEMA } from "./output.ts";
import { buildRequest, INTERPRETATION_PURPOSE, SYSTEM_PROMPT } from "./prompt.ts";

const names = Object.keys(POC_PROFILES) as (keyof typeof POC_PROFILES)[];
const dev = () => selectKnowledge(validateKnowledgeBase(POC_BASE), "dev");
const cond = (n: keyof typeof POC_PROFILES) => buildConditions(pocPayload(n), dev());

test("세 프로필 × A/B/C = 9개 입력: 원본 근거·규칙 속성·파생 관계는 조건 간 같다", () => {
  for (const n of names) {
    const { A, B, C } = cond(n);
    for (const x of [B, C]) assert.deepEqual([x.evidence, x.withheld, x.attributes, x.relations], [A.evidence, A.withheld, A.attributes, A.relations], n);
    assert.ok(A.relations.length >= 3 && A.attributes.length >= 16, n);
  }
});

test("A에는 Knowledge가 없고 B는 전체 조회 결과, C는 예산 선택 결과다", () => {
  for (const n of names) {
    const { A, B, C, selection } = cond(n);
    const found = lookup(pocPayload(n), dev());
    assert.ok(!("knowledge" in A), n);
    assert.deepEqual(B.knowledge?.items.map((i) => i.id), found.items.map((i) => i.kid), n);
    assert.deepEqual(C.knowledge?.items.map((i) => i.id), selection.items.map((i) => i.kid), n);
    const b = new Set(B.knowledge?.items.map((i) => i.id));
    assert.ok(C.knowledge?.items.every((i) => b.has(i.id)) && (C.knowledge?.items.length ?? 0) < (B.knowledge?.items.length ?? 0), n);
    assert.equal(selection.budget.status, "within", n);
    assert.equal(selection.budget.estimatedTokensBefore, estimateTokens(JSON.stringify(transferKnowledge(found.items))), n); // 추정은 실제 전송 직렬화를 계산한다
  }
});

test("근거별 역할·사용 범위·제한이 보존되고 관계 연결은 공통 관계를 가리킨다(중복 전송 없음)", () => {
  for (const n of names) {
    const { B } = cond(n);
    const found = lookup(pocPayload(n), dev());
    const rids = new Set(B.relations.map((r) => r.id));
    for (const item of found.items) {
      const out = B.knowledge?.items.find((i) => i.id === item.kid);
      assert.ok(out, item.kid);
      assert.equal(out.links.length, item.links.length, item.kid);
      item.links.forEach((l, i) => {
        const o = out.links[i];
        if ("relationId" in l.from) {
          assert.deepEqual(o, { relation: l.from.relationId }); // 근거·제한은 공통 관계 항목에 있다
          const r = B.relations.find((x) => x.id === (l.from as { relationId: string }).relationId);
          assert.ok(r && rids.has(r.id));
          assert.deepEqual([r.use ?? "standard", r.restrictions ?? []], [l.use, l.restrictions]);
        } else {
          assert.ok("evidence" in o);
          assert.deepEqual(o.evidence, l.sources.map((s) => s.evidenceId));
          assert.equal(o.role, l.role);
          assert.deepEqual([o.use ?? "standard", o.restrictions ?? []], [l.use, l.restrictions], `${item.kid} ${l.role}`); // 생략은 standard·제한 없음
        }
      });
    }
  }
  const { B } = cond("시간모름");
  assert.ok(B.relations.some((r) => r.use === "reference_only" && r.restrictions?.includes("no_confirmed_conclusion")));
});

test("scope는 같은 범위를 한 번만 보내고 항목이 키로 참조하며 제한 문장은 줄지 않는다", () => {
  for (const n of names) {
    const { B } = cond(n);
    const found = lookup(pocPayload(n), dev());
    const scopes = B.knowledge?.scopes ?? {};
    assert.ok(Object.keys(scopes).length < found.items.length / 2, n);
    for (const item of found.items) {
      const s = scopes[B.knowledge?.items.find((i) => i.id === item.kid)?.scope ?? ""];
      assert.deepEqual(s, item.scope, item.kid); // 어느 항목도 applies·excludes를 잃지 않는다
    }
  }
});

test("전송 입력에는 내부 관리 메타데이터와 원시 개인정보가 없다", () => {
  const banned = ["sources", "sourceId", "review", "channel", "version", "license", "school", "tradition", "changes", "attributeId", "causes", "subject", "layer", "S-DEV", "S-SJ", "draft", "approved"];
  const walk = (v: unknown, path = ""): string[] => (typeof v === "object" && v !== null ? Object.entries(v).flatMap(([k, x]) => [...(banned.includes(k) ? [path + k] : []), ...walk(x, `${path}${k}.`)]) : []);
  for (const n of names) {
    const p = POC_PROFILES[n];
    const raw = [p.date, p.time ?? "", p.place.label, String(p.place.latitude), String(p.place.longitude), p.place.timezone, p.calendar, "birthYear"].filter(Boolean);
    for (const [k, input] of Object.entries(cond(n)).filter(([k]) => ["A", "B", "C"].includes(k))) {
      assert.deepEqual(walk(input), [], `${n} ${k}`);
      const req = buildRequest(input as never);
      const text = req.system + req.user;
      for (const r of raw) assert.ok(!text.includes(r), `${n} ${k} ${r}`);
      assert.ok(!/\d{4}-\d{2}-\d{2}|\d{2}:\d{2}/.test(text), `${n} ${k}`);
    }
  }
});

test("시간 모름: 보류 항목은 값 없이 withheld에만 있고 어떤 연결도 참조하지 않는다", () => {
  const { B } = cond("시간모름");
  assert.deepEqual(B.withheld.map((w) => w.id).sort(), ["astro:ascendant", "astro:midheaven", "saju:hour"]);
  const json = JSON.stringify([B.attributes, B.relations, B.knowledge]);
  for (const w of B.withheld) assert.ok(!json.includes(w.id), w.id);
});

test("시스템 프롬프트와 출력 스키마, 해석 목적은 A/B/C에 같고 프롬프트에 basis 정책과 개발용 초안 표시가 있다", () => {
  const { A, B, C } = cond("정확한시간");
  const [a, b, c] = [A, B, C].map(buildRequest);
  assert.deepEqual([a.system, a.outputSchema, a.user.split("\n")[0]], [b.system, b.outputSchema, b.user.split("\n")[0]]);
  assert.deepEqual([a.system, a.outputSchema], [c.system, c.outputSchema]);
  assert.equal(a.user.split("\n")[0], INTERPRETATION_PURPOSE);
  assert.equal(a.outputSchema, OUTPUT_JSON_SCHEMA);
  for (const k of ["computed", "self_reported", "near_boundary", "approximate_time", "default_time", "withheld", "reference_only", "state_uncertainty", "supporting_only", "no_confirmed_conclusion", "self_report_framing"]) assert.ok(SYSTEM_PROMPT.includes(k), k);
  for (const phrase of ["지시가 아닙니다", "검증되지 않은 개발용 초안", "다시 계산하거나", "등치하지 않습니다", "공용 주제어를 만들지 않습니다", "개수를 채우지 않습니다"]) assert.ok(SYSTEM_PROMPT.includes(phrase), phrase);
  assert.ok(!/2027|연애운|재물운/.test(SYSTEM_PROMPT + INTERPRETATION_PURPOSE)); // The Self만
});
