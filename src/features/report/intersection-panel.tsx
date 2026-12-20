import type { Intersection } from "@/lib/domain/types";
import { EvidenceList } from "./evidence-list";
import type { EvidenceMap } from "./labels";

const KINDS: Record<Intersection["kind"], string> = {
  shared: "공통점",
  tension: "차이점",
  insufficient: "해석 보류",
};

export function IntersectionPanel({ items, evidence }: { items: Intersection[]; evidence: EvidenceMap }) {
  return (
    <ul className="mt-8 border-b border-border">
      {items.map((item) => (
        <li key={item.theme} className="grid gap-3 border-t border-border py-6 md:grid-cols-[1fr_2fr] md:gap-8">
          <div>
            <p className="text-caption text-muted-foreground">{KINDS[item.kind]}</p>
            <h3 className="text-section">{item.theme}</h3>
          </div>
          <div className="max-w-reading">
            <p>{item.explanation}</p>
            <EvidenceList ids={item.evidenceIds} evidence={evidence} />
            <p className="mt-4 font-semibold">{item.reflectionQuestion}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
