import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeading } from "@/components/editorial/section-heading";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "탐험하기 — Innerverse" };

export default function Explore() {
  return (
    <main id="main" className="mx-auto w-full max-w-reading space-y-6 px-5 py-12">
      <SectionHeading as="h1" eyebrow="Explore" title="출생 정보 입력은 준비 중입니다" />
      <p>지금은 정보를 입력받지 않습니다. 먼저 세 가지 관점이 무엇을 다루는지 살펴보세요.</p>
      <Button asChild>
        <Link href="/about">세 가지 관점 알아보기</Link>
      </Button>
    </main>
  );
}
