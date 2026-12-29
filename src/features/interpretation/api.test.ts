// P3: API 호출 계층 테스트. 실제 API를 호출하지 않는다(가상 fetch만 사용). 가상 응답은 호출 처리 경로를 확인할 뿐 해석 품질을 검증하지 않는다.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { POC_PROFILES, pocPayload } from "../../fixtures/knowledge/profiles.ts";
import { selectKnowledge, validateKnowledgeBase } from "../knowledge/load.ts";
import { POC_BASE } from "../knowledge/poc-content.ts";
import { API_URL, buildApiBody, callInterpretation, costOf, estimateRun, FIRST_CALL_CONFIG, generationSchema, MissingApiKeyError, MODEL_PRICING, settingsFingerprint, type RunResult } from "./api.ts";
import { buildConditions } from "./input.ts";
import { OUTPUT_JSON_SCHEMA, type Interpretation } from "./output.ts";
import { buildRequest } from "./prompt.ts";

const realFetch = globalThis.fetch;
globalThis.fetch = (() => { throw new Error("테스트에서 실제 fetch가 호출되었다"); }) as typeof fetch; // 이 파일의 어떤 테스트도 실제 네트워크를 쓰지 않는다

const { B } = buildConditions(pocPayload("정확한시간"), selectKnowledge(validateKnowledgeBase(POC_BASE), "dev"));
const request = buildRequest(B);
const KEY = "sk-test-not-a-real-key";
const report = (): Interpretation => ({
  schemaVersion: "interpretation-1",
  archetype: { title: "[가상 출력] 제목", description: "[가상 출력] 요약", evidenceIds: ["saju:year", "astro:sun"], relationIds: [], knowledgeIds: [] },
  perspectives: (["saju", "astrology", "mbti"] as const).map((system) => ({ system, claims: [{ text: "[가상 출력]", evidenceIds: [{ saju: "saju:year", astrology: "astro:sun", mbti: "mbti:type" }[system]], relationIds: [], knowledgeIds: [] }], limitations: [], reflectionQuestion: "[가상 출력] 질문" })),
  intersections: [],
  limitations: ["[가상 출력] 상징적 해석입니다."],
});
const ok = (text: string, over: Record<string, unknown> = {}) => ({ stop_reason: "end_turn", content: [{ type: "thinking", thinking: "" }, { type: "text", text }], usage: { input_tokens: 7000, output_tokens: 4000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }, ...over });
const fakeFetch = (status: number, body: unknown, calls: { url: string; init: RequestInit }[] = []): typeof fetch =>
  (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "request-id": "req_test" } });
  }) as unknown as typeof fetch;
const run = (f: typeof fetch, apiKey: string | null = KEY): Promise<RunResult> => callInterpretation({ profile: "정확한시간", condition: "B", input: B, request, apiKey: apiKey ?? undefined, fetchImpl: f });

test("API 키가 없으면 네트워크 요청 없이 명확한 오류를 던진다", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  await assert.rejects(run(fakeFetch(200, ok("{}"), calls), null), MissingApiKeyError);
  await assert.rejects(run(fakeFetch(200, ok("{}"), calls), ""), /ANTHROPIC_API_KEY/);
  assert.equal(calls.length, 0);
});

test("유효한 가상 응답: ok, 실제 사용량·비용·지연·stop reason·요청 ID가 기록된다", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const r = await run(fakeFetch(200, ok(JSON.stringify(report())), calls));
  assert.equal(r.record.outcome, "ok");
  assert.deepEqual(r.report, report());
  assert.equal(r.record.stopReason, "end_turn");
  assert.equal(r.record.requestId, "req_test");
  assert.deepEqual(r.record.usage, { inputTokens: 7000, outputTokens: 4000, cacheWriteTokens5m: 0, cacheWriteTokens1h: 0, cacheReadTokens: 0 });
  assert.ok(Math.abs((r.record.cost?.usd ?? 0) - (7000 * 2 + 4000 * 10) / 1e6) < 1e-9);
  assert.ok(r.record.estimatedInputTokens > 0 && r.record.latencyMs >= 0);
  assert.deepEqual([r.record.model, r.record.promptVersion, r.record.inputVersion, r.record.outputVersion, r.record.maxTokens, r.record.effort], ["claude-sonnet-5-6", "prompt-1", "llm-input-1", "interpretation-1", 16000, "medium"]);
  assert.equal(calls.length, 1);
});

test("요청: 지정한 URL·헤더·본문만 보내고, 제거된 매개변수·thinking 비활성·개인정보·키가 본문에 없다", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  await run(fakeFetch(200, ok(JSON.stringify(report())), calls));
  const { url, init } = calls[0];
  assert.equal(url, API_URL);
  const headers = init.headers as Record<string, string>;
  assert.equal(headers["anthropic-version"], "2026-10-21");
  assert.equal(headers.authorization, `Bearer ${KEY}`);
  const body = JSON.parse(String(init.body));
  assert.deepEqual(Object.keys(body).sort(), ["max_tokens", "messages", "model", "output_config", "system"]); // temperature·top_p·top_k·thinking 없음
  assert.equal(body.output_config.format.type, "json_schema");
  assert.ok(!String(init.body).includes(KEY));
  const p = POC_PROFILES.정확한시간;
  for (const raw of [p.date, p.time ?? "", p.place.label, String(p.place.latitude), p.place.timezone]) assert.ok(!String(init.body).includes(raw), raw);
  assert.ok(init.signal instanceof AbortSignal);
  // 결과 기록에 키와 요청 전문이 없다
  const r = await run(fakeFetch(200, ok(JSON.stringify(report()))));
  assert.ok(!JSON.stringify(r.record).includes(KEY) && !JSON.stringify(r.record).includes(request.system.slice(0, 40)));
});

test("생성용 스키마는 maxItems만 뺀다(내부 검증 스키마와 검증은 그대로)", () => {
  const gen = JSON.stringify(generationSchema());
  const full = JSON.stringify(OUTPUT_JSON_SCHEMA);
  assert.ok(full.includes("maxItems") && !gen.includes("maxItems"));
  assert.equal(gen, full.replace(/,"maxItems":\d+/g, "")); // 그 밖의 제약(minItems 1, minLength, maxLength, enum, const, additionalProperties)은 유지
  assert.ok(!/"minItems":(?!1\b|0\b)\d+/.test(gen)); // minItems는 0·1만 허용된다
  assert.deepEqual(buildApiBody(request, FIRST_CALL_CONFIG).output_config.format.schema, generationSchema());
});

test("JSON 파싱 실패, 스키마 불일치, 근거 참조 실패를 구분한다", async () => {
  assert.equal((await run(fakeFetch(200, ok("이것은 JSON이 아니다")))).record.outcome, "parse_failed");
  assert.equal((await run(fakeFetch(200, { stop_reason: "end_turn", content: [], usage: { input_tokens: 1, output_tokens: 1 } }))).record.outcome, "parse_failed"); // 빈 응답
  const bad = { ...report(), extra: 1 };
  const schema = await run(fakeFetch(200, ok(JSON.stringify(bad))));
  assert.equal(schema.record.outcome, "schema_mismatch");
  assert.equal(schema.report, null);
  const refs = report();
  refs.perspectives[0].claims[0].evidenceIds = ["saju:nope"];
  const r = await run(fakeFetch(200, ok(JSON.stringify(refs))));
  assert.equal(r.record.outcome, "reference_invalid");
  assert.ok(r.record.errors.some((e) => e.code === "unknown_evidence"));
  assert.ok(r.rawText && r.record.usage); // 실패해도 사용량과 원문은 남긴다
});

test("출력 토큰 상한, 거절, 스키마 강제 실패, 그 밖의 stop reason을 구분하고 파싱하지 않는다", async () => {
  const cases: [string, string][] = [["max_tokens", "max_tokens"], ["refusal", "refusal"], ["schema_enforcement_failed", "schema_enforcement_failed"], ["pause_turn", "other_stop"]];
  for (const [stop, outcome] of cases) {
    const r = await run(fakeFetch(200, ok(JSON.stringify(report()), { stop_reason: stop, stop_details: { type: "refusal", category: "cyber" } })));
    assert.equal(r.record.outcome, outcome, stop);
    assert.equal(r.report, null, stop); // 유효해 보이는 JSON이어도 end_turn이 아니면 쓰지 않는다
    assert.ok(r.record.cost && r.record.usage, stop); // 토큰은 사용되었으므로 비용을 기록한다
  }
});

test("API 오류와 timeout: 한 번만 호출하고 재시도·모델 전환을 하지 않는다", async () => {
  for (const status of [400, 401, 429, 500, 529]) {
    const calls: { url: string; init: RequestInit }[] = [];
    const r = await run(fakeFetch(status, { type: "error", error: { type: "api_error", message: "x" }, request_id: "req_x" }, calls));
    assert.equal(r.record.outcome, "api_error", String(status));
    assert.equal(r.record.httpStatus, status);
    assert.equal(r.record.usage, null);
    assert.equal(r.record.cost, null);
    assert.equal(calls.length, 1, `${status} 재시도 없음`);
  }
  assert.equal((await run(fakeFetch(504, { type: "error", error: { type: "timeout_error", message: "t" } }))).record.outcome, "timeout");
  let n = 0;
  const bodies: string[] = [];
  const timeoutFetch = (async (_u: string, init: RequestInit) => { n++; bodies.push(String(init.body)); throw new DOMException("timed out", "TimeoutError"); }) as unknown as typeof fetch;
  const t = await run(timeoutFetch);
  assert.equal(t.record.outcome, "timeout");
  assert.equal(n, 1);
  const networkFail = (async () => { throw new TypeError("fetch failed"); }) as unknown as typeof fetch;
  assert.equal((await run(networkFail)).record.outcome, "api_error");
  assert.ok(bodies.every((b) => JSON.parse(b).model === "claude-sonnet-5-6"));
  await assert.rejects(callInterpretation({ profile: "p", condition: "B", input: B, request, apiKey: KEY, config: { ...FIRST_CALL_CONFIG, model: "claude-haiku-5-5" }, fetchImpl: fakeFetch(200, ok("{}")) }), /허용되지 않은 모델/); // 모델은 allowlist만
});

test("비용 계산: 입력·출력·캐시를 단가표로 계산하고 예상 최대 비용은 max_tokens 전체 사용을 가정한다", () => {
  const u = { inputTokens: 1_000_000, outputTokens: 1_000_000, cacheWriteTokens5m: 1_000_000, cacheWriteTokens1h: 1_000_000, cacheReadTokens: 1_000_000 };
  assert.ok(Math.abs(costOf("claude-sonnet-5-6", u).usd - (2 + 10 + 2.5 + 4 + 0.1)) < 1e-9);
  assert.throws(() => costOf("claude-unknown", u), /단가가 없는/);
  const e = estimateRun(request, FIRST_CALL_CONFIG);
  assert.equal(e.maxOutputTokens, 16_000);
  assert.ok(Math.abs(e.maxCost.usd - (e.estimatedInputTokens * 2 + 16_000 * 10) / 1e6) < 1e-9);
  assert.deepEqual(Object.keys(MODEL_PRICING), ["claude-sonnet-5-6"]);
});

test("일반 테스트·빌드에서 API가 호출되지 않는다: 호출 코드는 api.ts와 개발 스크립트에만 있고 test·build는 스크립트를 실행하지 않는다", () => {
  assert.notEqual(globalThis.fetch, realFetch); // 이 파일은 실제 fetch를 막았다
  const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(`${dir}/${n}`).isDirectory() ? files(`${dir}/${n}`) : [`${dir}/${n}`]));
  const callers = files("src").filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith(".test.ts")).filter((f) => readFileSync(f, "utf8").includes("api.anthropic.com"));
  assert.deepEqual(callers, ["src/features/interpretation/api.ts"]);
  const importers = files("src").filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith(".test.ts") && f !== "src/features/interpretation/api.ts" && /interpretation\/api(\.ts)?["']|\.\/api\.ts/.test(readFileSync(f, "utf8")));
  assert.deepEqual(importers, []); // app·production 코드는 api.ts를 가져오지 않는다
  const pkg = JSON.parse(readFileSync("package.json", "utf8")).scripts;
  for (const k of ["test", "build", "lint", "typecheck", "dev", "start"]) assert.ok(!String(pkg[k]).includes("interpret"), k);
  assert.ok(!/--confirm/.test(JSON.stringify(pkg)));
  assert.ok(readFileSync(".gitignore", "utf8").split("\n").includes(".local/"));
  assert.ok(readFileSync("scripts/interpret-dev.ts", "utf8").includes('process.argv.includes("--confirm")'));
});

test("P4-1: 요청한 설정과 응답에서 확인한 값을 구분해 기록하고 thinking을 계산하지 않는다", async () => {
  const body = ok(JSON.stringify(report()), { model: "claude-sonnet-5-6-returned", usage: { input_tokens: 7000, output_tokens: 4000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, service_tier: "standard" } });
  const r = (await run(fakeFetch(200, body))).record;
  assert.equal(r.responseModel, "claude-sonnet-5-6-returned"); // 응답 본문 값. 요청한 모델은 requested.model
  assert.equal(r.requested.model, FIRST_CALL_CONFIG.model);
  assert.deepEqual(r.requested, { model: "claude-sonnet-5-6", maxTokens: 16000, effort: "medium", timeoutMs: 360000, apiVersion: "2026-10-21", structuredOutput: "json_schema", stream: false, cache: false, retries: 0 });
  assert.deepEqual(r.rawUsage, body.usage); // 원본 그대로
  assert.equal(r.thinkingTokens, null); // 제공되지 않으면 null. 계산하지 않는다
  const cost = r.cost?.usd;
  const withThinking = (await run(fakeFetch(200, ok(JSON.stringify(report()), { usage: { ...body.usage, output_tokens_details: { thinking_tokens: 1500 } } })))).record;
  assert.equal(withThinking.thinkingTokens, 1500);
  assert.equal(withThinking.cost?.usd, cost); // thinking은 output_tokens에 이미 포함. 비용에 더하지 않는다
  const noModel = (await run(fakeFetch(200, ok(JSON.stringify(report()), { usage: undefined })))).record;
  assert.equal(noModel.rawUsage, null);
  assert.equal(noModel.responseModel, null);
});

test("P4-1: 오류 문구에 API 키가 섞여도 기록에 남지 않는다", async () => {
  const leak = { error: { type: "invalid_request_error", message: `bad header Bearer ${KEY} / ${KEY} / sk-ant-api03-abcDEF_123` } };
  const r = await run(fakeFetch(400, leak));
  const text = JSON.stringify(r);
  assert.ok(!text.includes(KEY) && !text.includes("sk-ant-api03") && !/Bearer sk-/.test(text));
  assert.ok(text.includes("[redacted]"));
  const thrown = await run((async () => { throw new Error(`connect failed with ${KEY}`); }) as unknown as typeof fetch);
  assert.ok(!JSON.stringify(thrown).includes(KEY));
});

test("P4-1: A/B/C는 Knowledge 외 요청 설정 지문이 같고 설정이 바뀌면 지문이 바뀐다", () => {
  const { A, C } = buildConditions(pocPayload("정확한시간"), selectKnowledge(validateKnowledgeBase(POC_BASE), "dev"));
  const fp = (i: typeof A, c = FIRST_CALL_CONFIG) => settingsFingerprint(buildRequest(i), c);
  assert.equal(fp(A), fp(B));
  assert.equal(fp(C), fp(B));
  assert.notEqual(fp(B, { ...FIRST_CALL_CONFIG, maxTokens: 8000 }), fp(B));
  assert.notEqual(fp(B, { ...FIRST_CALL_CONFIG, effort: "high" }), fp(B));
  assert.ok(!settingsFingerprint(request, FIRST_CALL_CONFIG).includes("1994")); // 해시일 뿐이며 사용자 입력을 포함하지 않는다
  assert.equal(A.knowledge, undefined); // 조건 차이는 Knowledge뿐이다
  assert.deepEqual({ ...A, knowledge: undefined }, { ...B, knowledge: undefined });
  assert.deepEqual({ ...C, knowledge: undefined }, { ...B, knowledge: undefined });
});
