import type { Metadata } from "next";
import { SectionHeading } from "@/components/editorial/section-heading";
import { DISCLAIMER } from "@/components/layout/disclaimer";

export const metadata: Metadata = { title: "소개 — Innerverse" };

const SYSTEMS = [
  { name: "사주", text: "명리학에서는 태어난 연·월·일·시를 바탕으로 상징적 해석을 합니다. 학파에 따라 규칙이 다를 수 있습니다." },
  { name: "서양 점성술", text: "태어난 때와 장소의 천체 배치를 상징으로 읽습니다. 출생 시간을 모르면 낮 12시를 가정해 계산하며, 상승궁과 하우스는 실제와 다를 수 있습니다." },
  { name: "MBTI", text: "직접 입력한 유형을 자기보고 선호 정보로 참고합니다. 생년월일로 유형을 추측하지 않습니다." },
];

export default function About() {
  return (
    <main id="main" className="mx-auto w-full max-w-reading space-y-12 px-5 py-12">
      <SectionHeading as="h1" eyebrow="About" title="세 가지 관점과 해석의 한계" />
      <p>{DISCLAIMER}</p>
      <dl className="divide-y divide-border border-y border-border">
        {SYSTEMS.map((system) => (
          <div key={system.name} className="py-4">
            <dt className="font-semibold">{system.name}</dt>
            <dd>{system.text}</dd>
          </div>
        ))}
      </dl>
      <section className="space-y-4">
        <SectionHeading eyebrow="Privacy" title="개인정보 안내" />
        <p>입력한 출생 정보는 브라우저에서만 쓰며 외부로 전송하지 않습니다. 저장은 직접 선택했을 때만 이 브라우저에 하고, 암호화되지 않으며, 언제든 지울 수 있습니다.</p>
      </section>
      <section className="space-y-4">
        <SectionHeading eyebrow="Sources" title="자료 출처" />
        <p>
          도시 목록:{" "}
          <a href="https://www.geonames.org" className="underline underline-offset-4">
            GeoNames
          </a>{" "}
          (
          <a href="https://creativecommons.org/licenses/by/4.0/" className="underline underline-offset-4">
            CC BY 4.0
          </a>
          ), 일부를 골라 가공했습니다.
        </p>
      </section>
    </main>
  );
}
