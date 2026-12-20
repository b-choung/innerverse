import type { BirthInput, Calendar } from "@/lib/domain/types";
import { CityField, type PlaceDraft } from "./city-field";
import { RadioGroup, SelectField, TextField } from "./fields";
import type { BirthErrors } from "./resolve-birth";

export type Draft = {
  calendar: Calendar;
  year: string;
  month: string;
  day: string;
  leapMonth: boolean;
  timePrecision: BirthInput["timePrecision"];
  time: string;
  place: PlaceDraft;
  mbti: string;
};

type Props = { draft: Draft; errors: BirthErrors; update: (patch: Partial<Draft>) => void };

const MBTI = ["ISTJ", "ISFJ", "INFJ", "INTJ", "ISTP", "ISFP", "INFP", "INTP", "ESTP", "ESFP", "ENFP", "ENTP", "ESTJ", "ESFJ", "ENFJ", "ENTJ"];

export function DateStep({ draft, errors, update }: Props) {
  const numeric = (key: "year" | "month" | "day", label: string, maxLength: number) => (
    <TextField
      label={label}
      inputMode="numeric"
      maxLength={maxLength}
      value={draft[key]}
      onChange={(event) => update({ [key]: event.target.value.replace(/\D/g, "") })}
      aria-invalid={errors.date ? true : undefined}
      aria-describedby={errors.date ? "date-error" : undefined}
    />
  );

  return (
    <>
      <RadioGroup
        legend="달력"
        value={draft.calendar}
        onChange={(calendar) => update({ calendar })}
        options={[{ value: "solar", label: "양력" }, { value: "lunar", label: "음력" }]}
      />
      <fieldset>
        <legend className="sr-only">생년월일</legend>
        <div className="grid grid-cols-[2fr_1fr_1fr] gap-3">
          {numeric("year", "년", 4)}
          {numeric("month", "월", 2)}
          {numeric("day", "일", 2)}
        </div>
        {errors.date && (
          <p id="date-error" role="alert" className="mt-1 text-caption text-error">
            {errors.date}
          </p>
        )}
      </fieldset>
      {draft.calendar === "lunar" && (
        <RadioGroup
          legend="윤달 여부"
          value={draft.leapMonth ? "leap" : "plain"}
          onChange={(value) => update({ leapMonth: value === "leap" })}
          options={[{ value: "plain", label: "평달" }, { value: "leap", label: "윤달" }]}
        />
      )}
    </>
  );
}

export function TimePlaceStep({ draft, errors, update }: Props) {
  return (
    <>
      <RadioGroup
        legend="출생 시간"
        value={draft.timePrecision}
        onChange={(timePrecision) => update({ timePrecision })}
        options={[{ value: "exact", label: "정확히 알아요" }, { value: "approximate", label: "대략 알아요" }, { value: "unknown", label: "몰라요" }]}
      />
      {draft.timePrecision === "unknown" ? (
        <p className="text-caption text-muted-foreground">낮 12시를 가정해 계산합니다. 시주와 상승궁 등은 실제와 다를 수 있습니다.</p>
      ) : (
        <TextField label="시각" type="time" value={draft.time} onChange={(event) => update({ time: event.target.value })} error={errors.time} />
      )}
      <CityField draft={draft.place} onChange={(place) => update({ place })} error={errors.place} />
    </>
  );
}

export function MbtiStep({ draft, errors, update }: Props) {
  return (
    <SelectField label="MBTI 유형" value={draft.mbti} onChange={(event) => update({ mbti: event.target.value })} error={errors.mbti}>
      <option value="">선택해 주세요</option>
      {MBTI.map((type) => (
        <option key={type}>{type}</option>
      ))}
    </SelectField>
  );
}
