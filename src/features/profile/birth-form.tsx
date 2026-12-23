"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ResultView } from "@/features/result/result-view";
import { ProfileSummary } from "@/features/report/profile-summary";
import type { BirthInput } from "@/lib/domain/types";
import { toPlace } from "./city-field";
import { resolveBirth, type BirthErrors, type ResolvedBirth } from "./resolve-birth";
import { DateStep, MbtiStep, TimePlaceStep, type Draft } from "./steps";
import { clearBirth, loadBirth, saveBirth } from "./storage";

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

function fromInput({ date, calendar, leapMonth, time, timePrecision, place, mbti }: BirthInput): Draft {
  const [year, month, day] = date.split("-");
  return {
    calendar, year, month, day, leapMonth: leapMonth ?? false, timePrecision, time: time ?? "", mbti,
    place: { manual: false, selected: place, fields: EMPTY.place.fields },
  };
}

export function BirthForm() {
  const [draft, setDraft] = useState(EMPTY);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<BirthErrors>({});
  const [resolved, setResolved] = useState<ResolvedBirth | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  // 이 브라우저에 저장된 입력. 저장은 사용자가 켰을 때만 한다.
  const [saved, setSaved] = useState<BirthInput | null>(null);
  const [notice, setNotice] = useState("");
  const [showResult, setShowResult] = useState(false);

  // 서버 렌더와 맞추려고 마운트 뒤에 브라우저 저장소를 읽는다.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setSaved(loadBirth()), []);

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
    // 저장을 켜 둔 채 입력을 고쳤다면 저장된 값도 맞춘다.
    if (saved && step === 2) setSaved(saveBirth(toInput(draft)) ? toInput(draft) : null);
    go(step + 1);
  };

  const restore = () => {
    if (!saved) return;
    const result = resolveBirth(saved);
    if (!result.ok) return;
    setDraft(fromInput(saved));
    setResolved(result.value);
    setNotice("");
    setShowResult(true);
    go(3);
  };

  const remove = () => {
    setNotice(clearBirth() ? "저장된 정보를 삭제했습니다." : "저장된 정보를 삭제하지 못했습니다. 브라우저 설정에서 사이트 데이터를 지워 주세요.");
    setSaved(null);
  };

  const toggleSave = (on: boolean) => {
    if (!on) return remove();
    const input = toInput(draft);
    const ok = saveBirth(input);
    setSaved(ok ? input : null);
    setNotice(ok ? "" : "이 브라우저에서는 저장할 수 없습니다.");
  };

  const props = { draft, errors, update: (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch })) };

  if (showResult && resolved) {
    return <ResultView birth={resolved} input={toInput(draft)} onEdit={() => setShowResult(false)} />;
  }

  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-6">
      <p className="text-caption text-muted-foreground">
        {step + 1} / {STEPS.length}
      </p>
      <h2 ref={heading} tabIndex={-1} className="text-section">
        {STEPS[step].title}
      </h2>
      {step === 0 && saved && (
        <div className="space-y-3 border-y border-border py-4">
          <p>이 브라우저에 저장된 정보가 있습니다.</p>
          <div className="flex flex-wrap gap-3">
            <Button type="button" onClick={restore}>
              불러오기
            </Button>
            <Button type="button" variant="outline" onClick={remove}>
              삭제
            </Button>
          </div>
        </div>
      )}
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
          <p>입력한 정보는 외부로 보내지 않습니다. 저장하지 않으면 새로고침할 때 사라집니다.</p>
          <label className="flex min-h-11 cursor-pointer items-start gap-2">
            <input type="checkbox" className="mt-1 size-4 accent-foreground" checked={saved !== null} onChange={(event) => toggleSave(event.target.checked)} />
            <span>
              이 브라우저에 저장하기
              <span className="block text-caption text-muted-foreground">
                다음에 다시 입력하지 않아도 됩니다. 암호화되지 않아 이 기기를 쓰는 다른 사람이 볼 수 있습니다. 체크를 풀면 바로 삭제됩니다.
              </span>
            </span>
          </label>
        </>
      )}
      <p role="status" className="text-caption">
        {notice}
      </p>
      <div className="flex flex-wrap gap-3">
        {step > 0 && (
          <Button type="button" variant="outline" onClick={() => go(step - 1)}>
            이전
          </Button>
        )}
        {step < 3 ? (
          <Button type="submit">다음</Button>
        ) : (
          <Button type="button" onClick={() => setShowResult(true)}>
            결과 보기
          </Button>
        )}
      </div>
    </form>
  );
}
