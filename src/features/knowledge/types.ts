// 지식 베이스 타입. 기준: docs/KNOWLEDGE_BASE.md 6~7절. Basis와 System은 기존 정의를 그대로 쓴다.
import type { System } from "../../lib/domain/types.ts";
export type { Basis } from "../interpretation/payload.ts";
import type { Basis } from "../interpretation/payload.ts";

// 출처 검증은 세 가지를 따로 기록한다: ① 존재(Source.existence) ② 내용 근거(SourceRef.support) ③ 이용 조건(Source.rights).
export type Source = {
  id: string; // 'S-SJ-1'
  kind: "classic" | "reference" | "official" | "author-draft";
  title: string;
  locator?: string;
  edition?: string; // 직접 확인한 서지 정보만. 확인하지 못하면 비운다
  existence: "confirmed" | "unconfirmed";
  rights: { status: "public-domain" | "licensed" | "copyrighted-no-copy" | "unknown"; note: string };
  via?: string; // 2차 자료를 거쳤다면 그 출처 id
  checkedAt: string;
};
export type SourceRef = { sourceId: string; support: "supports" | "partial" | "unchecked"; locator?: string };

// Knowledge의 공개 승인 상태. 출처 검증 상태와 별개이며 approved는 전문가 인증이나 과학적 검증이 아니다.
export type ReviewStatus = "draft" | "source_checked" | "reviewed" | "approved";
export type Channel = "fixture" | "content"; // 개발용 가짜 자료 / 실제 해석 자료

export type Knowledge = {
  kid: string; // 'k:astro:planet:moon'
  system: System;
  layer: "symbol" | "relation";
  subject: { type: string; key: string };
  school: string;
  tradition: "traditional" | "modern-psychological" | "classical";
  text: { core: string; extended?: string }; // LLM에 보낼 문장. 출처 정보 없음
  scope: { applies: string; excludes: string[] };
  sources: SourceRef[]; // 사용자용. LLM에 보내지 않는다
  channel: Channel;
  review: { status: ReviewStatus; date: string; by?: string };
  version: string;
  license: "own-work" | "quoted";
  changes: { version: string; date: string; note: string }[];
};

// 해석 제한과 사용 범위. 어떤 basis가 어떤 값을 갖는지는 rules.ts의 한 표에서만 정한다.
export type Restriction = "state_uncertainty" | "supporting_only" | "no_confirmed_conclusion" | "self_report_framing";
export type Use = "standard" | "conditional" | "reference_only";

export type RelationSource = { evidenceId: string; basis: Basis }; // 보류(withheld)는 basis가 아니므로 들어올 수 없다
export type Relation = {
  rid: string;
  kind: string;
  result: string;
  sources: RelationSource[]; // 원본 Evidence와 basis. 줄이지 않는다
  causes: Basis[]; // computed가 아닌 basis의 중복 없는 집합
  restrictions: Restriction[]; // 각 근거 제한의 합집합
  use: Use; // 가장 제한적인 사용 범위
};

// L1 규칙 속성: 해석 체계가 정한 분류이며 과학적으로 검증된 성격 특성이 아니다. 값은 코드 표(attributes.ts)가 단일 기준이다.
export type Attribute = {
  aid: string; // 'a:saju:stem:갑'
  system: System;
  subject: { type: string; key: string };
  props: Record<string, string>;
  sources: SourceRef[];
};
