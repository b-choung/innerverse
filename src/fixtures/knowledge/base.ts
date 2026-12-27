// 가상 fixture. 개발·테스트 전용이며 실제 해석 자료가 아니다. 문장은 의미 없는 표시용이고 출처도 실제 문헌이 아니다.
import type { KnowledgeBase } from "../../features/knowledge/load.ts";
import type { Knowledge, ReviewStatus, Source } from "../../features/knowledge/types.ts";

const src = (id: string, over: Partial<Source> = {}): Source => ({
  id,
  kind: "reference",
  title: `[가상 출처] ${id}`,
  existence: "confirmed",
  rights: { status: "licensed", note: "가상 fixture" },
  checkedAt: "2026-01-01",
  ...over,
});

export const FIXTURE_SOURCES: Source[] = [
  src("S-FX-OK"), // 존재 확인, 이용 조건 확인
  src("S-FX-UNCONFIRMED", { existence: "unconfirmed" }),
  src("S-FX-NORIGHTS", { rights: { status: "unknown", note: "가상: 미확인" } }),
  src("S-FX-DRAFT", { kind: "author-draft" }),
];

export const knowledge = (
  kid: string,
  channel: Knowledge["channel"],
  status: ReviewStatus,
  over: Partial<Knowledge> = {},
): Knowledge => ({
  kid,
  system: "mbti",
  layer: "symbol",
  subject: { type: "type", key: "INTJ" },
  school: "가상",
  tradition: "modern-psychological",
  text: { core: `[가상 fixture] ${kid}` },
  scope: { applies: "가상 범위", excludes: [] },
  sources: [{ sourceId: "S-FX-OK", support: "supports" }],
  channel,
  review: { status, date: "2026-01-01", ...(status === "reviewed" || status === "approved" ? { by: "가상 검토자" } : {}) },
  version: "fx-1",
  license: "own-work",
  changes: [],
  ...over,
});

// 상태별 content와 fixture. draft는 근거 확인 없이도 유효하다.
export const FIXTURE_BASE: KnowledgeBase = {
  sources: FIXTURE_SOURCES,
  knowledge: [
    knowledge("k:mbti:fx:content-draft", "content", "draft", { sources: [] }),
    knowledge("k:mbti:fx:content-source-checked", "content", "source_checked"),
    knowledge("k:mbti:fx:content-reviewed", "content", "reviewed"),
    knowledge("k:mbti:fx:content-approved", "content", "approved"),
    knowledge("k:mbti:fx:fixture-draft", "fixture", "draft", { sources: [] }),
    knowledge("k:mbti:fx:fixture-approved", "fixture", "approved"),
  ],
};
