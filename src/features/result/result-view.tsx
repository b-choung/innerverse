"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { ChartData } from "@/features/astrology/calculate-chart";
import type { ResolvedBirth } from "@/features/profile/resolve-birth";
import type { SajuData } from "@/features/saju/calculate-saju";
import { ProfileSummary } from "@/features/report/profile-summary";
import type { BirthInput, EngineResult } from "@/lib/domain/types";

type Row = { label: string; value: string; tag?: string };
type Calc = { birth: ResolvedBirth; saju: EngineResult<SajuData> | null; chart: EngineResult<ChartData> | null };

const TIME_DEPENDENT = new Set(["hour", "ascendant", "midheaven"]);
const MBTI_LETTERS: Record<string, string> = { E: "외향", I: "내향", S: "감각", N: "직관", T: "사고", F: "감정", J: "판단", P: "인식" };

// 어느 계산기 하나가 실패해도 나머지는 보여 준다.
async function attempt<T>(run: () => Promise<EngineResult<T>>): Promise<EngineResult<T> | null> {
  try {
    return await run();
  } catch {
    return null;
  }
}

async function calculate(birth: ResolvedBirth): Promise<Calc> {
  const [saju, chart] = await Promise.all([
    attempt(async () => (await import("@/features/saju/calculate-saju")).calculateSaju(birth)),
    attempt(async () => (await import("@/features/astrology/calculate-chart")).calculateChart(birth)),
  ]);
  return { birth, saju, chart };
}

function Panel({ title, result, rows, birth }: { title: string; result: EngineResult<unknown> | null; rows: Row[]; birth: ResolvedBirth }) {
  const own = result?.warnings.filter((warning) => !birth.warnings.includes(warning)) ?? [];
  return (
    <article className="border-t border-foreground pt-4">
      <h3 className="text-section">{title}</h3>
      {!result && <p role="alert" className="mt-4 text-error">계산하지 못했습니다. 새로고침한 뒤 다시 시도해 주세요.</p>}
      <dl className="mt-4 divide-y divide-border">
        {rows.map(({ label, value, tag }) => (
          <div key={label} className="flex min-h-11 flex-wrap items-baseline justify-between gap-x-4 py-2">
            <dt className="text-caption text-muted-foreground">{label}</dt>
            <dd>
              {value}
              {tag && <span className="ml-2 text-caption font-semibold">({tag})</span>}
            </dd>
          </div>
        ))}
      </dl>
      {own.length > 0 && (
        <ul className="mt-4 text-caption text-muted-foreground">
          {own.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      )}
    </article>
  );
}

function sajuRows({ data }: EngineResult<SajuData>, approximate: boolean): Row[] {
  const tag = (key: string, assumed: boolean) => (assumed ? "기본 시간 가정" : approximate && TIME_DEPENDENT.has(key) ? "대략의 시간 기준" : undefined);
  return [
    ...(["year", "month", "day", "hour"] as const).map((key) => ({
      label: { year: "연주", month: "월주", day: "일주", hour: "시주" }[key],
      value: `${data![key].ganji} · ${data![key].elements.join("/")}`,
      tag: tag(key, data![key].assumed),
    })),
    { label: "일간", value: data!.dayMaster, tag: tag("day", data!.day.assumed) },
  ];
}

const NAMES: Record<string, string> = { sun: "태양", moon: "달", mercury: "수성", venus: "금성", mars: "화성", jupiter: "목성", saturn: "토성", uranus: "천왕성", neptune: "해왕성", pluto: "명왕성" };

function chartRows({ data }: EngineResult<ChartData>, approximate: boolean): Row[] {
  const row = (key: string, label: string, point: ChartData["midheaven"] | null): Row => {
    if (!point) return { label, value: "계산 불가" };
    const tag = point.assumed ? "기본 시간 가정" : approximate && TIME_DEPENDENT.has(key) ? "대략의 시간 기준" : undefined;
    return { label, value: `${point.sign} ${Math.floor(point.longitude % 30)}°`, tag };
  };
  return [
    ...Object.entries(data!.bodies).map(([key, point]) => row(key, NAMES[key], point)),
    row("ascendant", "상승궁", data!.ascendant),
    row("midheaven", "중천", data!.midheaven),
  ];
}

export function ResultView({ birth, input, onEdit }: { birth: ResolvedBirth; input: BirthInput; onEdit: () => void }) {
  const [calc, setCalc] = useState<Calc | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);
  useEffect(() => {
    let live = true;
    void calculate(birth).then((next) => live && setCalc(next));
    return () => {
      live = false;
    };
  }, [birth]);

  const approximate = birth.timePrecision === "approximate";
  const ready = calc?.birth === birth ? calc : null;
  const mbti = input.mbti;

  return (
    <div className="space-y-8">
      <h2 ref={heading} tabIndex={-1} className="text-section">
        계산 결과
      </h2>
      <ProfileSummary input={input} />
      {birth.warnings.length > 0 && (
        <ul className="text-caption text-muted-foreground">
          {birth.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}
      {!ready ? (
        <p role="status">계산하는 중입니다.</p>
      ) : (
        <div className="space-y-10">
          <Panel title="사주" birth={birth} result={ready.saju} rows={ready.saju ? sajuRows(ready.saju, approximate) : []} />
          <Panel title="서양 점성술" birth={birth} result={ready.chart} rows={ready.chart ? chartRows(ready.chart, approximate) : []} />
          <Panel
            title="MBTI"
            birth={birth}
            result={{ status: "complete", data: null, evidence: [], warnings: ["직접 입력한 자기보고 유형이며, 계산한 값이 아닙니다."], engineVersion: "input", methodVersion: "mbti-1" }}
            rows={[{ label: "유형", value: `${mbti} · ${[...mbti].map((letter) => MBTI_LETTERS[letter]).join(" ")}` }]}
          />
        </div>
      )}
      <p className="font-semibold">세 가지를 조합한 답은 아직 준비 중입니다.</p>
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="outline" onClick={onEdit}>
          입력 수정
        </Button>
        <Button asChild variant="link">
          <Link href="/about">해석 체계와 한계 보기</Link>
        </Button>
      </div>
    </div>
  );
}
