// Evidence 기반 지식 조회(K5). payload와 파생 관계에서 조회 키를 정하고, 로더가 고른 Knowledge에서 결정론적으로 찾는다.
// 해석은 만들지 않는다. 점수·토큰 예산에 따른 선택은 하지 않는다(K6). 기준: docs/KNOWLEDGE_BASE.md 8절.
import { MBTI_TYPES } from "../../lib/domain/types.ts";
import type { Payload, PayloadEvidence } from "../interpretation/payload.ts";
import { attributeOf, splitGanji } from "./attributes.ts";
import { loadKnowledge, type LoadResult } from "./load.ts";
import { detectRelations, readStems, type Skipped } from "./relations.ts";
import { propagate } from "./rules.ts";
import type { Knowledge, Relation, RelationSource, Restriction, Use } from "./types.ts";
import type { Basis } from "./types.ts";

type Query = { system: Knowledge["system"]; layer: Knowledge["layer"]; type: string; key: string; link: Link };
// 한 지식 항목이 한 근거와 이어진 정보. 같은 kid라도 근거마다 따로 유지한다. 근거 id(Evidence, Relation)와 Knowledge id, Attribute id는 섞지 않는다.
export type Link = {
  from: { evidenceId: string } | { relationId: string };
  role: string; // 근거가 이 지식에서 맡은 역할(예: 'year-stem', 'day-master', 'sun-sign')
  attributeId?: string; // 같은 키의 규칙 속성(K3). 근거가 아니라 참고 연결이다
  sources: RelationSource[]; // 원본 Evidence와 basis
  causes: Basis[];
  restrictions: Restriction[];
  use: Use;
};
export type Item = Pick<Knowledge, "kid" | "system" | "layer" | "subject" | "text" | "scope"> & { links: Link[] };
// 조회 키에 해당하는 자료가 없거나(reason 없음) 있지만 현재 모드에서 쓸 수 없는(reason) 경우. 보류된 Evidence는 조회 키가 만들어지지 않으므로 여기에 들어오지 않는다.
export type Gap = { system: Knowledge["system"]; layer: Knowledge["layer"]; subject: Knowledge["subject"]; links: Link[]; reason?: "not_content" | "not_approved" };
export type Lookup = { mode: LoadResult["mode"]; items: Item[]; relations: Relation[]; missing: Gap[]; unavailable: Gap[]; skipped: Skipped[] };

const evidenceLink = (evidence: PayloadEvidence[], role: string, attributeId?: string): Link => {
  const sources = evidence.map((e) => ({ evidenceId: e.id, basis: e.basis }));
  return { from: { evidenceId: evidence[0].id }, role, attributeId, sources, ...propagate(sources) };
};
// 관계에서 나온 지식은 관계에 이미 적용된 제한을 그대로 가져온다(다시 계산하거나 완화하지 않는다).
const relationLink = (r: Relation): Link => ({ from: { relationId: r.rid }, role: r.kind, sources: r.sources, causes: r.causes, restrictions: r.restrictions, use: r.use });

function queries(payload: Payload, relations: Relation[], stems: ReturnType<typeof readStems>["slots"], dayInconsistent: boolean): Query[] {
  const out: Query[] = [];
  const add = (system: Query["system"], layer: Query["layer"], type: string, key: string, link: Link) => out.push({ system, layer, type, key, link });
  const byId = new Map(payload.evidence.map((e) => [e.id, e]));
  // 사주: 천간·지지는 유효한 갑자만 분해한다. 일간은 값(stem)과 역할(day-master)을 따로 조회한다.
  for (const pos of ["year", "month", "day", "hour"] as const) {
    const pillar = byId.get(`saju:${pos}`);
    if (pos === "day" ? dayInconsistent : false) continue; // 일간·일주가 어긋나면 일주를 쓰지 않는다
    const parts = pillar && splitGanji(pillar.value);
    if (pillar && !parts) throw new Error(`유효한 간지가 아니다: ${pillar.value}`);
    if (pillar && parts) add("saju", "symbol", "branch", parts.branch.subject.key, evidenceLink([pillar], `${pos}-branch`, parts.branch.aid));
    const slot = stems.get(pos);
    if (!slot) continue;
    const aid = attributeOf("stem", slot.stem)?.aid;
    add("saju", "symbol", "stem", slot.stem, evidenceLink(slot.evidence, pos === "day" ? "day-master" : `${pos}-stem`, aid));
    if (pos === "day") add("saju", "symbol", "day-master", slot.stem, evidenceLink(slot.evidence, "day-master", aid));
  }
  for (const r of relations) add("saju", "relation", r.kind, r.result, relationLink(r));
  // 점성술: 천체(기능)와 별자리(방식)를 따로 조회하고, 같은 별자리여도 근거마다 역할을 유지한다. 상승궁·중천은 천체가 아니다.
  for (const e of payload.evidence.filter((e) => e.system === "astrology")) {
    const name = e.id.slice("astro:".length);
    const angle = name === "ascendant" || name === "midheaven";
    const sign = attributeOf("sign", e.value);
    if (!sign) throw new Error(`별자리가 아니다: ${e.value}`);
    add("astrology", "symbol", angle ? "angle" : "planet", name, evidenceLink([e], name));
    add("astrology", "symbol", "sign", e.value, evidenceLink([e], `${name}-sign`, sign.aid));
  }
  // MBTI: 선호 지표는 유형 글자에서 파생된 정보이며 별개의 근거가 아니다(같은 Evidence에 연결).
  const mbti = byId.get("mbti:type");
  if (mbti) {
    if (!MBTI_TYPES.includes(mbti.value)) throw new Error(`MBTI 유형이 아니다: ${mbti.value}`);
    add("mbti", "symbol", "type", mbti.value, evidenceLink([mbti], "type"));
    [...mbti.value].forEach((letter, i) => add("mbti", "symbol", "preference", letter, evidenceLink([mbti], `preference-${i + 1}`)));
  }
  return out;
}

const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const linkKey = (l: Link) => ("evidenceId" in l.from ? l.from.evidenceId : l.from.relationId) + "|" + l.role;
const subjectKey = (g: { system: string; layer: string; subject: { type: string; key: string } }) => `${g.system}|${g.layer}|${g.subject.type}|${g.subject.key}`;

// 순수 조회: 이미 검증·선택된 LoadResult를 받는다. 공개 진입점은 아래 lookupKnowledge이며 모드는 서버 설정이 정한다.
export function lookup(payload: Payload, loaded: LoadResult): Lookup {
  const { slots, skipped } = readStems(payload);
  const { relations } = detectRelations(payload);
  const qs = queries(payload, relations, slots, skipped.some((s) => s.reason === "day_master_mismatch"));
  const items = new Map<string, Item>();
  const gaps = new Map<string, Gap>();
  for (const q of qs) {
    const subject = { type: q.type, key: q.key };
    const found = loaded.items.filter((k) => k.system === q.system && k.layer === q.layer && k.subject.type === q.type && k.subject.key === q.key);
    if (found.length) {
      for (const k of found) {
        const item = items.get(k.kid) ?? { kid: k.kid, system: k.system, layer: k.layer, subject: k.subject, text: k.text, scope: k.scope, links: [] };
        item.links.push(q.link); // 본문은 한 번, 연결은 근거별로
        items.set(k.kid, item);
      }
      continue;
    }
    const blocked = loaded.excluded.find((x) => x.system === q.system && x.layer === q.layer && x.subject.type === q.type && x.subject.key === q.key);
    const gap: Gap = { system: q.system, layer: q.layer, subject, links: [], ...(blocked ? { reason: blocked.reason } : {}) };
    const key = subjectKey(gap) + (blocked ? "|u" : "|m");
    gaps.set(key, gaps.get(key) ?? gap);
    gaps.get(key)?.links.push(q.link);
  }
  const sortGap = (a: Gap, b: Gap) => order(subjectKey(a), subjectKey(b));
  for (const g of [...items.values(), ...gaps.values()]) g.links.sort((a, b) => order(linkKey(a), linkKey(b)));
  const all = [...gaps.values()];
  return {
    mode: loaded.mode,
    items: [...items.values()].sort((a, b) => order(a.kid, b.kid)),
    relations,
    missing: all.filter((g) => !g.reason).sort(sortGap),
    unavailable: all.filter((g) => g.reason).sort(sortGap),
    skipped,
  };
}

// 공개용 진입점: 검증되지 않은 목록을 받지 않는다. 자료는 K2 loadKnowledge(서버 설정 모드)가 검증·선택한다.
export const lookupKnowledge = (payload: Payload, data: unknown): Lookup => lookup(payload, loadKnowledge(data));
