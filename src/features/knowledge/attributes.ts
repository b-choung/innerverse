// L1 규칙 속성 표(천간·지지의 오행·음양, 별자리의 원소·양식). 해석 체계가 정한 분류일 뿐 과학적으로 검증된 성격 특성이 아니다.
// 천간·지지 글자와 천간 오행은 payload.ts의 기존 상수를 그대로 쓴다(중복 정의하지 않는다). 기준: docs/KNOWLEDGE_BASE.md 3·5절.
import { SIGNS } from "../astrology/calculate-chart.ts";
import { BRANCHES, ELEMENTS, STEMS } from "../interpretation/payload.ts";
import type { Attribute, Source } from "./types.ts";

// 확인 상태는 docs/KNOWLEDGE_BASE.md 5절과 같다. 위키백과 라이선스는 개별 확인하지 않아 unknown이다(사실 대조에만 사용, 문장 복사 없음).
export const ATTRIBUTE_SOURCES: Source[] = [
  { id: "S-SJ-1", kind: "reference", title: "한국어 위키백과 천간·지지·사주명리학(십성 표)", existence: "confirmed", rights: { status: "unknown", note: "라이선스 개별 확인 안 함. 사실 대조에만 사용" }, checkedAt: "2026-12-27" },
  { id: "S-AS-2", kind: "reference", title: "영어 위키백과 Astrological sign", existence: "confirmed", rights: { status: "unknown", note: "라이선스 개별 확인 안 함. 사실 대조에만 사용" }, checkedAt: "2026-12-27" },
];

const BRANCH_ELEMENTS = [..."수토목목토화화토금금토수"]; // 지지의 대표 오행(본기 기준). 지장간의 다른 오행은 다루지 않는다
const SIGN_ELEMENTS = ["불", "흙", "공기", "물"]; // 양자리부터 순환
const SIGN_MODALITIES = ["활동", "고정", "변통"];
const yinYang = (i: number) => (i % 2 === 0 ? "양" : "음"); // 형체 기준. 체·용 기준으로 달리 분류하는 설은 다루지 않는다(미검증)

const table = (attrs: Attribute[]): Map<string, Attribute> => new Map(attrs.map((a) => [a.aid, a]));
const stem = [{ sourceId: "S-SJ-1", support: "supports" as const }];
const sign = [{ sourceId: "S-AS-2", support: "supports" as const }];

export const ATTRIBUTES: Attribute[] = [
  ...STEMS.map((key, i) => ({ aid: `a:saju:stem:${key}`, system: "saju" as const, subject: { type: "stem", key }, props: { element: ELEMENTS[i], yinYang: yinYang(i) }, sources: stem })),
  ...BRANCHES.map((key, i) => ({ aid: `a:saju:branch:${key}`, system: "saju" as const, subject: { type: "branch", key }, props: { element: BRANCH_ELEMENTS[i], yinYang: yinYang(i) }, sources: stem })),
  ...SIGNS.map((key, i) => ({ aid: `a:astro:sign:${key}`, system: "astrology" as const, subject: { type: "sign", key }, props: { element: SIGN_ELEMENTS[i % 4], modality: SIGN_MODALITIES[i % 3] }, sources: sign })),
];
const BY_AID = table(ATTRIBUTES);

// 허용 값이 아니면 undefined다. 추정하거나 가장 가까운 값으로 바꾸지 않는다.
export const attributeOf = (type: "stem" | "branch" | "sign", key: string): Attribute | undefined =>
  BY_AID.get(`a:${type === "sign" ? "astro" : "saju"}:${type}:${key}`);

// 60갑자만 분해한다(천간과 지지의 음양이 같아야 한다). 그 밖의 문자열은 undefined다.
export function splitGanji(ganji: string): { stem: Attribute; branch: Attribute } | undefined {
  const [s, b, ...rest] = [...ganji];
  const stemAttr = s && attributeOf("stem", s);
  const branchAttr = b && attributeOf("branch", b);
  if (rest.length || !stemAttr || !branchAttr || stemAttr.props.yinYang !== branchAttr.props.yinYang) return undefined;
  return { stem: stemAttr, branch: branchAttr };
}
