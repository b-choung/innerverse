// 조회 시험용 가상 자료. 허용되는 조회 키마다 Knowledge를 하나씩 만든다. 실제 해석이 아니며 내용 커버리지를 뜻하지 않는다.
import { SIGNS } from "../../features/astrology/calculate-chart.ts";
import { BRANCHES, STEMS } from "../../features/interpretation/payload.ts";
import { COMBINATIONS, tenGod } from "../../features/knowledge/relations.ts";
import type { KnowledgeBase } from "../../features/knowledge/load.ts";
import type { Channel, Knowledge, ReviewStatus } from "../../features/knowledge/types.ts";
import { MBTI_TYPES } from "../../lib/domain/types.ts";
import { FIXTURE_SOURCES, knowledge } from "./base.ts";

const PLANETS = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
const PREFS = [..."EINSTFJP"];
const TEN_GODS = [...new Set(STEMS.map((t) => tenGod("갑", t)))];
// [체계 접두어, 체계, layer, type, key 목록]
const SPACE: [string, Knowledge["system"], Knowledge["layer"], string, string[]][] = [
  ["saju", "saju", "symbol", "stem", STEMS],
  ["saju", "saju", "symbol", "branch", BRANCHES],
  ["saju", "saju", "symbol", "day-master", STEMS],
  ["saju", "saju", "relation", "ten-god", TEN_GODS],
  ["saju", "saju", "relation", "stem-combination", COMBINATIONS.map((c) => `${c}합`)],
  ["astro", "astrology", "symbol", "planet", PLANETS],
  ["astro", "astrology", "symbol", "angle", ["ascendant", "midheaven"]],
  ["astro", "astrology", "symbol", "sign", SIGNS],
  ["mbti", "mbti", "symbol", "type", MBTI_TYPES],
  ["mbti", "mbti", "symbol", "preference", PREFS],
];

export function lookupFixture(channel: Channel = "fixture", status: ReviewStatus = "draft", drop: (kid: string) => boolean = () => false): KnowledgeBase {
  const items = SPACE.flatMap(([prefix, system, layer, type, keys]) =>
    keys.map((key) => knowledge(`k:${prefix}:${type}:${key}`, channel, status, { system, layer, subject: { type, key } })),
  ).filter((k) => !drop(k.kid));
  return { sources: FIXTURE_SOURCES, knowledge: items };
}
