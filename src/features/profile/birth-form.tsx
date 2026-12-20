"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ProfileSummary } from "@/features/report/profile-summary";
import type { BirthInput } from "@/lib/domain/types";
import { toPlace } from "./city-field";
import { resolveBirth, type BirthErrors, type ResolvedBirth } from "./resolve-birth";
import { DateStep, MbtiStep, TimePlaceStep, type Draft } from "./steps";

const STEPS = [
  { title: "언제 태어나셨나요?", fields: ["date"] },
  { title: "태어난 시간과 곳을 알려 주세요", fields: ["time", "place"] },
  { title: "MBTI를 알려 주세요", fields: ["mbti"] },
  { title: "입력한 내용을 확인해 주세요", fields: [] },
] as const;

const EMPTY: Draft = {
  calendar: "solar", year: "", month: "", day: "", leapMonth: false, timePrecision: "exact", time: "",
  place: { manual: false, selected: null, fields: { label: "", latitude: "", longitude: "", timezone: "" } },
  mbti: "",
};

function toInput(draft: Draft): BirthInput {
  const { year, month, day, calendar, timePrecision } = draft;
  return {
    date: `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`,
    calendar,
    leapMonth: calendar === "lunar" ? draft.leapMonth : undefined,
    time: timePrecision === "unknown" ? null : draft.time,
    timePrecision,
    place: toPlace(draft.place),
    mbti: draft.mbti,
  };
}

export function BirthForm() {
  const [draft, setDraft] = useState(EMPTY);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<BirthErrors>({});
  const [resolved, setResolved] = useState<ResolvedBirth | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // 단계를 옮기면 제목으로 focus를 옮긴다. 처음 화면에서는 옮기지 않는다.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);

  const go = (next: number) => {
    moved.current = true;
    setStep(next);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = resolveBirth(toInput(draft));
    const found: BirthErrors = result.ok ? {} : result.errors;
    // 지금까지 지나온 단계의 오류만 본다. 미래 날짜처럼 마지막에 드러나는 오류는 해당 단계로 돌아간다.
    const bad = STEPS.slice(0, step + 1).findIndex((item) => item.fields.some((field) => field in found));
    if (bad !== -1) {
      setErrors(found);
      go(bad);
      return;
    }
    setErrors({});
    setResolved(result.ok ? result.value : null);
    go(step + 1);
  };

  const props = { draft, errors, update: (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch })) };

  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-6">
      <p className="text-caption text-muted-foreground">
        {step + 1} / {STEPS.length}
      </p>
      <h2 ref={heading} tabIndex={-1} className="text-section">
        {STEPS[step].title}
      </h2>
      {step === 0 && <DateStep {...props} />}
      {step === 1 && <TimePlaceStep {...props} />}
      {step === 2 && <MbtiStep {...props} />}
      {step === 3 && resolved && (
        <>
          <ProfileSummary input={toInput(draft)} />
          <ul className="text-caption text-muted-foreground">
            {draft.calendar === "lunar" && <li>양력으로는 {resolved.solarDate}입니다.</li>}
            {resolved.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
          <p>입력한 정보는 이 화면에서만 쓰며, 저장하거나 외부로 보내지 않습니다. 새로고침하면 사라집니다.</p>
          <p className="font-semibold">세 가지를 조합한 답은 아직 준비 중입니다.</p>
        </>
      )}
      <div className="flex flex-wrap gap-3">
        {step > 0 && (
          <Button type="button" variant="outline" onClick={() => go(step - 1)}>
            이전
          </Button>
        )}
        {step < 3 ? (
          <Button type="submit">다음</Button>
        ) : (
          <Button asChild variant="link">
            <Link href="/about">해석 체계와 한계 보기</Link>
          </Button>
        )}
      </div>
    </form>
  );
}
