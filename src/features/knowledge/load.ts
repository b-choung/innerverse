// 지식 자료 검증과 조회 모드별 로더. 기준: docs/KNOWLEDGE_BASE.md 6절.
// 타입 선언은 런타임 데이터를 보장하지 않으므로 unknown으로 받아 직접 검사한다. 범용 스키마 프레임워크는 아니다.
import type { Knowledge, Source } from "./types.ts";

export type KnowledgeBase = { sources: Source[]; knowledge: Knowledge[] };
export type Mode = "public" | "dev";
export type Excluded = { kid: string; system: Knowledge["system"]; layer: Knowledge["layer"]; subject: Knowledge["subject"]; reason: "not_content" | "not_approved" };
export type LoadResult = { mode: Mode; items: Knowledge[]; excluded: Excluded[] };

export class KnowledgeValidationError extends Error {
  problems: string[];
  constructor(problems: string[]) {
    super(`지식 자료 검증 실패 (${problems.length}건)\n- ${problems.join("\n- ")}`);
    this.problems = problems;
  }
}

// dev는 서버 설정 KNOWLEDGE_MODE=dev이고 production이 아닐 때만 켠다. 그 밖의 값(없음, 오타, 대소문자 차이)은 모두 public이다.
// 요청 값에서 모드를 받지 않는다. endpoint는 이 함수의 결과만 쓰고 모드를 요청에서 읽지 않는다.
export const resolveMode = (value: string | undefined, nodeEnv: string | undefined): Mode => (value === "dev" && nodeEnv !== "production" ? "dev" : "public");

const PREFIX = { saju: "saju", astrology: "astro", mbti: "mbti" } as const; // evidence id와 같은 접두어
const REVIEW_RANK = { draft: 0, source_checked: 1, reviewed: 2, approved: 3 } as const;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

type Err = string[];
// 허용한 키만 있고 필수 키가 모두 있는지 본다. 허용되지 않은 필드(체계 간 대응 필드 포함)는 오류다.
function shape(v: unknown, path: string, required: string[], optional: string[], errs: Err): v is Record<string, unknown> {
  if (!isObj(v)) return errs.push(`${path}: 객체가 아니다`), false;
  for (const k of required) if (!(k in v)) errs.push(`${path}.${k}: 필수 필드 없음`);
  for (const k of Object.keys(v)) if (!required.includes(k) && !optional.includes(k)) errs.push(`${path}.${k}: 허용되지 않은 필드`);
  return true;
}
const oneOf = (v: unknown, path: string, allowed: readonly string[], errs: Err) => {
  if (typeof v !== "string" || !allowed.includes(v)) errs.push(`${path}: 허용되지 않은 값 ${JSON.stringify(v)}`);
};
const text = (v: unknown, path: string, errs: Err) => {
  if (!str(v)) errs.push(`${path}: 비어 있지 않은 문자열이어야 한다`);
};
const date = (v: unknown, path: string, errs: Err) => {
  if (typeof v !== "string" || !DATE.test(v)) errs.push(`${path}: YYYY-MM-DD가 아니다`);
};

function checkSource(v: unknown, path: string, errs: Err) {
  if (!shape(v, path, ["id", "kind", "title", "existence", "rights", "checkedAt"], ["locator", "edition", "via"], errs)) return;
  if (!str(v.id) || !v.id.startsWith("S-")) errs.push(`${path}.id: 'S-'로 시작해야 한다`);
  oneOf(v.kind, `${path}.kind`, ["classic", "reference", "official", "author-draft"], errs);
  text(v.title, `${path}.title`, errs);
  oneOf(v.existence, `${path}.existence`, ["confirmed", "unconfirmed"], errs);
  if (shape(v.rights, `${path}.rights`, ["status", "note"], [], errs)) {
    oneOf(v.rights.status, `${path}.rights.status`, ["public-domain", "licensed", "copyrighted-no-copy", "unknown"], errs);
    text(v.rights.note, `${path}.rights.note`, errs);
  }
  date(v.checkedAt, `${path}.checkedAt`, errs);
  for (const k of ["locator", "edition", "via"]) if (k in v) text(v[k], `${path}.${k}`, errs);
}

function checkKnowledge(v: unknown, path: string, errs: Err) {
  const req = ["kid", "system", "layer", "subject", "school", "tradition", "text", "scope", "sources", "channel", "review", "version", "license", "changes"];
  if (!shape(v, path, req, [], errs)) return;
  oneOf(v.system, `${path}.system`, Object.keys(PREFIX), errs);
  const prefix = PREFIX[v.system as keyof typeof PREFIX];
  // 한 항목은 한 체계에만 속한다. 다른 체계의 kid를 쓰는 것을 막는다.
  if (!str(v.kid) || !prefix || !v.kid.startsWith(`k:${prefix}:`)) errs.push(`${path}.kid: 'k:${prefix}:'로 시작해야 한다`);
  oneOf(v.layer, `${path}.layer`, ["symbol", "relation"], errs);
  if (shape(v.subject, `${path}.subject`, ["type", "key"], [], errs)) (["type", "key"] as const).forEach((k) => text((v.subject as Record<string, unknown>)[k], `${path}.subject.${k}`, errs));
  text(v.school, `${path}.school`, errs);
  oneOf(v.tradition, `${path}.tradition`, ["traditional", "modern-psychological", "classical"], errs);
  if (shape(v.text, `${path}.text`, ["core"], ["extended"], errs)) {
    text(v.text.core, `${path}.text.core`, errs);
    if ("extended" in v.text) text(v.text.extended, `${path}.text.extended`, errs);
  }
  if (shape(v.scope, `${path}.scope`, ["applies", "excludes"], [], errs)) {
    text(v.scope.applies, `${path}.scope.applies`, errs);
    if (!Array.isArray(v.scope.excludes) || !v.scope.excludes.every(str)) errs.push(`${path}.scope.excludes: 문자열 배열이어야 한다`);
  }
  if (!Array.isArray(v.sources)) errs.push(`${path}.sources: 배열이 아니다`);
  else
    v.sources.forEach((r, i) => {
      if (!shape(r, `${path}.sources[${i}]`, ["sourceId", "support"], ["locator"], errs)) return;
      text(r.sourceId, `${path}.sources[${i}].sourceId`, errs);
      oneOf(r.support, `${path}.sources[${i}].support`, ["supports", "partial", "unchecked"], errs);
    });
  oneOf(v.channel, `${path}.channel`, ["fixture", "content"], errs);
  if (shape(v.review, `${path}.review`, ["status", "date"], ["by"], errs)) {
    oneOf(v.review.status, `${path}.review.status`, Object.keys(REVIEW_RANK), errs);
    date(v.review.date, `${path}.review.date`, errs);
    if ("by" in v.review) text(v.review.by, `${path}.review.by`, errs);
  }
  text(v.version, `${path}.version`, errs);
  oneOf(v.license, `${path}.license`, ["own-work", "quoted"], errs);
  if (!Array.isArray(v.changes)) errs.push(`${path}.changes: 배열이 아니다`);
  else v.changes.forEach((c, i) => shape(c, `${path}.changes[${i}]`, ["version", "date", "note"], [], errs));
  if (v.channel === "fixture" && !(isObj(v.text) && typeof v.text.core === "string" && v.text.core.startsWith("[가상"))) errs.push(`${path}: fixture 문장은 '[가상'으로 시작해 가상 자료임을 표시해야 한다`);
}

// 검토 상태와 출처 검증 상태의 일관성. 공개 승인 요건(approved):
//  1) 책임자(review.by) 기록, 2) 내용 근거 support='supports'인 출처가 하나 이상이고 그 출처의 존재가 confirmed,
//  3) 그 출처의 이용 조건이 unknown이 아님, 4) 그 출처가 작성자 초안(author-draft)이 아님.
// source_checked는 존재가 확인된 출처에 대한 support 확인(unchecked 아님)이, reviewed는 거기에 review.by와 이용 조건 확인이 더해진다.
// 반환값은 위반 사유 목록이며 비어 있으면 충족이다. approved가 아니어도 같은 틀로 해당 단계의 요건을 본다.
export function reviewProblems(k: Knowledge, sources: ReadonlyMap<string, Source>): string[] {
  const rank = REVIEW_RANK[k.review.status];
  const out: string[] = [];
  if (rank < 1) return out;
  const checked = k.sources.filter((r) => r.support !== "unchecked" && sources.get(r.sourceId)?.existence === "confirmed");
  if (checked.length === 0) out.push("존재가 확인된 출처에 대한 내용 근거 확인이 없다");
  if (rank < 2) return out;
  if (!k.review.by) out.push("review.by가 없다");
  if (checked.some((r) => sources.get(r.sourceId)?.rights.status === "unknown")) out.push("이용 조건이 확인되지 않은 출처를 근거로 쓴다");
  // 이용 조건을 확인했어도 이용 방식이 허용되는지는 별개다. 인용(quoted)은 복제 가능한 출처(public-domain, licensed)만 허용한다.
  // 참고하거나 독자적으로 다시 쓴 own-work는 copyrighted-no-copy 출처도 허용한다. 세부 이용 범위는 현재 타입으로 표현하지 못한다.
  if (k.license === "quoted" && k.sources.some((r) => !["public-domain", "licensed"].includes(sources.get(r.sourceId)?.rights.status ?? ""))) out.push("복제할 수 없는 출처를 인용(quoted)한다");
  if (rank < 3) return out;
  const strong = checked.filter((r) => r.support === "supports" && sources.get(r.sourceId)?.kind !== "author-draft");
  if (strong.length === 0) out.push("작성자 초안이 아닌 출처로 내용이 뒷받침된다(supports)는 확인이 없다");
  return out;
}

// 구조·참조·일관성을 모두 검사하고 문제를 한꺼번에 던진다. 통과하면 같은 객체를 타입을 붙여 돌려준다.
export function validateKnowledgeBase(data: unknown): KnowledgeBase {
  const errs: Err = [];
  if (!shape(data, "base", ["sources", "knowledge"], [], errs) || !Array.isArray(data.sources) || !Array.isArray(data.knowledge)) {
    throw new KnowledgeValidationError(errs.length ? errs : ["base: sources와 knowledge는 배열이어야 한다"]);
  }
  data.sources.forEach((s, i) => checkSource(s, `sources[${i}]`, errs));
  data.knowledge.forEach((k, i) => checkKnowledge(k, `knowledge[${i}]`, errs));
  const dup = (ids: unknown[], what: string) => ids.forEach((id, i) => ids.indexOf(id) !== i && errs.push(`${what} 중복: ${String(id)}`));
  dup(data.sources.map((s) => (s as Source)?.id), "Source ID");
  dup(data.knowledge.map((k) => (k as Knowledge)?.kid), "Knowledge ID");
  if (errs.length) throw new KnowledgeValidationError(errs); // 구조가 깨졌으면 참조 검사는 하지 않는다
  const sources = new Map((data.sources as Source[]).map((s) => [s.id, s]));
  for (const s of sources.values()) if (s.via && !sources.has(s.via)) errs.push(`Source ${s.id}: via가 없는 출처를 가리킨다 (${s.via})`);
  for (const k of data.knowledge as Knowledge[]) {
    for (const r of k.sources) if (!sources.has(r.sourceId)) errs.push(`${k.kid}: 존재하지 않는 Source ID ${r.sourceId}`);
    if (!k.sources.some((r) => !sources.has(r.sourceId))) for (const p of reviewProblems(k, sources)) errs.push(`${k.kid}: ${k.review.status} 상태와 출처 상태가 모순된다 — ${p}`);
  }
  if (errs.length) throw new KnowledgeValidationError(errs);
  return data as unknown as KnowledgeBase;
}

// 순수 로더: 모드를 인자로 받는다(테스트용). 이 함수는 production 제한을 적용하지 않으므로 서버 진입점이 직접 쓰지 않는다.
// 유효하지만 이 모드에서 못 쓰는 자료는 excluded로 돌려주고(오류 아님), 구조가 잘못된 자료는 validate가 던진다.
// 공개용이 없어도 fixture나 미승인 자료로 대체하지 않는다.
const id = ({ kid, system, layer, subject }: Knowledge) => ({ kid, system, layer, subject });
export function selectKnowledge(data: unknown, mode: Mode): LoadResult {
  const base = validateKnowledgeBase(data);
  const sorted = [...base.knowledge].sort((a, b) => (a.kid < b.kid ? -1 : 1));
  if (mode === "dev") return { mode, items: sorted, excluded: [] };
  const items: Knowledge[] = [];
  const excluded: Excluded[] = [];
  for (const k of sorted) {
    if (k.channel !== "content") excluded.push({ ...id(k), reason: "not_content" });
    else if (k.review.status !== "approved") excluded.push({ ...id(k), reason: "not_approved" });
    else items.push(k);
  }
  return { mode, items, excluded };
}

// 서버 진입점: mode 인자가 없고 서버 환경 설정으로만 모드를 정한다. 요청과 호출자는 dev를 지정할 수 없다.
export const loadKnowledge = (data: unknown): LoadResult => selectKnowledge(data, resolveMode(process.env.KNOWLEDGE_MODE, process.env.NODE_ENV));
