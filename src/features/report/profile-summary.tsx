import { DEFAULT_BIRTH_TIME, type BirthInput } from "@/lib/domain/types";

export function ProfileSummary({ input }: { input: BirthInput }) {
  const rows = [
    ["생년월일", `${input.date} (${input.calendar === "solar" ? "양력" : "음력"}${input.leapMonth ? ", 윤달" : ""})`],
    ["출생 시간", input.time ? `${input.time}${input.timePrecision === "approximate" ? " (대략의 시간 기준)" : ""}` : `모름 (${DEFAULT_BIRTH_TIME} 가정)`],
    ["출생 도시", input.place.label],
    ["시간대", input.place.timezone],
    ["MBTI", input.mbti],
  ];

  return (
    <dl className="grid grid-cols-2 gap-x-6 border-y border-border md:grid-cols-5">
      {rows.map(([term, value]) => (
        <div key={term} className="py-4">
          <dt className="text-caption text-muted-foreground">{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
