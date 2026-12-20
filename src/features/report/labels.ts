import type { Evidence, System } from "@/lib/domain/types";

export const SYSTEM_LABELS: Record<System, string> = { saju: "사주", astrology: "서양 점성술", mbti: "MBTI" };

export type EvidenceMap = Map<string, Evidence>;
