import type { Metadata } from "next";
import Link from "next/link";
import { DemoBanner } from "@/components/layout/demo-banner";
import { SectionHeading } from "@/components/editorial/section-heading";
import { EvidenceList } from "@/features/report/evidence-list";
import { IntersectionPanel } from "@/features/report/intersection-panel";
import { PerspectivePanel } from "@/features/report/perspective-panel";
import { ProfileSummary } from "@/features/report/profile-summary";
import { fullProfile, partialProfile } from "@/fixtures/demo/profiles";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "예시 리포트 — Innerverse" };

const EXAMPLES = [
  { key: "a", href: "/report", label: "모든 정보가 있는 예시", profile: fullProfile },
  { key: "b", href: "/report?example=b", label: "출생 시간을 모르는 예시", profile: partialProfile },
];

export default async function ReportPage({ searchParams }: PageProps<"/report">) {
  const { example } = await searchParams;
  const current = EXAMPLES.find((item) => item.key === example) ?? EXAMPLES[0];
  const { name, input, engines, report } = current.profile;
  const evidence = new Map(Object.values(engines).flatMap((engine) => engine.evidence).map((item) => [item.id, item]));

  return (
    <>
      <DemoBanner />
      <main id="main" className="mx-auto w-full max-w-page space-y-16 px-5 py-12 md:space-y-24 md:px-12">
        <header>
          <nav aria-label="예시 선택">
            <ul className="flex flex-wrap gap-x-6">
              {EXAMPLES.map((item) => (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    aria-current={item === current ? "page" : undefined}
                    className={cn("inline-flex min-h-11 items-center text-caption underline-offset-8 hover:underline", item === current && "font-semibold underline")}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <p className="mt-8 text-caption text-muted-foreground">{name}의 리포트</p>
          <h1 className="mt-2 text-display">{report.archetype.title}</h1>
          <p className="mt-4 max-w-reading whitespace-pre-line">{report.archetype.description}</p>
          <EvidenceList ids={report.archetype.evidenceIds} evidence={evidence} />
          <div className="mt-8">
            <ProfileSummary input={input} />
          </div>
        </header>

        <section>
          <SectionHeading eyebrow="Three perspectives" title="세 가지 관점" />
          <div className="mt-8 grid gap-12 lg:grid-cols-3 lg:gap-8">
            {report.perspectives.map((perspective) => (
              <PerspectivePanel key={perspective.system} perspective={perspective} engine={engines[perspective.system]} evidence={evidence} />
            ))}
          </div>
        </section>

        <section>
          <SectionHeading eyebrow="The Intersection" title="겹치는 곳과 엇갈리는 곳" />
          <IntersectionPanel items={report.intersections} evidence={evidence} />
        </section>

        <section>
          <SectionHeading eyebrow="Reflection" title="주제별 성찰" />
          {report.topics.length === 0 && <p className="mt-4">이 예시에는 주제별 성찰이 없습니다.</p>}
          <div className="mt-8 grid gap-8 md:grid-cols-2">
            {report.topics.map((topic) => (
              <article key={topic.section} className="border-t border-border pt-4">
                <h3 className="text-section">{topic.section}</h3>
                <p className="mt-2">{topic.text}</p>
                <EvidenceList ids={topic.evidenceIds} evidence={evidence} />
                <p className="mt-4 font-semibold">{topic.reflectionQuestion}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="bg-surface px-5 py-12 md:p-16">
          <SectionHeading eyebrow="Year ahead" title="The Year Ahead — 2027" />
          {!report.yearAhead && <p className="mt-4">이 예시에는 2027년 테마가 없습니다.</p>}
          <ul className="mt-6 max-w-reading space-y-6">
            {report.yearAhead?.themes.map((theme) => (
              <li key={theme.text}>
                <p>{theme.text}</p>
                <EvidenceList ids={theme.evidenceIds} evidence={evidence} />
              </li>
            ))}
          </ul>
        </section>

        <ul className="text-caption text-muted-foreground">
          {report.limitations.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </main>
    </>
  );
}
