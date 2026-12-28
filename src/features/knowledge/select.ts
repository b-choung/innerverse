// 추정 토큰 예산 안에서 조회 결과를 고른다(K6). 토큰 수는 글자 수 기반 추정이며 실제 API 토큰 수가 아니다.
// 선택된 항목의 근거 연결과 해석 제한은 줄이지 않는다. 기준: docs/KNOWLEDGE_BASE.md 8절.
import type { System } from "../../lib/domain/types.ts";
import type { Item, Link, Lookup } from "./lookup.ts";
import type { Relation } from "./types.ts";

export const DEFAULT_ESTIMATED_TOKEN_BUDGET = 1500; // 임시 추정 예산(2026-12-27 승인). 실측 전에는 상한 준수를 보증하지 않는다.
const ASCII_TOKENS_PER_CHAR = 0.3; // 가정값(미실측)
const OTHER_TOKENS_PER_CHAR = 1; // 한글 등 비ASCII 글자: 가정값(미실측)

// 추정 공식: ceil(ASCII 글자 수 × 0.3 + 그 밖의 글자 수 × 1). 둘 다 가정값이다.
export function estimateTokens(text: string): number {
  let sum = 0;
  for (const ch of text) sum += ch.charCodeAt(0) < 128 ? ASCII_TOKENS_PER_CHAR : OTHER_TOKENS_PER_CHAR;
  return Math.ceil(sum);
}

// 전송 대상으로 가정한 직렬화: kid, 본문, 범위, 근거별 연결(근거·역할·제한·사용 범위), 필요한 파생 관계.
// 출처·검토 상태·attributeId·causes(sources의 basis로 알 수 있음)·진단 정보는 보내지 않으므로 포함하지 않는다.
// 최종 LLM 전송 스키마가 정해지면 이 직렬화와 추정값을 다시 맞춰야 한다. 원본 payload와 시스템 프롬프트의 비용은 포함하지 않는다.
const linkOut = ({ from, role, sources, restrictions, use }: Link) => ("relationId" in from ? { from, role, restrictions, use } : { role, sources, restrictions, use }); // 관계 연결의 근거는 관계 항목에, Evidence 연결의 from은 sources[0]과 같아 생략한다
const relationOut = ({ rid, kind, result, sources, restrictions, use }: Relation) => ({ rid, kind, result, sources, restrictions, use });
const estimatedTokensOf = (items: Item[], relations: Relation[]) =>
  estimateTokens(JSON.stringify({ knowledge: items.map((i) => ({ kid: i.kid, text: i.text, scope: i.scope, links: i.links.map(linkOut) })), relations: relations.map(relationOut) }));

const neededRelations = (items: Item[], all: Relation[]) => {
  const ids = new Set(items.flatMap((i) => i.links.flatMap((l) => ("relationId" in l.from ? [l.from.relationId] : []))));
  return all.filter((r) => ids.has(r.rid)); // 선택된 관계 지식의 원본 관계는 항상 포함한다
};

export type Omitted = { kid: string; system: System; what: "item" | "extended"; reason: "estimated_budget" };
export type Selection = Omit<Lookup, "relations"> & {
  relations: Relation[]; // 선택된 관계 지식이 가리키는 관계만
  omitted: Omitted[]; // 예산 때문에 뺀 것. missing/unavailable과 구분한다
  systems: Record<System, { candidates: number; selected: number }>; // candidates 0이면 조회 가능한 자료가 없는 체계
  budget: { estimatedTokenBudget: number; estimatedTokensBefore: number; estimatedTokensAfter: number; status: "within" | "exceeded"; reason?: "required_items_exceed_budget" };
};

const GENERATIONAL = new Set(["uranus", "neptune", "pluto"]);
const roleKey = (l: Link) => l.role.replace(/-sign$/, "");
// 제외 우선순위(낮을수록 먼저 제외): 0 세대 천체 근거뿐인 항목, 1 모든 연결이 reference_only인 항목, 2 그 밖.
// basis를 신뢰도 점수로 쓰지 않는다. 확정 사용 가능한 연결이 하나라도 있으면 reference_only 연결이 있어도 낮추지 않는다. 관계 항목도 관계라는 이유로 낮추지 않는다.
const tier = (i: Item) => (i.links.every((l) => GENERATIONAL.has(roleKey(l))) ? 0 : i.links.every((l) => l.use === "reference_only") ? 1 : 2);
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const SYSTEMS = ["saju", "astrology", "mbti"] as const;

export function selectWithinBudget(found: Lookup, estimatedTokenBudget = DEFAULT_ESTIMATED_TOKEN_BUDGET): Selection {
  if (!Number.isFinite(estimatedTokenBudget) || estimatedTokenBudget <= 0) throw new Error("추정 토큰 예산은 양수여야 한다");
  const all = [...found.items].sort((a, b) => cmp(a.kid, b.kid));
  const before = estimatedTokensOf(all, neededRelations(all, found.relations));
  // 체계마다 보존할 항목 하나(조회 가능한 자료가 있는 체계만): 우선순위가 가장 높은 항목, 같으면 연결이 많은 것, 그래도 같으면 kid가 앞선 것.
  const keep = (system: System) => all.filter((i) => i.system === system).sort((a, b) => tier(b) - tier(a) || b.links.length - a.links.length || cmp(a.kid, b.kid))[0];
  const protectedKids = new Set(SYSTEMS.flatMap((s) => keep(s) ?? []).map((i) => i.kid));
  let items = all;
  const omitted: Omitted[] = [];
  const cost = () => estimatedTokensOf(items, neededRelations(items, found.relations));
  const count = (list: Item[], system: System) => list.filter((i) => i.system === system).length;
  // 1단계: core를 남기고 extended부터 뺀다(우선순위 낮은 항목, 연결이 적은 항목, kid 순).
  const extendedFirst = all.filter((i) => i.text.extended !== undefined).sort((a, b) => tier(a) - tier(b) || a.links.length - b.links.length || cmp(a.kid, b.kid));
  for (const i of extendedFirst) {
    if (cost() <= estimatedTokenBudget) break;
    items = items.map((x) => (x.kid === i.kid ? { ...x, text: { core: x.text.core } } : x));
    omitted.push({ kid: i.kid, system: i.system, what: "extended", reason: "estimated_budget" });
  }
  // 2단계: 보호되지 않은 항목을 하나씩 뺀다. 우선순위가 낮은 것부터, 같으면 선택된 항목이 더 많은 체계에서, 그다음 연결이 적은 것, kid 순이다(체계 간 편향 방지).
  while (cost() > estimatedTokenBudget) {
    const next = items.filter((i) => !protectedKids.has(i.kid)).sort((a, b) => tier(a) - tier(b) || count(items, b.system) - count(items, a.system) || a.links.length - b.links.length || cmp(a.kid, b.kid))[0];
    if (!next) break;
    items = items.filter((x) => x.kid !== next.kid);
    omitted.push({ kid: next.kid, system: next.system, what: "item", reason: "estimated_budget" });
  }
  const after = cost();
  const systems = Object.fromEntries(SYSTEMS.map((s) => [s, { candidates: count(found.items, s), selected: count(items, s) }])) as Selection["systems"];
  const within = after <= estimatedTokenBudget;
  return {
    ...found,
    items, // kid 순
    relations: neededRelations(items, found.relations),
    omitted,
    systems,
    budget: { estimatedTokenBudget, estimatedTokensBefore: before, estimatedTokensAfter: after, status: within ? "within" : "exceeded", ...(within ? {} : { reason: "required_items_exceed_budget" as const }) },
  };
}
