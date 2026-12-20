import { SYSTEM_LABELS, type EvidenceMap } from "./labels";

export function EvidenceList({ ids, evidence }: { ids: string[]; evidence: EvidenceMap }) {
  if (ids.length === 0) return null;

  return (
    <ul aria-label="근거" className="mt-2 text-caption text-muted-foreground">
      {ids.map((id) => {
        const item = evidence.get(id);
        return (
          item && (
            <li key={id}>
              근거: {SYSTEM_LABELS[item.system]} · {item.label} {item.value}
              {item.assumed && " (기본 시간 가정)"}
            </li>
          )
        );
      })}
    </ul>
  );
}
