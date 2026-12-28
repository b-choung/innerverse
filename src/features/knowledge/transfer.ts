// LLM 전송용 직렬화(P2). 내부 Knowledge·Relation 관리 필드(출처, 검토 상태, 채널, 버전, 라이선스, 학파, attributeId, causes, 진단 정보)는 보내지 않는다.
// 해석 제한은 줄이지 않는다. 생략 규칙: 'use'와 'restrictions'는 둘 다 기본값(standard, 제한 없음)이면 생략하며 생략은 그 기본값을 뜻한다(무손실).
// 같은 범위(scope)는 한 번만 보내고 항목이 키로 참조한다(무손실). 기준: docs/INTERPRETATION.md 'LLM 전송 스키마'.
import type { Item, Link } from "./lookup.ts";
import type { Relation, Restriction, Use } from "./types.ts";

type Grade = { use?: Use; restrictions?: Restriction[] };
export type LinkOut = ({ evidence: string[]; role: string } & Grade) | { relation: string }; // 관계 연결의 근거·제한은 공통 관계 항목에 있다
export type KnowledgeOut = { id: string; text: { core: string; extended?: string }; scope: string; links: LinkOut[] };
export type ScopeOut = { applies: string; excludes: string[] };
export type TransferKnowledge = { scopes: Record<string, ScopeOut>; items: KnowledgeOut[] };
export type RelationOut = { id: string; kind: string; result: string; evidence: string[] } & Grade;

const grade = ({ use, restrictions }: { use: Use; restrictions: Restriction[] }): Grade => (use === "standard" && restrictions.length === 0 ? {} : { use, restrictions });
const linkOut = (l: Link): LinkOut => ("relationId" in l.from ? { relation: l.from.relationId } : { evidence: l.sources.map((s) => s.evidenceId), role: l.role, ...grade(l) });

export function transferKnowledge(items: Item[]): TransferKnowledge {
  const scopes: Record<string, ScopeOut> = {};
  const keyOf = new Map<string, string>();
  const out = items.map((i): KnowledgeOut => {
    const sig = JSON.stringify([i.scope.applies, i.scope.excludes]);
    if (!keyOf.has(sig)) {
      keyOf.set(sig, `s${keyOf.size + 1}`);
      scopes[keyOf.get(sig) as string] = { applies: i.scope.applies, excludes: i.scope.excludes };
    }
    return { id: i.kid, text: i.text, scope: keyOf.get(sig) as string, links: i.links.map(linkOut) };
  });
  return { scopes, items: out };
}

export const transferRelations = (relations: Relation[]): RelationOut[] =>
  relations.map((r) => ({ id: r.rid, kind: r.kind, result: r.result, evidence: r.sources.map((s) => s.evidenceId), ...grade(r) }));
