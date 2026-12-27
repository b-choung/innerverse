// basis → 해석 제한·사용 범위의 단일 규칙표. 항목별로 따로 두지 않는다. 기준: docs/KNOWLEDGE_BASE.md 7절.
// basis는 신뢰도 순위가 아니라 정보의 성격과 불확실성의 원인이다.
import type { Basis, Relation, RelationSource, Restriction, Use } from "./types.ts";

type Rule = { restrictions: readonly Restriction[]; use: Use };
export const BASIS_RULES: Record<Basis, Rule> = {
  computed: { restrictions: [], use: "standard" },
  self_reported: { restrictions: ["self_report_framing"], use: "standard" },
  near_boundary: { restrictions: ["state_uncertainty"], use: "conditional" },
  approximate_time: { restrictions: ["state_uncertainty", "supporting_only"], use: "conditional" },
  default_time: { restrictions: ["state_uncertainty", "no_confirmed_conclusion"], use: "reference_only" },
};

// 고정 순서(결과를 입력 순서와 무관하게 만든다). USE_ORDER는 사용 범위의 제한 정도일 뿐 신뢰도가 아니다.
const USE_ORDER: readonly Use[] = ["standard", "conditional", "reference_only"];
const RESTRICTION_ORDER: readonly Restriction[] = ["state_uncertainty", "supporting_only", "no_confirmed_conclusion", "self_report_framing"];
const BASIS_ORDER = Object.keys(BASIS_RULES) as Basis[];

const ruleOf = (basis: Basis): Rule => {
  const rule = Object.hasOwn(BASIS_RULES, basis) ? BASIS_RULES[basis] : undefined;
  if (!rule) throw new Error(`규칙표에 없는 basis: ${String(basis)}`); // 보류 등 basis가 아닌 값을 막는다
  return rule;
};

// 근거 하나 이상에서 causes, restrictions(합집합), use(가장 제한적인 값)를 낸다.
export function propagate(sources: readonly RelationSource[]): Pick<Relation, "causes" | "restrictions" | "use"> {
  if (sources.length === 0) throw new Error("근거 없는 관계는 만들 수 없다");
  const rules = sources.map((s) => ruleOf(s.basis));
  const restrictions = new Set(rules.flatMap((r) => r.restrictions));
  const causes = new Set<Basis>(sources.map((s) => s.basis).filter((b) => b !== "computed"));
  return {
    causes: BASIS_ORDER.filter((b) => causes.has(b)),
    restrictions: RESTRICTION_ORDER.filter((r) => restrictions.has(r)),
    use: USE_ORDER[Math.max(...rules.map((r) => USE_ORDER.indexOf(r.use)))],
  };
}
