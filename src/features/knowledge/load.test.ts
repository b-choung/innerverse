import assert from "node:assert/strict";
import { test } from "node:test";
import { FIXTURE_BASE, FIXTURE_SOURCES, knowledge } from "../../fixtures/knowledge/base.ts";
import { readdirSync, readFileSync } from "node:fs";
import { KnowledgeValidationError, loadKnowledge, resolveMode, reviewProblems, selectKnowledge, validateKnowledgeBase } from "./load.ts";

const clone = <T,>(v: T): T => structuredClone(v);
const base = (...extra: ReturnType<typeof knowledge>[]) => ({ sources: clone(FIXTURE_SOURCES), knowledge: [...clone(FIXTURE_BASE.knowledge), ...extra] });
const withOnly = (...k: ReturnType<typeof knowledge>[]) => ({ sources: clone(FIXTURE_SOURCES), knowledge: k });
const rejects = (data: unknown, pattern: RegExp) => assert.throws(() => validateKnowledgeBase(data), (e) => e instanceof KnowledgeValidationError && pattern.test(e.message));
const kids = (r: { items: { kid: string }[] }) => r.items.map((i) => i.kid);

test("모드 결정: 기본은 public, dev는 정확한 설정값과 비production에서만", () => {
  assert.equal(resolveMode(undefined, undefined), "public");
  assert.equal(resolveMode("dev", "development"), "dev");
  for (const v of ["DEV", "Dev", " dev", "development", "true", "1", ""]) assert.equal(resolveMode(v, "development"), "public", v);
  assert.equal(resolveMode("dev", "production"), "public");
});

const withEnv = (mode: string | undefined, nodeEnv: string, fn: () => void) => {
  const env = process.env as Record<string, string | undefined>;
  const saved = { m: env.KNOWLEDGE_MODE, n: env.NODE_ENV };
  if (mode === undefined) delete env.KNOWLEDGE_MODE;
  else env.KNOWLEDGE_MODE = mode;
  env.NODE_ENV = nodeEnv;
  try {
    fn();
  } finally {
    if (saved.m === undefined) delete env.KNOWLEDGE_MODE;
    else env.KNOWLEDGE_MODE = saved.m;
    env.NODE_ENV = saved.n;
  }
};

test("서버 진입점은 mode 인자가 없고 환경 설정으로만 정한다", () => {
  assert.equal(loadKnowledge.length, 1);
  withEnv(undefined, "development", () => assert.equal(loadKnowledge(base()).mode, "public"));
  withEnv("dev", "development", () => assert.equal(loadKnowledge(base()).mode, "dev"));
  withEnv("dev", "production", () => assert.deepEqual(kids(loadKnowledge(base())), ["k:mbti:fx:content-approved"]));
  withEnv("typo", "development", () => assert.equal(loadKnowledge(base()).mode, "public"));
});

test("production 코드는 fixture를 import하지 않는다", () => {
  const dir = new URL(".", import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".ts") && !n.endsWith(".test.ts"))) assert.ok(!readFileSync(new URL(f, dir), "utf8").includes("fixtures/"), f);
});

test("public: 유효한 approved content만 조회하고 나머지는 이유와 함께 제외한다", () => {
  const r = selectKnowledge(base(), "public");
  assert.deepEqual(kids(r), ["k:mbti:fx:content-approved"]);
  const why = Object.fromEntries(r.excluded.map((e) => [e.kid, e.reason]));
  assert.equal(why["k:mbti:fx:content-draft"], "not_approved");
  assert.equal(why["k:mbti:fx:content-source-checked"], "not_approved");
  assert.equal(why["k:mbti:fx:content-reviewed"], "not_approved");
  assert.equal(why["k:mbti:fx:fixture-approved"], "not_content"); // approved여도 fixture는 제외
  assert.equal(why["k:mbti:fx:fixture-draft"], "not_content");
});

test("dev: 유효한 fixture와 미승인 자료까지 조회한다", () => {
  const r = selectKnowledge(base(), "dev");
  assert.equal(r.items.length, FIXTURE_BASE.knowledge.length);
  assert.deepEqual(r.excluded, []);
});

test("공개용 자료가 0건이어도 fixture나 미승인 자료로 대체하지 않는다", () => {
  const data = withOnly(knowledge("k:mbti:fx:a", "fixture", "approved"), knowledge("k:mbti:fx:b", "content", "reviewed"));
  const r = selectKnowledge(data, "public");
  assert.deepEqual(r.items, []);
  assert.equal(r.excluded.length, 2);
  assert.deepEqual(selectKnowledge({ sources: [], knowledge: [] }, "public").items, []);
});

test("같은 입력은 입력 순서와 무관하게 같은 결과를 낸다", () => {
  const a = selectKnowledge(base(), "dev");
  const reversed = { sources: [...FIXTURE_SOURCES].reverse(), knowledge: [...clone(FIXTURE_BASE.knowledge)].reverse() };
  assert.deepEqual(selectKnowledge(reversed, "dev"), a);
  assert.deepEqual(selectKnowledge(base(), "public"), selectKnowledge(base(), "public"));
});

test("유효한 fixture 기본 자료는 검증을 통과한다", () => {
  validateKnowledgeBase(base());
});

test("중복 ID, 없는 출처 참조를 거부한다", () => {
  rejects(withOnly(knowledge("k:mbti:fx:x", "fixture", "draft", { sources: [] }), knowledge("k:mbti:fx:x", "fixture", "draft", { sources: [] })), /Knowledge ID 중복/);
  rejects({ sources: [...clone(FIXTURE_SOURCES), clone(FIXTURE_SOURCES[0])], knowledge: [] }, /Source ID 중복/);
  rejects(withOnly(knowledge("k:mbti:fx:x", "fixture", "draft", { sources: [{ sourceId: "S-NOPE", support: "unchecked" }] })), /존재하지 않는 Source ID S-NOPE/);
  rejects({ sources: [{ ...clone(FIXTURE_SOURCES[0]), via: "S-NOPE" }], knowledge: [] }, /via/);
});

test("잘못된 스키마, 허용되지 않은 값과 필드, 체계 간 대응 필드를 거부한다", () => {
  const bad = (over: Record<string, unknown>) => withOnly({ ...knowledge("k:mbti:fx:x", "fixture", "draft", { sources: [] }), ...over } as never);
  rejects(bad({ channel: "prod" }), /channel: 허용되지 않은 값/);
  rejects(bad({ system: "tarot" }), /system: 허용되지 않은 값/);
  rejects(bad({ review: { status: "published", date: "2026-01-01" } }), /review.status/);
  rejects(bad({ review: { status: "draft", date: "어제" } }), /review.date/);
  rejects(bad({ text: { core: "" } }), /text.core/);
  rejects(bad({ mapsTo: "saju:day" }), /mapsTo: 허용되지 않은 필드/);
  rejects(bad({ scope: { applies: "x", excludes: [1] } }), /excludes/);
  rejects(bad({ kid: "k:saju:fx:x" }), /kid: 'k:mbti:'/); // 다른 체계 접두어
  rejects(bad({ text: { core: "진짜 해석처럼 보이는 문장" } }), /가상 자료임을 표시/);
  rejects(bad({ version: undefined }), /version/);
  rejects({ sources: "x", knowledge: [] }, /배열/);
  rejects(null, /객체가 아니다/);
  rejects({ sources: [{ ...clone(FIXTURE_SOURCES[0]), id: "OK" }], knowledge: [] }, /'S-'/);
  rejects({ sources: [{ ...clone(FIXTURE_SOURCES[0]), extra: 1 }], knowledge: [] }, /extra: 허용되지 않은 필드/);
});

test("검토 상태와 출처 상태가 모순되면 거부한다", () => {
  const k = (status: "source_checked" | "reviewed" | "approved", over = {}) => withOnly(knowledge("k:mbti:fx:x", "content", status, over));
  const ref = (sourceId: string, support: "supports" | "partial" | "unchecked") => [{ sourceId, support }] as const;
  rejects(k("source_checked", { sources: [] }), /근거 확인이 없다/);
  rejects(k("source_checked", { sources: ref("S-FX-OK", "unchecked") }), /근거 확인이 없다/);
  rejects(k("approved", { sources: ref("S-FX-UNCONFIRMED", "supports") }), /근거 확인이 없다/); // 존재 미확인 출처
  rejects(k("approved", { sources: ref("S-FX-NORIGHTS", "supports") }), /이용 조건/);
  rejects(k("approved", { sources: ref("S-FX-DRAFT", "supports") }), /작성자 초안이 아닌 출처/);
  rejects(k("approved", { sources: ref("S-FX-OK", "partial") }), /supports/);
  rejects(k("approved", { review: { status: "approved", date: "2026-01-01" } }), /review.by/);
  rejects(k("reviewed", { review: { status: "reviewed", date: "2026-01-01" } }), /review.by/);
});

test("공개 승인 요건과 모순되는 자료는 public에서 쓰이지 않는다", () => {
  const bad = knowledge("k:mbti:fx:bad", "content", "approved", { sources: [{ sourceId: "S-FX-UNCONFIRMED", support: "supports" }] });
  assert.throws(() => selectKnowledge(withOnly(bad), "public"), KnowledgeValidationError); // 조용히 노출되지 않고 오류로 멈춘다
  assert.throws(() => selectKnowledge(withOnly(bad), "dev"), KnowledgeValidationError);
  const sources = new Map(FIXTURE_SOURCES.map((s) => [s.id, s]));
  assert.ok(reviewProblems(bad, sources).length > 0);
  assert.deepEqual(reviewProblems(knowledge("k:mbti:fx:ok", "content", "approved"), sources), []);
});

test("검증 오류는 모든 문제를 모아 알려준다", () => {
  try {
    validateKnowledgeBase(withOnly(knowledge("k:mbti:fx:x", "fixture", "draft", { sources: [] }), { ...knowledge("k:mbti:fx:y", "fixture", "draft", { sources: [] }), channel: "x" } as never, { ...knowledge("k:mbti:fx:z", "fixture", "draft", { sources: [] }), layer: "y" } as never));
    assert.fail();
  } catch (e) {
    assert.ok(e instanceof KnowledgeValidationError);
    assert.equal(e.problems.length, 2);
  }
});

test("직접 작성한 문장도 실제 출처가 supports하고 요건을 채우면 승인할 수 있다", () => {
  const sources = [...FIXTURE_SOURCES.map((x) => x.id)].map((id) => ({ sourceId: id, support: id === "S-FX-OK" ? "supports" : "unchecked" }) as const);
  validateKnowledgeBase(withOnly(knowledge("k:mbti:fx:x", "content", "approved", { sources: [sources[3], sources[0]] }))); // 초안 출처가 섞여도 확인된 출처가 뒷받침하면 통과
});

test("이용 조건 확인과 이용 방식 허용은 별개다", () => {
  const data = (license: "own-work" | "quoted", status: "copyrighted-no-copy" | "licensed" | "public-domain") => ({
    sources: [{ ...clone(FIXTURE_SOURCES[0]), id: "S-FX-RIGHTS", rights: { status, note: "가상" } }],
    knowledge: [knowledge("k:mbti:fx:x", "content", "approved", { license, sources: [{ sourceId: "S-FX-RIGHTS", support: "supports" }] })],
  });
  rejects(data("quoted", "copyrighted-no-copy"), /복제할 수 없는 출처/);
  validateKnowledgeBase(data("own-work", "copyrighted-no-copy")); // 참고·재작성은 허용
  validateKnowledgeBase(data("quoted", "licensed"));
  validateKnowledgeBase(data("quoted", "public-domain"));
  // 인용 항목이 복제 불가 출처를 섞어 참조해도 거부한다
  const mixed = data("quoted", "licensed");
  mixed.sources.push({ ...clone(FIXTURE_SOURCES[0]), id: "S-FX-NOCOPY", rights: { status: "copyrighted-no-copy", note: "가상" } });
  mixed.knowledge[0].sources.push({ sourceId: "S-FX-NOCOPY", support: "partial" });
  rejects(mixed, /복제할 수 없는 출처/);
});
