import type { EngineResult, Perspective } from "@/lib/domain/types";
import { EvidenceList } from "./evidence-list";
import { SYSTEM_LABELS, type EvidenceMap } from "./labels";

type Props = { perspective: Perspective; engine: EngineResult<null>; evidence: EvidenceMap };

// 순서는 docs/CONTENT_GUIDE.md: 관점 → 근거 → 해석 → 제한 → 성찰 질문.
export function PerspectivePanel({ perspective, engine, evidence }: Props) {
  return (
    <article className="border-t border-foreground pt-4">
      <h3 className="text-section">{SYSTEM_LABELS[perspective.system]}</h3>
      {engine.evidence.some((item) => item.assumed) && <p className="text-caption font-semibold">일부 기본 시간 가정</p>}
      <ul className="mt-4 space-y-5">
        {perspective.claims.map((claim) => (
          <li key={claim.text}>
            <p>{claim.text}</p>
            <EvidenceList ids={claim.evidenceIds} evidence={evidence} />
          </li>
        ))}
      </ul>
      <h4 className="mt-6 text-caption font-semibold">제한 사항</h4>
      <ul className="text-caption text-muted-foreground">
        {[...engine.warnings, ...perspective.limitations].map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
      <p className="mt-6 border-l-2 border-gold pl-4 font-semibold">{perspective.reflectionQuestion}</p>
    </article>
  );
}
