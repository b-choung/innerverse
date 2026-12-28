// LLM 전송 입력(P2). 내부 계산 결과·입력·Knowledge 관리 필드는 여기서 허용 필드만 복사한다.
// 원본 Evidence(payload)와 결정론적 규칙 속성, 파생 관계는 모든 비교 조건(A/B/C)에서 같고, 상징적 Knowledge만 조건에 따라 다르다.
// 보내지 않는 것: 출생일·시각·도시·좌표·시간대, 출처·검토 상태·채널·버전·라이선스, 조회 진단. 파생 데이터도 익명이 아니다(INTERPRETATION.md '준식별 위험').
import { attributeOf, splitGanji } from "../knowledge/attributes.ts";
import type { LoadResult } from "../knowledge/load.ts";
import { lookup, type Item } from "../knowledge/lookup.ts";
import { detectRelations, readStems } from "../knowledge/relations.ts";
import { DEFAULT_ESTIMATED_TOKEN_BUDGET, selectWithinBudget, type Selection } from "../knowledge/select.ts";
import { transferKnowledge, transferRelations, type RelationOut, type TransferKnowledge } from "../knowledge/transfer.ts";
import type { Payload, PayloadEvidence, Withheld } from "./payload.ts";

export const INPUT_VERSION = "llm-input-1";
// 결정론적 규칙 속성(천간·지지의 오행·음양, 별자리의 원소·양식). 해석 체계가 정한 분류이며 검증된 성격 특성이 아니다. role은 Knowledge 연결의 role과 같다.
export type AttributeOut = { evidence: string; role: string; key: string; props: Record<string, string> };
export type LlmInput = {
  schemaVersion: typeof INPUT_VERSION;
  evidence: PayloadEvidence[];
  withheld: Withheld[];
  attributes: AttributeOut[];
  relations: RelationOut[];
  knowledge?: TransferKnowledge; // 조건 A에는 없다
};

function attributesOf(payload: Payload): AttributeOut[] {
  const byId = new Map(payload.evidence.map((e) => [e.id, e]));
  const { slots, skipped } = readStems(payload);
  const dayInconsistent = skipped.some((s) => s.reason === "day_master_mismatch"); // 일간·일주가 어긋나면 일주를 쓰지 않는다
  const out: AttributeOut[] = [];
  const push = (evidence: string, role: string, key: string, props: Record<string, string> | undefined) => props && out.push({ evidence, role, key, props });
  for (const pos of ["year", "month", "day", "hour"] as const) {
    const pillar = byId.get(`saju:${pos}`);
    if (pos === "day" && dayInconsistent) continue;
    const parts = pillar && splitGanji(pillar.value);
    if (pillar && !parts) throw new Error(`유효한 간지가 아니다: ${pillar.value}`);
    const slot = slots.get(pos);
    if (slot) push(slot.evidence[0].id, pos === "day" ? "day-master" : `${pos}-stem`, slot.stem, attributeOf("stem", slot.stem)?.props);
    if (pillar && parts) push(pillar.id, `${pos}-branch`, parts.branch.subject.key, parts.branch.props);
  }
  for (const e of payload.evidence.filter((e) => e.system === "astrology")) push(e.id, `${e.id.slice("astro:".length)}-sign`, e.value, attributeOf("sign", e.value)?.props);
  return out;
}

// 상징적 Knowledge 없이 입력을 만든다(items 없음 = 조건 A).
export function buildInput(payload: Payload, items?: Item[]): LlmInput {
  return {
    schemaVersion: INPUT_VERSION,
    evidence: payload.evidence,
    withheld: payload.withheld,
    attributes: attributesOf(payload),
    relations: transferRelations(detectRelations(payload).relations), // 선택된 관계 지식과 별개로 모든 조건에 같은 관계를 준다
    ...(items ? { knowledge: transferKnowledge(items) } : {}),
  };
}

// 비교 실험 입력(docs/KNOWLEDGE_BASE.md 9절). A: Knowledge 없음, B: 전체 조회 Knowledge, C: 추정 토큰 예산을 적용한 Knowledge.
export function buildConditions(payload: Payload, loaded: LoadResult, estimatedTokenBudget = DEFAULT_ESTIMATED_TOKEN_BUDGET): { A: LlmInput; B: LlmInput; C: LlmInput; selection: Selection } {
  const found = lookup(payload, loaded);
  const selection = selectWithinBudget(found, estimatedTokenBudget);
  return { A: buildInput(payload), B: buildInput(payload, found.items), C: buildInput(payload, selection.items), selection };
}
