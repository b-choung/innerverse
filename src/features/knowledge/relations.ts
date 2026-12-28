// L3 관계 탐지(코드 규칙): 천간 십성과 천간합의 존재. 의미 해석은 하지 않는다. 기준: docs/KNOWLEDGE_BASE.md 7절.
// 규칙 표의 출처와 확인 상태는 RELATION_SOURCES와 5절을 따른다. 탐지는 과학적으로 검증된 성격 특성을 뜻하지 않는다.
import type { Payload, PayloadEvidence } from "../interpretation/payload.ts";
import { attributeOf } from "./attributes.ts";
import { propagate } from "./rules.ts";
import type { Relation, RelationSource, SourceRef } from "./types.ts";

export const RELATION_SOURCES: SourceRef[] = [{ sourceId: "S-SJ-1", support: "supports" }]; // 십성 분류 규칙, 천간합 5쌍

const POSITIONS = ["year", "month", "day", "hour"] as const;
// 오행 상생(왼쪽이 오른쪽을 생함)과 상극(왼쪽이 오른쪽을 극함)
const GENERATES: Record<string, string> = { 목: "화", 화: "토", 토: "금", 금: "수", 수: "목" };
const CONTROLS: Record<string, string> = { 목: "토", 토: "수", 수: "화", 화: "금", 금: "목" };
// 일간 기준 오행 관계 → [음양 일치, 음양 불일치]
const NAMES = { same: ["비견", "겁재"], produces: ["식신", "상관"], controls: ["편재", "정재"], controlledBy: ["편관", "정관"], producedBy: ["편인", "정인"] } as const;
export const COMBINATIONS = ["갑기", "을경", "병신", "정임", "무계"]; // 천간합 5쌍. 합의 존재만 기록하고 합화는 다루지 않는다

// 십성은 방향이 있다: 대상 천간이 일간에 대해 갖는 관계다(대상 → 일간 방향의 십성은 만들지 않는다).
export function tenGod(dayMaster: string, target: string): string {
  const d = attributeOf("stem", dayMaster);
  const t = attributeOf("stem", target);
  if (!d || !t) throw new Error(`천간이 아니다: ${dayMaster}, ${target}`);
  const [de, te] = [d.props.element, t.props.element];
  const kind = de === te ? "same" : GENERATES[de] === te ? "produces" : CONTROLS[de] === te ? "controls" : CONTROLS[te] === de ? "controlledBy" : "producedBy";
  return NAMES[kind][d.props.yinYang === t.props.yinYang ? 0 : 1];
}

export type Skipped = { reason: "day_master_missing" | "day_master_mismatch" };
export type Detected = { relations: Relation[]; skipped: Skipped[] };

export type Position = (typeof POSITIONS)[number];
export type Slot = { evidence: PayloadEvidence[]; stem: string }; // 위치의 천간을 정하는 데 쓴 모든 근거
const stemOf = (value: string): string => {
  const s = [...value][0];
  if (!attributeOf("stem", s)) throw new Error(`천간을 읽을 수 없다: ${value}`);
  return s;
};

// 입력은 검증된 payload의 사주 evidence뿐이다. 보류된 evidence는 payload에 값이 없어 그 위치는 만들어지지 않는다.
// 일간은 saju:day-master를 기준으로 하고 saju:day의 천간과 대조한다. 어긋나면 일간 위치를 만들지 않고 skipped에 남긴다.
export function readStems(payload: Pick<Payload, "evidence">): { slots: Map<Position, Slot>; skipped: Skipped[] } {
  const byId = new Map(payload.evidence.map((e) => [e.id, e]));
  const skipped: Skipped[] = [];
  const slots = new Map<Position, Slot>();
  for (const pos of ["year", "month", "hour"] as const) {
    const evidence = byId.get(`saju:${pos}`);
    if (evidence) slots.set(pos, { evidence: [evidence], stem: stemOf(evidence.value) });
  }
  const master = byId.get("saju:day-master");
  const day = byId.get("saju:day");
  if (!master) skipped.push({ reason: "day_master_missing" });
  else {
    const stem = stemOf(master.value);
    const consistent = master.value === stem + attributeOf("stem", stem)?.props.element && (!day || stemOf(day.value) === stem);
    if (consistent) slots.set("day", { evidence: day ? [master, day] : [master], stem }); // 대조에 쓴 일주의 basis도 제한에 반영한다
    else skipped.push({ reason: "day_master_mismatch" });
  }
  return { slots, skipped };
}

export function detectRelations(payload: Pick<Payload, "evidence">): Detected {
  const { slots, skipped } = readStems(payload);
  const make = (rid: string, kind: string, result: string, from: Slot[]): Relation => {
    const sources: RelationSource[] = from.flatMap((s) => s.evidence.map((e) => ({ evidenceId: e.id, basis: e.basis })));
    return { rid, kind, result, sources, ...propagate(sources) };
  };
  const relations: Relation[] = [];
  const dm = slots.get("day");
  if (dm) for (const pos of ["year", "month", "hour"] as const) {
    const t = slots.get(pos);
    if (t) relations.push(make(`r:saju:ten-god:${pos}-stem`, "ten-god", tenGod(dm.stem, t.stem), [dm, t]));
  }
  POSITIONS.forEach((a, i) => POSITIONS.slice(i + 1).forEach((b) => {
    const [x, y] = [slots.get(a), slots.get(b)];
    const pair = x && y && COMBINATIONS.find((c) => c.includes(x.stem) && c.includes(y.stem) && x.stem !== y.stem);
    if (pair && x && y) relations.push(make(`r:saju:stem-combination:${a}-${b}`, "stem-combination", `${pair}합`, [x, y]));
  }));
  return { relations, skipped };
}
