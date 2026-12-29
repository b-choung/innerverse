// P3: 개발용 Messages API 호출(서버 측, 개발 스크립트 전용). 공개 endpoint가 아니며 자동 재시도·모델 전환·캐시를 하지 않는다.
// 기준: Claude API 공식 문서(2026-12-28 확인), docs/INTERPRETATION.md 'P3'. SDK를 설치하지 않고 내장 fetch만 쓴다.
// API 키는 호출자가 환경 변수에서 읽어 넘긴다. 요청 본문, 키, 원시 출생 정보는 결과 기록에 넣지 않는다.
import { createHash } from "node:crypto";
import { estimateTokens } from "../knowledge/select.ts";
import type { LlmInput } from "./input.ts";
import { INPUT_VERSION } from "./input.ts";
import { OUTPUT_JSON_SCHEMA, OUTPUT_VERSION, validateInterpretation, type Interpretation, type OutputError } from "./output.ts";
import { PROMPT_VERSION, type buildRequest } from "./prompt.ts";

export const API_URL = "https://api.anthropic.com/v1/messages";
export const API_VERSION = "2026-10-21"; // anthropic-version. 이 버전에서 temperature·top_p·top_k는 400이므로 보내지 않는다.

export type CallConfig = { model: string; maxTokens: number; effort: "low" | "medium" | "high"; timeoutMs: number };
// 첫 호출 설정. 모델은 이 allowlist(MODEL_PRICING)에 있는 것만 쓰고, 호출 인자로 바꿀 수 없다. thinking은 Sonnet 5.6에서 항상 켜져 있고 max_tokens에 포함된다.
export const FIRST_CALL_CONFIG: CallConfig = { model: "claude-sonnet-5-6", maxTokens: 16_000, effort: "medium", timeoutMs: 360_000 };

// USD / 100만 토큰. 출처: platform.claude.com 가격 페이지(2026-12-28 확인). 캐시는 쓰지 않지만 응답에 값이 있으면 계산한다.
export const MODEL_PRICING: Record<string, { input: number; output: number; cacheWrite5m: number; cacheWrite1h: number; cacheRead: number }> = {
  "claude-sonnet-5-6": { input: 2, output: 10, cacheWrite5m: 2.5, cacheWrite1h: 4, cacheRead: 0.1 },
};

// 생성용 스키마: 내부 검증 스키마에서 API가 400으로 거부하는 maxItems(minItems는 0·1만 허용)만 뺀다.
// minLength·maxLength는 받지만 강제하지 않는다. 길이와 개수 상한은 validateInterpretation이 그대로 검사한다(완화하지 않음).
export function generationSchema(schema: unknown = OUTPUT_JSON_SCHEMA): unknown {
  if (Array.isArray(schema)) return schema.map((s) => generationSchema(s));
  if (typeof schema !== "object" || schema === null) return schema;
  return Object.fromEntries(Object.entries(schema).filter(([k]) => k !== "maxItems").map(([k, v]) => [k, generationSchema(v)]));
}

export const buildApiBody = (request: ReturnType<typeof buildRequest>, c: CallConfig) => ({
  model: c.model,
  max_tokens: c.maxTokens,
  system: request.system,
  messages: [{ role: "user", content: request.user }],
  output_config: { effort: c.effort, format: { type: "json_schema", schema: generationSchema(request.outputSchema) } },
});

export type Usage = { inputTokens: number; outputTokens: number; cacheWriteTokens5m: number; cacheWriteTokens1h: number; cacheReadTokens: number };
export type Cost = { usd: number; basis: string };
const MTOK = 1e6;
export function costOf(model: string, u: Usage): Cost {
  const p = MODEL_PRICING[model];
  if (!p) throw new Error(`단가가 없는 모델: ${model}`);
  const usd = (u.inputTokens * p.input + u.outputTokens * p.output + u.cacheWriteTokens5m * p.cacheWrite5m + u.cacheWriteTokens1h * p.cacheWrite1h + u.cacheReadTokens * p.cacheRead) / MTOK;
  return { usd, basis: `${model}: 입력 $${p.input}, 출력 $${p.output} / MTok(2026-12-28 가격 페이지). 출력 토큰에 thinking 포함. 배치·캐시 할인·데이터 거주 배수 없음` };
}
// 실행 전 추정(가정값). 입력은 글자 수 추정(estimateTokens), 출력은 max_tokens까지 모두 쓴다고 본다.
export function estimateRun(request: ReturnType<typeof buildRequest>, c: CallConfig) {
  const inputTokens = estimateTokens(request.system + request.user + JSON.stringify(generationSchema(request.outputSchema)));
  return { estimatedInputTokens: inputTokens, maxOutputTokens: c.maxTokens, maxCost: costOf(c.model, { inputTokens, outputTokens: c.maxTokens, cacheWriteTokens5m: 0, cacheWriteTokens1h: 0, cacheReadTokens: 0 }) };
}

// 조건(A/B/C)이 달라도 같아야 하는 요청 설정의 지문. 모델·한도·effort·API 버전·시스템 프롬프트·생성 스키마만 해시하며 사용자 입력(user 메시지)은 포함하지 않는다.
export function settingsFingerprint(request: ReturnType<typeof buildRequest>, c: CallConfig): string {
  const fixed = { model: c.model, maxTokens: c.maxTokens, effort: c.effort, timeoutMs: c.timeoutMs, apiVersion: API_VERSION, stream: false, cache: false, retries: 0, system: request.system, schema: generationSchema(request.outputSchema) };
  return createHash("sha256").update(JSON.stringify(fixed)).digest("hex").slice(0, 16);
}

export type Outcome = "ok" | "parse_failed" | "schema_mismatch" | "reference_invalid" | "max_tokens" | "refusal" | "schema_enforcement_failed" | "other_stop" | "api_error" | "timeout";
export type RunRecord = {
  profile: string;
  condition: string;
  model: string;
  promptVersion: string;
  inputVersion: string;
  outputVersion: string;
  apiVersion: string;
  maxTokens: number;
  effort: string;
  // 요청한 설정(우리가 보낸 값). 서버가 확인한 값이 아니다. 서버가 돌려준 값은 responseModel·rawUsage·stopReason 등 아래 필드뿐이다.
  requested: { model: string; maxTokens: number; effort: string; timeoutMs: number; apiVersion: string; structuredOutput: "json_schema"; stream: false; cache: false; retries: 0 };
  settingsFingerprint: string;
  responseModel: string | null; // 응답 본문의 model. 없으면 null
  rawUsage: Record<string, unknown> | null; // API가 돌려준 usage 원본(가공 없음)
  thinkingTokens: number | null; // usage에 thinking 항목이 있을 때만. 없으면 null(계산하지 않음). 비용 계산에는 쓰지 않는다: thinking은 output_tokens에 이미 포함
  estimatedInputTokens: number; // 글자 수 기반 추정(가정값)
  usage: Usage | null; // API가 돌려준 실제 사용량
  latencyMs: number;
  stopReason: string | null;
  httpStatus: number | null;
  requestId: string | null;
  cost: Cost | null; // 실제 사용량 기준. 응답이 없으면 null
  outcome: Outcome;
  errors: (OutputError | { code: string; message: string })[];
};
export type RunResult = { record: RunRecord; report: Interpretation | null; rawText: string | null };

export class MissingApiKeyError extends Error {
  constructor() {
    super("ANTHROPIC_API_KEY 환경 변수가 없습니다. 개발 환경에서만 설정하세요(키는 코드·Git·로그에 넣지 않습니다).");
  }
}

type Json = Record<string, unknown>;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const asObj = (v: unknown): Json => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Json) : {});
const clip = (s: unknown) => String(s ?? "").slice(0, 300);
// 오류 문구에 키가 섞여 들어가지 않게 한다. 서버 오류 문구가 요청 일부를 되풀이할 가능성은 배제하지 못하므로 .local 결과도 민감 파일로 다룬다.
const scrub = (s: string, key: string) => (key ? s.split(key).join("[redacted]") : s).replace(/sk-ant-[A-Za-z0-9_-]+/g, "[redacted]").replace(/Bearer\s+\S+/gi, "Bearer [redacted]");
// usage에 thinking 항목(키 이름에 thinking 포함, 숫자)이 최상위 또는 한 단계 안쪽에 있을 때만 읽는다. 없으면 null.
function thinkingOf(u: Json | null): number | null {
  if (!u) return null;
  for (const [k, v] of Object.entries(u)) {
    if (/thinking/i.test(k) && typeof v === "number") return v;
    if (typeof v === "object" && v !== null) for (const [k2, v2] of Object.entries(v)) if (/thinking/i.test(k2) && typeof v2 === "number") return v2;
  }
  return null;
}

function usageOf(body: Json): Usage | null {
  const u = asObj(body.usage);
  if (Object.keys(u).length === 0) return null;
  const cc = asObj(u.cache_creation);
  const total = num(u.cache_creation_input_tokens);
  const w1h = num(cc.ephemeral_1h_input_tokens);
  const w5m = "ephemeral_5m_input_tokens" in cc ? num(cc.ephemeral_5m_input_tokens) : Math.max(0, total - w1h); // 구분이 없으면 5분 단가로 계산
  return { inputTokens: num(u.input_tokens), outputTokens: num(u.output_tokens), cacheWriteTokens5m: w5m, cacheWriteTokens1h: w1h, cacheReadTokens: num(u.cache_read_input_tokens) };
}

// 한 번 호출한다. 재시도·다른 모델 사용·재호출은 하지 않는다. 키가 없으면 네트워크 요청 전에 MissingApiKeyError를 던진다.
export async function callInterpretation(args: { profile: string; condition: string; input: LlmInput; request: ReturnType<typeof buildRequest>; config?: CallConfig; apiKey: string | undefined; fetchImpl?: typeof fetch }): Promise<RunResult> {
  const config = args.config ?? FIRST_CALL_CONFIG;
  if (!args.apiKey) throw new MissingApiKeyError();
  if (!MODEL_PRICING[config.model]) throw new Error(`허용되지 않은 모델: ${config.model}`);
  const doFetch = args.fetchImpl ?? fetch;
  const base: Omit<RunRecord, "usage" | "responseModel" | "rawUsage" | "thinkingTokens" | "latencyMs" | "stopReason" | "httpStatus" | "requestId" | "cost" | "outcome" | "errors"> = {
    profile: args.profile, condition: args.condition, model: config.model, promptVersion: PROMPT_VERSION, inputVersion: INPUT_VERSION, outputVersion: OUTPUT_VERSION, apiVersion: API_VERSION,
    maxTokens: config.maxTokens, effort: config.effort,
    requested: { model: config.model, maxTokens: config.maxTokens, effort: config.effort, timeoutMs: config.timeoutMs, apiVersion: API_VERSION, structuredOutput: "json_schema", stream: false, cache: false, retries: 0 },
    settingsFingerprint: settingsFingerprint(args.request, config), estimatedInputTokens: estimateRun(args.request, config).estimatedInputTokens,
  };
  const done = (r: Partial<RunRecord> & Pick<RunRecord, "outcome">, started: number, report: Interpretation | null = null, rawText: string | null = null): RunResult => {
    const usage = r.usage ?? null;
    const rec = { ...base, usage, responseModel: null, rawUsage: null, thinkingTokens: null, latencyMs: Math.round(performance.now() - started), stopReason: null, httpStatus: null, requestId: null, cost: usage ? costOf(config.model, usage) : null, errors: [], ...r };
    rec.errors = rec.errors.map((e) => ({ ...e, message: scrub(e.message, args.apiKey ?? "") }));
    return { record: rec, report, rawText };
  };
  const started = performance.now();
  let res: Response;
  try {
    res = await doFetch(API_URL, {
      method: "POST",
      headers: { "content-type": "application/json", "anthropic-version": API_VERSION, authorization: `Bearer ${args.apiKey}` },
      body: JSON.stringify(buildApiBody(args.request, config)),
      signal: AbortSignal.timeout(config.timeoutMs),
    });
  } catch (e) {
    const name = e instanceof Error ? e.name : "";
    const timeout = name === "TimeoutError" || name === "AbortError";
    return done({ outcome: timeout ? "timeout" : "api_error", errors: [{ code: timeout ? "timeout" : "network", message: clip(e instanceof Error ? e.message : e) }] }, started);
  }
  const requestId = res.headers.get("request-id");
  let body: Json;
  let text = "";
  try {
    text = await res.text();
    body = asObj(JSON.parse(text));
  } catch {
    return done({ outcome: res.status === 504 ? "timeout" : "api_error", httpStatus: res.status, requestId, errors: [{ code: "bad_body", message: "응답 본문이 JSON이 아니다" }] }, started);
  }
  if (!res.ok) {
    const err = asObj(body.error);
    const timeout = res.status === 504 || err.type === "timeout_error";
    return done({ outcome: timeout ? "timeout" : "api_error", httpStatus: res.status, requestId: requestId ?? (typeof body.request_id === "string" ? body.request_id : null), errors: [{ code: clip(err.type) || "http_error", message: clip(err.message) }] }, started);
  }
  const stopReason = typeof body.stop_reason === "string" ? body.stop_reason : null;
  const rawUsage = Object.keys(asObj(body.usage)).length ? asObj(body.usage) : null;
  const common = { httpStatus: res.status, requestId, stopReason, usage: usageOf(body), rawUsage, thinkingTokens: thinkingOf(rawUsage), responseModel: typeof body.model === "string" ? body.model : null };
  const blocks = Array.isArray(body.content) ? body.content.map(asObj) : [];
  const out = blocks.filter((b) => b.type === "text").map((b) => String(b.text ?? "")).join("");
  if (stopReason === "max_tokens") return done({ ...common, outcome: "max_tokens", errors: [{ code: "max_tokens", message: "출력 토큰 상한에서 중단되었다(thinking 포함)" }] }, started, null, out || null);
  if (stopReason === "refusal") return done({ ...common, outcome: "refusal", errors: [{ code: "refusal", message: clip(JSON.stringify(body.stop_details ?? null)) }] }, started, null, out || null);
  if (stopReason === "schema_enforcement_failed") return done({ ...common, outcome: "schema_enforcement_failed", errors: [{ code: "schema_enforcement_failed", message: "API가 스키마 강제에 실패했다" }] }, started, null, out || null);
  if (stopReason !== "end_turn") return done({ ...common, outcome: "other_stop", errors: [{ code: "other_stop", message: `예상하지 못한 stop_reason: ${stopReason}` }] }, started, null, out || null);
  let parsed: unknown;
  try {
    parsed = JSON.parse(out);
  } catch {
    return done({ ...common, outcome: "parse_failed", errors: [{ code: "parse_failed", message: "텍스트가 JSON이 아니다" }] }, started, null, out || null);
  }
  const v = validateInterpretation(parsed, args.input);
  if (!v.ok) return done({ ...common, outcome: v.errors.some((e) => e.code === "schema") ? "schema_mismatch" : "reference_invalid", errors: v.errors }, started, null, out);
  return done({ ...common, outcome: "ok" }, started, v.report, out);
}
