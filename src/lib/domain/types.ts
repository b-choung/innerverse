// docs/DOMAIN_MODEL.md, docs/INTERPRETATION.md의 타입.
// "proposed" 표시는 문서에 아직 없는 항목이다.

export type System = "saju" | "astrology" | "mbti";
export type Calendar = "solar" | "lunar";

export const MBTI_TYPES = ["ISTJ", "ISFJ", "INFJ", "INTJ", "ISTP", "ISFP", "INFP", "INTP", "ESTP", "ESFP", "ENFP", "ENTP", "ESTJ", "ESFJ", "ENFJ", "ENTJ"];

export type BirthInput = {
  date: string; // YYYY-MM-DD in selected calendar
  calendar: Calendar;
  leapMonth?: boolean;
  time: string | null; // HH:mm local civil time
  timePrecision: "exact" | "approximate" | "unknown";
  place: { label: string; latitude: number; longitude: number; timezone: string };
  mbti: string;
};

// 출생 시간을 모를 때 계산에 쓰는 시간.
export const DEFAULT_BIRTH_TIME = "12:00";

// assumed: 기본 시간을 가정해 나온 값.
export type Evidence = { id: string; system: System; label: string; value: string; assumed?: boolean };

export type EngineResult<T> = {
  status: "complete" | "partial" | "unavailable";
  data: T | null;
  evidence: Evidence[];
  warnings: string[];
  engineVersion: string;
  methodVersion: string;
};

export type Claim = { text: string; evidenceIds: string[] };

export type Intersection = {
  kind: "shared" | "tension" | "insufficient";
  theme: string;
  explanation: string;
  evidenceIds: string[];
  reflectionQuestion: string;
};

export type Perspective = {
  system: System; // 문서는 string
  claims: Claim[];
  limitations: string[]; // proposed
  reflectionQuestion: string; // proposed
};

// proposed: docs/UX_FLOW.md의 "주제별 성찰"
export type Topic = {
  section: "The Self" | "The Shadow" | "The Heart" | "The Path" | "The Fortune";
  text: string;
  evidenceIds: string[];
  reflectionQuestion: string;
};

export type Report = {
  schemaVersion: string;
  archetype: { title: string; description: string; evidenceIds: string[] };
  perspectives: Perspective[];
  intersections: Intersection[];
  topics: Topic[]; // proposed
  limitations: string[];
  yearAhead?: { year: number; themes: Claim[] };
};
