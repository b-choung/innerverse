import Link from "next/link";
import { OrbitFigure } from "@/components/editorial/orbit-figure";
import { SectionHeading } from "@/components/editorial/section-heading";
import { Button } from "@/components/ui/button";

const PERSPECTIVES = [
  { name: "Saju", korean: "사주", text: "태어난 연·월·일·시의 간지로 읽는 명리학의 관점. 타고난 흐름과 균형이라는 상징을 살펴봅니다." },
  { name: "Astrology", korean: "서양 점성술", text: "태어난 순간의 하늘을 상징의 지도로 읽는 관점. 자기표현과 관계의 테마를 살펴봅니다." },
  { name: "Personality", korean: "MBTI", text: "직접 고른 유형으로 돌아보는 선호의 관점. 에너지를 쓰고 결정하는 방식을 살펴봅니다." },
];

export default function Home() {
  return (
    <main id="main" className="mx-auto w-full max-w-page px-5 md:px-12">
      <section className="grid items-center gap-12 py-12 lg:grid-cols-[7fr_5fr] md:py-24">
        <div>
          <p className="text-caption tracking-widest text-muted-foreground uppercase">The universe within you.</p>
          <h1 className="mt-4 text-balance text-display">Discover the universe within you.</h1>
          <p className="mt-6 font-display text-section">당신 안에는 하나의 우주가 있습니다.</p>
          <p className="mt-4 max-w-reading">
            사주, 서양 점성술, MBTI. 서로 다른 세 가지 관점을 나란히 두고, 닮은 점과 엇갈리는 점을 살펴보며 자신을
            탐구해 보세요.
          </p>
          <Button asChild className="mt-8">
            <Link href="/explore">나의 세계 탐험하기</Link>
          </Button>
        </div>
        <OrbitFigure className="mx-auto w-full max-w-sm" />
      </section>

      <section className="py-12 md:py-24">
        <SectionHeading eyebrow="Three perspectives" title="하나의 나, 세 가지 관점" />
        <ol className="mt-8 grid border-b border-border md:grid-cols-3 md:gap-8">
          {PERSPECTIVES.map((item, index) => (
            <li key={item.name} className="border-t border-border py-6">
              <span aria-hidden="true" className="font-display text-section text-sage">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-4 text-section">{item.name}</h3>
              <p className="text-caption text-muted-foreground">{item.korean}</p>
              <p className="mt-4">{item.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
