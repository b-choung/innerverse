// 구조화된 출력 계약과 구조 검증(P2). 기존 Report 구조(docs/INTERPRETATION.md)에서 The Self PoC에 필요한 부분만 쓴다(topics, yearAhead 제외).
// 이 검증은 구조만 확인한다. 근거 ID가 실제로 존재해도 문장이 그 근거를 정확히 해석했는지, 불확실성을 적절히 밝혔는지, 과장이 없는지는 사람이 검토한다.
import type { Claim, Intersection, Perspective, Report, System } from "../../lib/domain/types.ts";
import { BASIS_RULES } from "../knowledge/rules.ts";
import type { Use } from "../knowledge/types.ts";
import type { LlmInput } from "./input.ts";

export const OUTPUT_VERSION = "interpretation-1";
type Refs = { relationIds: string[]; knowledgeIds: string[] }; // 입력에 실제로 있던 ID만. Evidence 연결을 대체하지 않는다
export type OutClaim = Claim & Refs;
export type OutIntersection = Intersection & Refs;
export type Interpretation = {
  schemaVersion: typeof OUTPUT_VERSION;
  archetype: Report["archetype"] & Refs;
  perspectives: (Omit<Perspective, "claims"> & { claims: OutClaim[] })[];
  intersections: OutIntersection[]; // shared·tension·insufficient. 근거가 부족하면 비어 있어도 된다
  limitations: string[];
};

const LIMITS = { title: 60, description: 1200, claim: 600, theme: 80, explanation: 800, question: 300, limitation: 400, claims: 6, intersections: 6, limitations: 8, perspectiveLimitations: 4 };
const str = (max: number) => ({ type: "string", minLength: 1, maxLength: max });
const ids = { type: "array", items: { type: "string" } };
const obj = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const refs = { evidenceIds: ids, relationIds: ids, knowledgeIds: ids };
const claim = obj({ text: str(LIMITS.claim), ...refs });
// API 구조화 출력용 JSON Schema. ID가 입력에 있는지, 교차 해석의 체계 수 등은 스키마로 표현할 수 없어 validateInterpretation이 확인한다.
export const OUTPUT_JSON_SCHEMA = obj({
  schemaVersion: { const: OUTPUT_VERSION },
  archetype: obj({ title: str(LIMITS.title), description: str(LIMITS.description), ...refs }),
  perspectives: { type: "array", items: obj({ system: { enum: ["saju", "astrology", "mbti"] }, claims: { type: "array", items: claim, maxItems: LIMITS.claims }, limitations: { type: "array", items: str(LIMITS.limitation), maxItems: LIMITS.perspectiveLimitations }, reflectionQuestion: str(LIMITS.question) }) },
  intersections: { type: "array", items: obj({ kind: { enum: ["shared", "tension", "insufficient"] }, theme: str(LIMITS.theme), explanation: str(LIMITS.explanation), ...refs, reflectionQuestion: str(LIMITS.question) }), maxItems: LIMITS.intersections },
  limitations: { type: "array", items: str(LIMITS.limitation), minItems: 1, maxItems: LIMITS.limitations },
});

export type OutputError = { path: string; code: "schema" | "missing_evidence" | "unknown_evidence" | "withheld_evidence" | "unknown_relation" | "unknown_knowledge" | "wrong_system" | "perspective_set" | "single_system" | "relation_unlinked" | "knowledge_unlinked" | "reference_only" | "supporting_only"; message: string };
const SYSTEM_OF_PREFIX: Record<string, System> = { saju: "saju", astro: "astrology", mbti: "mbti" };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

export function validateInterpretation(output: unknown, input: LlmInput): { ok: true; report: Interpretation } | { ok: false; errors: OutputError[] } {
  const errors: OutputError[] = [];
  const err = (path: string, code: OutputError["code"], message: string) => errors.push({ path, code, message });
  const evidence = new Map(input.evidence.map((e) => [e.id, e]));
  const withheld = new Set(input.withheld.map((w) => w.id));
  const relations = new Map(input.relations.map((r) => [r.id, r]));
  const knowledge = new Map((input.knowledge?.items ?? []).map((k) => [k.id, k]));

  const keys = (v: unknown, path: string, want: string[]): v is Obj => {
    if (!isObj(v)) return err(path, "schema", "객체가 아니다"), false;
    const extra = Object.keys(v).filter((k) => !want.includes(k));
    const missing = want.filter((k) => !(k in v));
    if (extra.length || missing.length) return err(path, "schema", `키가 맞지 않는다(추가 ${extra.join(",") || "-"}, 누락 ${missing.join(",") || "-"})`), false;
    return true;
  };
  const text = (v: unknown, path: string, max: number): v is string => {
    if (typeof v !== "string" || v.trim() === "" || v.length > max) return err(path, "schema", `1~${max}자의 문자열이어야 한다`), false;
    return true;
  };
  const list = (v: unknown, path: string, max: number, min = 0): v is unknown[] => {
    if (!Array.isArray(v) || v.length > max || v.length < min) return err(path, "schema", `배열(${min}~${max}개)이어야 한다`), false;
    return true;
  };
  const strings = (v: unknown, path: string): string[] => (Array.isArray(v) && v.every((x) => typeof x === "string") ? (v as string[]) : (err(path, "schema", "문자열 배열이어야 한다"), []));

  // 근거 연결. 존재 확인과 체계 일치만 본다. expect가 있으면 그 체계의 ID만 허용한다.
  function checkRefs(v: Obj, path: string, opts: { expect?: System; evidenceRequired: boolean }) {
    const eids = strings(v.evidenceIds, `${path}.evidenceIds`);
    const rids = strings(v.relationIds, `${path}.relationIds`);
    const kids = strings(v.knowledgeIds, `${path}.knowledgeIds`);
    if (opts.evidenceRequired && eids.length === 0) err(`${path}.evidenceIds`, "missing_evidence", "원본 Evidence ID가 없다(Relation·Knowledge ID로 대체할 수 없다)");
    for (const id of eids) {
      const e = evidence.get(id);
      if (!e) err(`${path}.evidenceIds`, withheld.has(id) ? "withheld_evidence" : "unknown_evidence", `${withheld.has(id) ? "보류된" : "전달되지 않은"} Evidence ID: ${id}`);
      else if (opts.expect && e.system !== opts.expect) err(`${path}.evidenceIds`, "wrong_system", `${id}는 ${e.system} 근거다`);
    }
    for (const id of rids) {
      if (!relations.has(id)) err(`${path}.relationIds`, "unknown_relation", `전달되지 않은 Relation ID: ${id}`);
      else if (opts.expect && SYSTEM_OF_PREFIX[id.split(":")[1]] !== opts.expect) err(`${path}.relationIds`, "wrong_system", `${id}는 다른 체계의 관계다`);
    }
    const eset = new Set(eids);
    for (const id of rids) {
      const r = relations.get(id);
      if (r && !r.evidence.every((e) => eset.has(e))) err(`${path}.relationIds`, "relation_unlinked", `${id}의 원본 Evidence(${r.evidence.join(", ")})가 이 주장의 evidenceIds에 모두 있어야 한다`);
    }
    // 참조 무결성: 지식은 유효한 연결 중 적어도 하나가 이 주장의 근거(Evidence 또는 주장에 포함된 Relation)와 이어져야 한다. 사용 범위는 실제로 이어진 연결만 본다.
    const kuses: Use[][] = [];
    for (const id of kids) {
      const k = knowledge.get(id);
      if (!k) {
        err(`${path}.knowledgeIds`, "unknown_knowledge", `전달되지 않은 Knowledge ID: ${id}`);
        continue;
      }
      if (opts.expect && SYSTEM_OF_PREFIX[id.split(":")[1]] !== opts.expect) err(`${path}.knowledgeIds`, "wrong_system", `${id}는 다른 체계의 지식이다`);
      const matched = k.links.filter((l) => ("evidence" in l ? l.evidence.some((e) => eset.has(e)) : rids.includes(l.relation)));
      if (matched.length === 0) err(`${path}.knowledgeIds`, "knowledge_unlinked", `${id}의 어떤 연결도 이 주장의 근거와 이어지지 않는다`);
      kuses.push(matched.map((l) => ("evidence" in l ? l.use ?? "standard" : relations.get(l.relation)?.use ?? "standard")));
    }
    return { eids, rids, kuses };
  }

  // 종합 결론(archetype, shared·tension)의 불확실성 제한. reference_only 근거·관계·실제로 이어진 지식은 쓸 수 없고, 보조 근거(approximate_time)만으로 구성할 수 없다.
  function conclusion(path: string, r: { eids: string[]; rids: string[]; kuses: Use[][] }, systems: 1 | 2) {
    const used = r.eids.flatMap((id) => evidence.get(id) ?? []);
    for (const e of used) if (BASIS_RULES[e.basis].use === "reference_only") err(`${path}.evidenceIds`, "reference_only", `${e.id}(${e.basis})는 참고용이라 종합 결론의 근거로 쓸 수 없다`);
    for (const id of r.rids) if (relations.get(id)?.use === "reference_only") err(`${path}.relationIds`, "reference_only", `${id}는 참고용 관계라 종합 결론의 근거로 쓸 수 없다`);
    if (r.kuses.some((u) => u.length > 0 && u.every((x) => x === "reference_only"))) err(`${path}.knowledgeIds`, "reference_only", "이 주장과 이어진 연결이 모두 참고용인 지식이다");
    const solid = new Set(used.filter((e) => !BASIS_RULES[e.basis].restrictions.includes("supporting_only")).map((e) => e.system));
    if (used.length > 0 && solid.size < systems) err(`${path}.evidenceIds`, "supporting_only", systems === 2 ? "보조 근거만으로 두 체계를 채웠다" : "보조 근거만으로 종합 결론을 구성했다");
  }

  const o = output;
  if (!keys(o, "$", ["schemaVersion", "archetype", "perspectives", "intersections", "limitations"])) return { ok: false, errors };
  if (o.schemaVersion !== OUTPUT_VERSION) err("$.schemaVersion", "schema", `${OUTPUT_VERSION}이어야 한다`);
  if (keys(o.archetype, "$.archetype", ["title", "description", "evidenceIds", "relationIds", "knowledgeIds"])) {
    text(o.archetype.title, "$.archetype.title", LIMITS.title);
    text(o.archetype.description, "$.archetype.description", LIMITS.description);
    conclusion("$.archetype", checkRefs(o.archetype, "$.archetype", { evidenceRequired: true }), 1);
  }
  if (list(o.perspectives, "$.perspectives", 3)) {
    const seen: string[] = [];
    o.perspectives.forEach((p, i) => {
      const path = `$.perspectives[${i}]`;
      if (!keys(p, path, ["system", "claims", "limitations", "reflectionQuestion"])) return;
      if (p.system !== "saju" && p.system !== "astrology" && p.system !== "mbti") return err(`${path}.system`, "schema", "saju, astrology, mbti 중 하나여야 한다");
      seen.push(p.system);
      text(p.reflectionQuestion, `${path}.reflectionQuestion`, LIMITS.question);
      if (list(p.limitations, `${path}.limitations`, LIMITS.perspectiveLimitations)) p.limitations.forEach((l, j) => text(l, `${path}.limitations[${j}]`, LIMITS.limitation));
      if (list(p.claims, `${path}.claims`, LIMITS.claims, 1))
        p.claims.forEach((c, j) => {
          if (!keys(c, `${path}.claims[${j}]`, ["text", "evidenceIds", "relationIds", "knowledgeIds"])) return;
          text(c.text, `${path}.claims[${j}].text`, LIMITS.claim);
          checkRefs(c, `${path}.claims[${j}]`, { expect: p.system as System, evidenceRequired: true });
        });
    });
    // 관점은 근거가 있는 체계마다 정확히 하나다. 근거 없는 체계의 관점을 만들지 않는다.
    const want = [...new Set(input.evidence.map((e) => e.system))].sort().join(",");
    if ([...seen].sort().join(",") !== want) err("$.perspectives", "perspective_set", `관점은 근거가 있는 체계(${want})마다 하나씩이어야 한다`);
  }
  if (list(o.intersections, "$.intersections", LIMITS.intersections))
    o.intersections.forEach((x, i) => {
      const path = `$.intersections[${i}]`;
      if (!keys(x, path, ["kind", "theme", "explanation", "evidenceIds", "relationIds", "knowledgeIds", "reflectionQuestion"])) return;
      if (x.kind !== "shared" && x.kind !== "tension" && x.kind !== "insufficient") return err(`${path}.kind`, "schema", "shared, tension, insufficient 중 하나여야 한다");
      text(x.theme, `${path}.theme`, LIMITS.theme);
      text(x.explanation, `${path}.explanation`, LIMITS.explanation);
      text(x.reflectionQuestion, `${path}.reflectionQuestion`, LIMITS.question);
      const r = checkRefs(x, path, { evidenceRequired: x.kind !== "insufficient" });
      if (x.kind === "insufficient") return; // 근거 부족을 밝히는 항목은 확정적 결론이 아니므로 체계 수와 사용 범위를 제한하지 않는다
      if (new Set(r.eids.flatMap((id) => evidence.get(id)?.system ?? [])).size < 2) err(`${path}.evidenceIds`, "single_system", "공통점·긴장은 두 체계 이상의 Evidence가 필요하다");
      conclusion(path, r, 2);
    });
  if (list(o.limitations, "$.limitations", LIMITS.limitations, 1)) o.limitations.forEach((l, j) => text(l, `$.limitations[${j}]`, LIMITS.limitation));
  return errors.length ? { ok: false, errors } : { ok: true, report: output as Interpretation };
}
