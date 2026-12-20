import type { Metadata } from "next";
import { SectionHeading } from "@/components/editorial/section-heading";
import { BirthForm } from "@/features/profile/birth-form";

export const metadata: Metadata = { title: "탐험하기 — Innerverse" };

export default function Explore() {
  return (
    <main id="main" className="mx-auto w-full max-w-reading space-y-8 px-5 py-12">
      <SectionHeading as="h1" eyebrow="Explore" title="나의 세계 탐험하기" />
      <BirthForm />
    </main>
  );
}
