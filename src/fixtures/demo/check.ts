// pnpm check:fixtures: 가상 데이터가 해석 규칙(docs/INTERPRETATION.md)을 지키는지 확인한다.
import assert from "node:assert/strict";
import { fullProfile, partialProfile } from "./profiles.ts";

for (const { name, input, engines, report } of [fullProfile, partialProfile]) {
  const evidence = new Map(Object.values(engines).flatMap((e) => e.evidence).map((e) => [e.id, e.system]));
  const systemsOf = (ids: string[]) =>
    new Set(ids.map((id) => evidence.get(id) ?? assert.fail(`${name}: 없는 evidence ID ${id}`)));
  const grounded = (ids: string[]) => {
    assert.ok(ids.length > 0, `${name}: 근거 없는 주장`);
    return systemsOf(ids);
  };

  grounded(report.archetype.evidenceIds);
  for (const perspective of report.perspectives) {
    for (const claim of perspective.claims) {
      assert.deepEqual([...grounded(claim.evidenceIds)], [perspective.system], `${name}: 관점이 섞임`);
    }
  }
  for (const item of report.intersections) {
    const systems = systemsOf(item.evidenceIds);
    if (item.kind !== "insufficient") assert.ok(systems.size >= 2, `${name}: ${item.theme}의 근거 체계 부족`);
  }
  for (const item of [...report.topics, ...(report.yearAhead?.themes ?? [])]) grounded(item.evidenceIds);

  if (input.time === null) assert.ok(!evidence.has("astro:ascendant"), `${name}: 시간 모름인데 상승궁 있음`);
}

console.log("demo fixtures ok");
