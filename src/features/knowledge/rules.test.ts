import assert from "node:assert/strict";
import { test } from "node:test";
import { SPEC } from "../interpretation/payload.ts";
import { BASIS_RULES, propagate } from "./rules.ts";
import type { Basis, RelationSource } from "./types.ts";

const src = (...bases: Basis[]): RelationSource[] => bases.map((basis, i) => ({ evidenceId: `e${i}`, basis }));

test("payload가 허용하는 모든 basis가 규칙표에 있다", () => {
  const used = new Set([...Object.values(SPEC)].flatMap((s) => [...s.bases]));
  for (const b of used) assert.ok(b in BASIS_RULES, b);
  assert.deepEqual(new Set(Object.keys(BASIS_RULES)), used); // 표에만 있는 basis도 없다
});

test("단일 근거는 표의 제한과 사용 범위를 그대로 돌려준다", () => {
  for (const [basis, rule] of Object.entries(BASIS_RULES) as [Basis, (typeof BASIS_RULES)[Basis]][]) {
    const r = propagate(src(basis));
    assert.deepEqual(r.restrictions, [...rule.restrictions].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)));
    assert.equal(r.use, rule.use);
    assert.deepEqual(r.causes, basis === "computed" ? [] : [basis]);
  }
});
const ORDER = ["state_uncertainty", "supporting_only", "no_confirmed_conclusion", "self_report_framing"];

test("여러 근거의 제한은 합집합이고 중복은 하나로 합친다", () => {
  const r = propagate(src("near_boundary", "approximate_time", "approximate_time", "computed"));
  assert.deepEqual(r.restrictions, ["state_uncertainty", "supporting_only"]);
  assert.deepEqual(r.causes, ["near_boundary", "approximate_time"]);
  assert.equal(r.use, "conditional");
});

test("default_time이 있으면 reference_only이고 다른 원인도 남는다", () => {
  const r = propagate(src("computed", "near_boundary", "default_time"));
  assert.equal(r.use, "reference_only");
  assert.deepEqual(r.restrictions, ["state_uncertainty", "no_confirmed_conclusion"]);
  assert.deepEqual(r.causes, ["near_boundary", "default_time"]);
});

test("입력 순서가 바뀌어도 결과가 같다", () => {
  const a = propagate(src("default_time", "self_reported", "approximate_time", "near_boundary"));
  const b = propagate(src("near_boundary", "approximate_time", "self_reported", "default_time"));
  assert.deepEqual(a, b);
});

test("self_reported는 불확실성이나 낮은 신뢰도로 다루지 않는다", () => {
  const r = propagate(src("self_reported", "computed"));
  assert.equal(r.use, "standard");
  assert.deepEqual(r.restrictions, ["self_report_framing"]);
  assert.ok(!r.restrictions.includes("state_uncertainty"));
});

test("근거가 없거나 basis가 아닌 값(withheld 등)은 거부한다", () => {
  assert.throws(() => propagate([]));
  assert.throws(() => propagate([{ evidenceId: "x", basis: "withheld" as Basis }]));
  assert.throws(() => propagate([{ evidenceId: "x", basis: "toString" as Basis }]));
});
