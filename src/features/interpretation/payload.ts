// LLM 전송 payload. 내부 계산 결과(EngineResult, 입력, 경고)는 여기서 허용 필드만 복사해 만든다.
// 규칙의 단일 기준은 SPEC이다. 기준: docs/INTERPRETATION.md '전송 payload'.
import { MBTI_TYPES, type EngineResult, type Evidence, type System } from "../../lib/domain/types.ts";
import { calculateChart, SIGNS, type ChartData } from "../astrology/calculate-chart.ts";
import type { ResolvedBirth } from "../profile/resolve-birth.ts";
import { calculateSaju, type SajuData } from "../saju/calculate-saju.ts";

export const PAYLOAD_VERSION = "payload-1";
// 요청 본문의 바이트 상한(파싱 전 endpoint 검사용). 근거는 docs/INTERPRETATION.md의 크기 표.
export const MAX_BODY_BYTES = 4096;
// 출생 시간 '대략'의 오차 폭은 정의된 적이 없다. 임시로 ±2시간을 가정하고 결정이 나면 고친다.
export const APPROXIMATE_WINDOW_MS = 2 * 36e5;
const EXACT_WINDOW_MS = 6e4; // 계산기의 절입·별자리 경계 경고와 같은 ±1분

export const STEMS = [..."갑을병정무기경신임계"];
export const BRANCHES = [..."자축인묘진사오미신유술해"];
export const ELEMENTS = [..."목목화화토토금금수수"];
const GANJI = new Set(STEMS.flatMap((s, i) => BRANCHES.filter((_, j) => i % 2 === j % 2).map((b) => s + b)));
const DAY_MASTERS = new Set(STEMS.map((s, i) => s + ELEMENTS[i]));

export type Basis = "computed" | "near_boundary" | "approximate_time" | "default_time" | "self_reported";
export type Reason = "time_unknown" | "not_computable" | "engine_failed";
// computed: 확정. near_boundary: 정확한 시간이어도 ±1분 안에 값이 바뀐다. approximate_time: '대략'이라 시간 오차 안에서 바뀔 수 있다.
// default_time: 시간 모름이라 12:00로 계산한 일주·일간이며 자정 경계 부근 출생이면 다르다. self_reported: 직접 입력한 MBTI.

type Spec = { system: System; label: string; values: ReadonlySet<string>; timeDependent: boolean; bases: ReadonlySet<Basis>; withhold: ReadonlySet<Reason> };
type Options = { timeDependent?: boolean; bases?: Basis[]; withhold?: Reason[] };
const spec = (system: System, label: string, values: Iterable<string>, { timeDependent = false, bases, withhold }: Options = {}): Spec => ({
  system,
  label,
  values: new Set(values),
  timeDependent,
  bases: new Set(bases ?? ["computed", "near_boundary", "approximate_time"]),
  withhold: new Set(withhold ?? ["time_unknown", "engine_failed"]),
});
const DAY: Options = { bases: ["computed", "near_boundary", "approximate_time", "default_time"], withhold: ["engine_failed"] };

// 허용하는 evidence의 전부. 새 항목은 여기에 추가해야 전송된다.
export const SPEC: Record<string, Spec> = {
  "saju:year": spec("saju", "연주", GANJI),
  "saju:month": spec("saju", "월주", GANJI),
  "saju:day": spec("saju", "일주", GANJI, DAY),
  "saju:hour": spec("saju", "시주", GANJI, { timeDependent: true }),
  "saju:day-master": spec("saju", "일간", DAY_MASTERS, DAY),
  ...Object.fromEntries(
    [["sun", "태양"], ["moon", "달"], ["mercury", "수성"], ["venus", "금성"], ["mars", "화성"], ["jupiter", "목성"], ["saturn", "토성"], ["uranus", "천왕성"], ["neptune", "해왕성"], ["pluto", "명왕성"]].map(
      ([key, label]) => [`astro:${key}`, spec("astrology", label, SIGNS)],
    ),
  ),
  "astro:ascendant": spec("astrology", "상승궁", SIGNS, { timeDependent: true, withhold: ["time_unknown", "not_computable", "engine_failed"] }),
  "astro:midheaven": spec("astrology", "중천", SIGNS, { timeDependent: true }),
  "mbti:type": spec("mbti", "유형", MBTI_TYPES, { bases: ["self_reported"], withhold: [] }),
};

export type PayloadEvidence = { id: string; system: System; label: string; value: string; basis: Basis };
export type Withheld = { id: string; label: string; reason: Reason };
export type Payload = { schemaVersion: typeof PAYLOAD_VERSION; evidence: PayloadEvidence[]; withheld: Withheld[] };

type Source = { birth: ResolvedBirth; saju: EngineResult<SajuData> | null; chart: EngineResult<ChartData> | null };

// 출생 순간을 ±window 움직였을 때 값이 달라지는 evidence id. 계산기를 고치지 않고 다시 계산해 비교한다.
function changedIds(birth: ResolvedBirth, base: Evidence[], window: number): Set<string> {
  const before = new Map(base.map((e) => [e.id, e.value]));
  const changed = new Set<string>();
  for (const utc of [birth.utc - window, birth.utc + window]) {
    const shifted = { ...birth, utc };
    for (const result of [calculateSaju(shifted), calculateChart(shifted)]) {
      for (const e of result.evidence) if (before.has(e.id) && before.get(e.id) !== e.value) changed.add(e.id);
    }
  }
  return changed;
}

// 클라이언트에서 호출한다. 계산기가 허용 범위 밖 값을 내면 예외(코드 오류)다.
export function buildPayload({ birth, saju, chart }: Source): Payload {
  const found = new Map<string, Evidence>();
  const all = [...(saju?.evidence ?? []), ...(chart?.evidence ?? []), { id: "mbti:type", system: "mbti" as const, label: "유형", value: birth.mbti }];
  for (const e of all) {
    if (found.has(e.id)) throw new Error(`중복 evidence id: ${e.id}`);
    if (!SPEC[e.id]) throw new Error(`허용하지 않는 evidence id: ${e.id}`);
    found.set(e.id, e);
  }
  const { timePrecision } = birth;
  const unstable = timePrecision === "unknown" ? new Set<string>() : changedIds(birth, [...found.values()], timePrecision === "exact" ? EXACT_WINDOW_MS : APPROXIMATE_WINDOW_MS);
  const failed = (system: System) => { const r = system === "saju" ? saju : chart; return r === null || r.status === "unavailable"; };

  const evidence: PayloadEvidence[] = [];
  const withheld: Withheld[] = [];
  for (const [id, { system, label, values, timeDependent, bases }] of Object.entries(SPEC)) {
    const item = found.get(id);
    if (!item) {
      withheld.push({ id, label, reason: failed(system) ? "engine_failed" : "not_computable" });
    } else if (item.system !== system || item.label !== label || !values.has(item.value)) {
      throw new Error(`evidence 형식 오류: ${id}`);
    } else if (item.assumed) {
      withheld.push({ id, label, reason: "time_unknown" });
    } else {
      const basis: Basis =
        system === "mbti" ? "self_reported"
        : timePrecision === "unknown" ? (bases.has("default_time") ? "default_time" : "computed")
        : timePrecision === "approximate" ? (timeDependent || unstable.has(id) ? "approximate_time" : "computed")
        : unstable.has(id) ? "near_boundary" : "computed";
      evidence.push({ id, system, label, value: item.value, basis });
    }
  }
  return { schemaVersion: PAYLOAD_VERSION, evidence, withheld };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const exact = (v: unknown, keys: string[]): v is Record<string, unknown> => isObject(v) && Object.keys(v).length === keys.length && keys.every((k) => k in v);

// 서버에서 요청 본문을 검증한다. id별 system·label·값·basis·보류 사유를 SPEC 하나로 대조한다.
// 값이 허용 목록 안에 있는지만 본다. 값이 실제 계산 결과인지는 보증하지 않는다.
export function validatePayload(input: unknown): { ok: true; payload: Payload } | { ok: false; error: string } {
  const fail = (error: string) => ({ ok: false as const, error });
  if (!exact(input, ["schemaVersion", "evidence", "withheld"]) || input.schemaVersion !== PAYLOAD_VERSION) return fail("형식이 올바르지 않습니다.");
  const { evidence, withheld } = input;
  if (!Array.isArray(evidence) || !Array.isArray(withheld)) return fail("형식이 올바르지 않습니다.");
  const seen = new Set<string>();
  const out: Payload = { schemaVersion: PAYLOAD_VERSION, evidence: [], withheld: [] };

  for (const e of evidence) {
    if (!exact(e, ["id", "system", "label", "value", "basis"])) return fail("evidence 형식이 올바르지 않습니다.");
    const s = typeof e.id === "string" ? SPEC[e.id] : undefined;
    if (!s || seen.has(e.id as string)) return fail("알 수 없거나 중복된 evidence입니다.");
    if (e.system !== s.system || e.label !== s.label || typeof e.value !== "string" || !s.values.has(e.value)) return fail("evidence 값이 올바르지 않습니다.");
    if (!s.bases.has(e.basis as Basis)) return fail("evidence 근거 표시가 올바르지 않습니다.");
    seen.add(e.id as string);
    out.evidence.push({ id: e.id as string, system: s.system, label: s.label, value: e.value, basis: e.basis as Basis });
  }
  for (const w of withheld) {
    if (!exact(w, ["id", "label", "reason"])) return fail("보류 항목 형식이 올바르지 않습니다.");
    const s = typeof w.id === "string" ? SPEC[w.id] : undefined;
    if (!s || seen.has(w.id as string) || w.label !== s.label || !s.withhold.has(w.reason as Reason)) return fail("보류 항목이 올바르지 않습니다.");
    seen.add(w.id as string);
    out.withheld.push({ id: w.id as string, label: s.label, reason: w.reason as Reason });
  }
  if (seen.size !== Object.keys(SPEC).length) return fail("모든 항목이 evidence나 보류에 있어야 합니다.");
  if (new Set(out.evidence.map((e) => e.system)).size < 2) return fail("두 체계 이상의 근거가 필요합니다.");
  return { ok: true, payload: out };
}
