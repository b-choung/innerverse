import Link from "next/link";
import { OrbitFigure } from "@/components/editorial/orbit-figure";
import { SectionHeading } from "@/components/editorial/section-heading";
import { DISCLAIMER } from "@/components/layout/disclaimer";
import { Button } from "@/components/ui/button";

const PERSPECTIVES = [
  {
    name: "Saju",
    korean: "사주",
    text: "태어난 연·월·일·시의 간지로 읽는 명리학의 관점. 타고난 흐름과 균형이라는 상징을 살펴봅니다.",
  },
  {
    name: "Astrology",
    korean: "서양 점성술",
    text: "태어난 순간의 하늘을 상징의 지도로 읽는 관점. 자기표현과 관계의 테마를 살펴봅니다.",
  },
  {
    name: "Personality",
    korean: "MBTI",
    text: "직접 고른 유형으로 돌아보는 선호의 관점. 에너지를 쓰고 결정하는 방식을 살펴봅니다.",
  },
];

const INTERSECTIONS = [
  {
    label: "공통점",
    english: "Shared",
    text: "두 관점 이상이 ‘꾸준히 쌓아 가는 힘’이라는 테마를 함께 가리키는 경우입니다.",
  },
  {
    label: "차이점",
    english: "Tension",
    text: "한 관점은 신중함을, 다른 관점은 빠른 시도를 강조하는 경우입니다. 억지로 하나로 합치지 않습니다.",
  },
  {
    label: "해석 보류",
    english: "Insufficient",
    text: "출생 시간을 가정해 얻은 값처럼, 비교의 근거로 삼기 어려운 경우입니다.",
  },
];

const YEAR_QUESTIONS = [
  "올해 더 키우고 싶은 것은 무엇인가요?",
  "이제 내려놓아도 괜찮은 것은 무엇인가요?",
  "누구와 어떤 대화를 나누고 싶나요?",
];

const LIMITS = [
  "계산과 해석을 분리하며, 계산하지 않은 값은 만들어 내지 않습니다.",
  "출생 시간을 모르면 낮 12시를 가정해 계산합니다. 시주, 상승궁, 하우스처럼 시간에 의존하는 결과는 확정하지 않습니다.",
  "사주에서 한 해의 경계는 양력 1월 1일과 같지 않습니다.",
];

export default function Home() {
  return (
    <main id="main" className="mx-auto w-full max-w-page px-5 md:px-12">
      <section className="grid items-center gap-12 py-12 lg:grid-cols-[7fr_5fr] md:py-24">
        <div>
          <p className="text-caption tracking-widest text-muted-foreground uppercase">
            The universe within you.
          </p>
          <h1 className="mt-4 text-balance text-display">
            Discover the universe within you.
          </h1>
          <p className="mt-6 font-display text-section">
            당신 안에는 하나의 우주가 있습니다.
          </p>
          <p className="mt-4 max-w-reading">
            사주, 서양 점성술, MBTI. 서로 다른 세 가지 관점을 나란히 두고, 닮은
            점과 엇갈리는 점을 살펴보며 자신을 탐구해 보세요.
          </p>
          <Button asChild className="mt-8">
            <Link href="/explore">나의 세계 탐험하기</Link>
          </Button>
        </div>
        <OrbitFigure className="mx-auto w-full max-w-sm" />
      </section>

      <section className="py-12 md:py-24">
        <SectionHeading
          eyebrow="Three perspectives"
          title="하나의 나, 세 가지 관점"
        />
        <ol className="mt-8 grid border-b border-border md:grid-cols-3 md:gap-8">
          {PERSPECTIVES.map((item, index) => (
            <li key={item.name} className="border-t border-border py-6">
              <span
                aria-hidden="true"
                className="font-display text-section text-sage"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-4 text-section">{item.name}</h3>
              <p className="text-caption text-muted-foreground">
                {item.korean}
              </p>
              <p className="mt-4">{item.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="py-12 md:py-24">
        <SectionHeading
          eyebrow="The Intersection"
          title="겹치는 곳과 엇갈리는 곳"
        />
        <p className="mt-4 text-caption text-muted-foreground">
          아래는 읽는 방식을 보여 주는 가상의 예시입니다.
        </p>
        <dl className="mt-8 border-b border-border">
          {INTERSECTIONS.map((item) => (
            <div
              key={item.english}
              className="grid gap-2 border-t border-border py-6 md:grid-cols-[1fr_2fr] md:gap-8"
            >
              <dt>
                <span className="font-display text-section">
                  {item.english}
                </span>
                <span className="ml-3 text-caption text-muted-foreground">
                  {item.label}
                </span>
              </dt>
              <dd className="max-w-reading">{item.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="bg-surface px-5 py-12 md:p-16">
        <SectionHeading
          eyebrow="Special edition"
          title="The Year Ahead — 2027"
        />
        <p className="mt-4 max-w-reading">
          새해를 예언하지 않습니다. 상징적인 테마를 빌려 지난해를 돌아보고,
          새해에 품을 질문을 골라 봅니다.
        </p>
        <ul className="mt-8 space-y-3 font-display text-section">
          {YEAR_QUESTIONS.map((question) => (
            <li key={question}>{question}</li>
          ))}
        </ul>
      </section>

      <section className="py-12 md:py-24">
        <SectionHeading eyebrow="Method & limits" title="해석의 방법과 한계" />
        <p className="mt-4 max-w-reading">{DISCLAIMER}</p>
        <ul className="mt-6 max-w-reading divide-y divide-border border-y border-border">
          {LIMITS.map((limit) => (
            <li key={limit} className="py-3">
              {limit}
            </li>
          ))}
        </ul>
        <Button asChild variant="outline" className="mt-8">
          <Link href="/about">해석 체계 자세히 보기</Link>
        </Button>
      </section>
    </main>
  );
}
