// P1 개발용 해석 자료(Interpretation PoC). 가상 프로필 3개(가상 자료 폴더의 profiles.ts)에서 조회되는 키만 작성했다.
// 전체 자료가 아니다. channel은 content, 상태는 draft이므로 공개 모드(approved만)에서는 조회되지 않는다.
// 문장은 Claude가 직접 쓴 초안이며 외부 문헌을 복제하지 않았다. 독립적인 전문가 검증이나 출처의 내용 뒷받침 확인을 받지 않았다.
// 가상 fixture 자료와 kid 공간이 같아서 한 목록에 합치지 않는다(합치면 로더가 중복 ID로 거부한다).
import { ATTRIBUTE_SOURCES } from "./attributes.ts";
import type { KnowledgeBase } from "./load.ts";
import type { Knowledge, Source, SourceRef } from "./types.ts";

const DATE = "2026-12-28";
export const POC_SOURCES: Source[] = [
  ...ATTRIBUTE_SOURCES, // S-SJ-1(위키백과 천간·지지·사주명리학), S-AS-2(위키백과 Astrological sign)
  { id: "S-DEV-1", kind: "author-draft", title: "개발용 작성자 초안(Claude 작성, 독립 검토 없음)", existence: "confirmed", rights: { status: "unknown", note: "직접 쓴 문장. 외부 문헌에 근거한다고 주장하지 않으며 이용 조건 확인 대상이 아님" }, checkedAt: DATE },
  { id: "S-MB-2", kind: "official", title: "Myers & Briggs Foundation, The MBTI Preferences", existence: "confirmed", rights: { status: "copyrighted-no-copy", note: "공식 사이트. 문장을 복제하지 않고 네 선호 지표의 정의만 대조" }, checkedAt: "2026-12-27" },
  { id: "S-MB-3", kind: "reference", title: "영어 위키백과 Myers–Briggs Type Indicator", existence: "confirmed", rights: { status: "unknown", note: "라이선스 개별 확인 안 함. 신뢰도 한계 서술 대조에만 사용" }, checkedAt: "2026-12-27" },
];

// 작성자 초안(unchecked)에 더해, 직접 열람한 자료가 일부만 겹치는 부분을 partial로 남긴다. supports는 쓰지 않는다.
const draft: SourceRef = { sourceId: "S-DEV-1", support: "unchecked" };
const partial = (sourceId: string): SourceRef => ({ sourceId, support: "partial" });

type Spec = { core: string; applies: string; excludes: string[]; extended?: string };
const make = (system: Knowledge["system"], layer: Knowledge["layer"], type: string, key: string, s: Spec, refs: SourceRef[]): Knowledge => ({
  kid: `k:${system === "astrology" ? "astro" : system}:${type}:${key}`,
  system,
  layer,
  subject: { type, key },
  school: system === "saju" ? "자평명리" : system === "astrology" ? "현대 심리 점성술" : "MBTI 선호 이론",
  tradition: system === "saju" ? "traditional" : "modern-psychological",
  text: s.extended ? { core: s.core, extended: s.extended } : { core: s.core },
  scope: { applies: s.applies, excludes: s.excludes },
  sources: [...refs, draft],
  channel: "content",
  review: { status: "draft", date: DATE },
  version: "poc-1",
  license: "own-work",
  changes: [],
});
const table = (system: Knowledge["system"], layer: Knowledge["layer"], type: string, ref: SourceRef[], rows: Record<string, Spec>) =>
  Object.entries(rows).map(([key, s]) => make(system, layer, type, key, s, ref));

// ── 사주(자평명리). 지장간·합충형·신강신약·용신·합화는 다루지 않는다 ──
const STEM_SCOPE = { applies: "천간 글자의 상징 이미지", excludes: ["성격·운명의 확정", "글자 간 관계의 길흉", "강약 판단"] };
const stems = table("saju", "symbol", "stem", [partial("S-SJ-1")], {
  갑: { ...STEM_SCOPE, core: "갑(甲)은 곧게 위로 뻗는 큰 나무의 이미지다. 새로 시작하고 앞서 자라려는 기세를 상징한다." },
  기: { ...STEM_SCOPE, core: "기(己)는 씨앗을 품어 기르는 논밭의 흙이다. 받아들이고 가꾸며 조율하는 방식을 상징한다." },
  병: { ...STEM_SCOPE, core: "병(丙)은 하늘에 뜬 해처럼 크게 드러나는 불이다. 밝게 드러내고 널리 비추려는 기운을 상징한다." },
  무: { ...STEM_SCOPE, core: "무(戊)는 산이나 큰 둑 같은 두터운 흙이다. 묵직하게 버티고 중심을 잡는 모습을 상징한다." },
  계: { ...STEM_SCOPE, core: "계(癸)는 비나 이슬, 샘물처럼 스며드는 작은 물이다. 조용히 배어들고 미세한 변화를 감지하는 방식을 상징한다." },
  임: { ...STEM_SCOPE, core: "임(壬)은 강이나 바다처럼 크게 흐르는 물이다. 넓게 흘러 모으고 이동하는 기세를 상징한다." },
});

const BRANCH_SCOPE = { applies: "지지 글자의 계절·동물 상징과 본기 오행", excludes: ["지장간 속 다른 기운", "합·충·형 판단", "성격·운명의 확정"] };
const branches = table("saju", "symbol", "branch", [partial("S-SJ-1")], {
  묘: { ...BRANCH_SCOPE, core: "묘(卯)는 토끼에 해당하며 봄 한가운데의 나무 기운이다. 막 돋아난 새싹처럼 부드럽게 뻗어 나가는 모습을 상징한다." },
  진: { ...BRANCH_SCOPE, core: "진(辰)은 용에 해당하며 늦봄의 흙 기운이다. 봄에서 여름으로 넘어가며 여러 기운을 품고 환절하는 자리를 상징한다." },
  사: { ...BRANCH_SCOPE, core: "사(巳)는 뱀에 해당하며 초여름의 불 기운이다. 열기가 막 오르기 시작해 안에서 달아오르는 모습을 상징한다." },
  유: { ...BRANCH_SCOPE, core: "유(酉)는 닭에 해당하며 가을 한가운데의 쇠 기운이다. 여문 것을 거두고 날을 세워 가려내는 모습을 상징한다." },
  술: { ...BRANCH_SCOPE, core: "술(戌)은 개에 해당하며 늦가을의 흙 기운이다. 거둔 것을 갈무리하고 겨울을 앞두고 지키는 자리를 상징한다." },
});

const DAY_SCOPE = { applies: "일간을 명식 해석의 기준점('나')으로 놓는 자평명리 관점", excludes: ["일간의 강약(신강·신약) 판단", "용신 판단", "성격·운명의 확정"] };
const dayMasters = table("saju", "symbol", "day-master", [partial("S-SJ-1")], {
  계: { ...DAY_SCOPE, core: "일간이 계수(癸水)이면 기준점을 스며드는 작은 물로 놓고 읽는다. 다른 글자에서 받은 영향을 조용히 흡수하고 반응하는 쪽에 해석의 무게가 실린다." },
  임: { ...DAY_SCOPE, core: "일간이 임수(壬水)이면 기준점을 크게 흐르는 물로 놓고 읽는다. 다른 글자를 폭넓게 받아들이며 흘려보내는 쪽에 해석의 무게가 실린다." },
});

const TEN_GOD_SCOPE = { applies: "일간과 해당 천간의 오행·음양 관계(십성)", excludes: ["좋고 나쁨의 단정", "신강·신약·용신에 따른 판단", "지장간·지지의 십성"] };
const tenGods = table("saju", "relation", "ten-god", [partial("S-SJ-1")], {
  비견: { ...TEN_GOD_SCOPE, core: "비견은 일간과 오행·음양이 같은 글자다. 나와 나란히 서는 힘으로 읽어 자립심과 비교·경쟁의 양면을 본다." },
  정관: { ...TEN_GOD_SCOPE, core: "정관은 일간을 극하되 음양이 다른 글자다. 질서와 규범, 책임이 나를 정돈하는 힘으로 읽는다." },
  편관: { ...TEN_GOD_SCOPE, core: "편관은 일간을 극하되 음양이 같은 글자다. 압박이나 도전처럼 강하게 다가와 나를 단련하는 힘으로 읽는다." },
  정재: { ...TEN_GOD_SCOPE, core: "정재는 일간이 극하되 음양이 다른 글자다. 꾸준히 관리하고 현실적으로 다루는 자원의 힘으로 읽는다." },
  상관: { ...TEN_GOD_SCOPE, core: "상관은 일간이 생하되 음양이 다른 글자다. 틀을 벗어나 재능을 드러내고 말하려는 힘으로 읽는다." },
});

const combos = table("saju", "relation", "stem-combination", [partial("S-SJ-1")], {
  갑기합: {
    applies: "두 천간이 합 관계에 있다는 존재 사실의 전통적 해석",
    excludes: ["합의 성립 조건과 강약", "합화(다른 오행으로의 변화) 여부", "길흉의 단정"],
    core: "갑기합은 갑(양목)과 기(음토)가 서로 끌려 묶이는 관계다. 두 글자가 가리키는 자리가 엮여 협력하거나 얽매이는 모습으로 읽는다.",
    extended: "전통에는 합이 되면 오행이 달라진다는 합화 이론이 있으나, 이 자료는 합이 존재한다는 사실만 다루고 변화 여부는 판단하지 않는다.",
  },
});

// ── 점성술(현대 심리 점성술). 하우스·애스펙트·역행·지배성은 다루지 않는다 ──
const PLANET_SCOPE = { applies: "천체가 상징하는 심리적 기능", excludes: ["별자리·하우스·애스펙트에 따른 변형", "사건의 예측", "성격의 확정"] };
const planets = table("astrology", "symbol", "planet", [draft], {
  sun: { ...PLANET_SCOPE, core: "태양은 자기 정체성의 중심과 삶의 방향을 향한 기본 동기를 상징한다." },
  moon: { ...PLANET_SCOPE, core: "달은 정서적 욕구와 안정감을 느끼는 방식, 무의식적인 반응 습관을 상징한다." },
  mercury: { ...PLANET_SCOPE, core: "수성은 생각하고 배우며 말을 주고받는 방식을 상징한다." },
  venus: { ...PLANET_SCOPE, core: "금성은 무엇에 끌리고 무엇을 소중히 여기는지, 관계에서 즐거움과 조화를 구하는 방식을 상징한다." },
  mars: { ...PLANET_SCOPE, core: "화성은 욕구를 행동으로 옮기는 추진력과 주장, 경쟁하는 방식을 상징한다." },
  jupiter: { ...PLANET_SCOPE, core: "목성은 확장과 낙관, 의미를 찾고 배우며 성장하려는 방향을 상징한다." },
  saturn: { ...PLANET_SCOPE, core: "토성은 한계와 책임, 시간을 들여 익히는 구조와 규율을 상징한다." },
  uranus: {
    ...PLANET_SCOPE,
    core: "천왕성은 틀을 깨고 독립하려는 충동, 갑작스러운 변화를 상징한다.",
    extended: "공전 주기가 약 84년이라 한 별자리에 오래 머물고 같은 세대가 같은 자리를 공유한다. 별자리는 개인의 차이보다 세대의 분위기를 더 많이 가리킨다.",
  },
  neptune: {
    ...PLANET_SCOPE,
    core: "해왕성은 경계가 흐려지는 감수성, 이상과 상상, 때로는 현실 감각의 흐릿함을 상징한다.",
    extended: "공전 주기가 약 165년이라 한 별자리에 십수 년 머문다. 별자리는 개인보다 세대의 정서를 더 많이 가리킨다.",
  },
  pluto: {
    ...PLANET_SCOPE,
    core: "명왕성은 깊은 곳의 변형과 통제, 놓아야 하는 것을 마주하는 강렬한 과정을 상징한다.",
    extended: "공전 주기가 약 248년이고 별자리마다 머문 기간이 크게 다르다. 별자리는 개인보다 세대의 흐름을 더 많이 가리킨다.",
  },
});

const angles = table("astrology", "symbol", "angle", [draft], {
  ascendant: { applies: "상승궁이 상징하는 외부 세계를 만나는 방식", excludes: ["하우스 해석", "성격 전체의 대표", "출생 시간이 불확실할 때의 확정"], core: "상승궁은 세상을 처음 만나는 접근 방식과 자신을 내보이는 태도, 타인에게 먼저 읽히는 인상을 상징한다." },
  midheaven: { applies: "중천이 상징하는 사회적 방향과 공적 이미지", excludes: ["직업 적합성의 단정", "하우스 해석", "출생 시간이 불확실할 때의 확정"], core: "중천은 사회에서 이루고 싶은 방향과 공적으로 보이는 모습, 평가받고 싶은 자리를 상징한다." },
});

const SIGN_SCOPE = { applies: "별자리에 놓인 천체·각도의 표현 방식", excludes: ["천체 자체의 기능", "하우스·애스펙트에 따른 변형", "성격의 확정"] };
const signs = table("astrology", "symbol", "sign", [partial("S-AS-2"), draft], {
  양자리: { ...SIGN_SCOPE, core: "양자리는 망설이기보다 먼저 움직이고 솔직하게 부딪히는 방식으로 표현된다." },
  황소자리: { ...SIGN_SCOPE, core: "황소자리는 천천히 확실하게, 감각적인 만족과 안정을 지키는 방식으로 표현된다." },
  쌍둥이자리: { ...SIGN_SCOPE, core: "쌍둥이자리는 호기심을 따라 여러 정보와 사람 사이를 오가며 소통하는 방식으로 표현된다." },
  게자리: { ...SIGN_SCOPE, core: "게자리는 가까운 이를 보호하고 정서적 안전을 먼저 챙기는 방식으로 표현된다." },
  사자자리: { ...SIGN_SCOPE, core: "사자자리는 자신을 당당히 드러내고 인정받으며 따뜻하게 이끄는 방식으로 표현된다." },
  처녀자리: { ...SIGN_SCOPE, core: "처녀자리는 세부를 살피고 쓸모 있게 다듬으며 개선하는 방식으로 표현된다." },
  천칭자리: { ...SIGN_SCOPE, core: "천칭자리는 상대와의 균형과 공정함을 따져 조화를 찾는 방식으로 표현된다." },
  전갈자리: { ...SIGN_SCOPE, core: "전갈자리는 겉에 드러나지 않은 동기를 깊이 파고들며 강하게 몰입하는 방식으로 표현된다." },
  사수자리: { ...SIGN_SCOPE, core: "사수자리는 더 넓은 세계와 의미를 향해 자유롭게 탐색하는 방식으로 표현된다." },
  염소자리: { ...SIGN_SCOPE, core: "염소자리는 목표를 세우고 책임과 구조를 쌓아 올리는 현실적인 방식으로 표현된다." },
  물병자리: { ...SIGN_SCOPE, core: "물병자리는 한발 떨어져 원칙과 새로운 방식을 생각하는 독립적인 방식으로 표현된다." },
  물고기자리: { ...SIGN_SCOPE, core: "물고기자리는 경계를 풀고 공감하며 흐름에 맞춰 스며드는 방식으로 표현된다." },
});

// ── MBTI. 자기보고 선호 정보이며 인지 기능·선호 강도·실제 행동·능력·직업 적합성은 다루지 않는다 ──
const TYPE_SCOPE = { applies: "자기보고한 네 선호의 조합에 붙은 유형 이름", excludes: ["인지 기능", "선호 강도", "실제 행동과 능력의 단정", "직업 적합성", "재검사에서 유형이 달라질 가능성의 배제"] };
const types = table("mbti", "symbol", "type", [partial("S-MB-3"), draft], {
  INFJ: { ...TYPE_SCOPE, core: "INFJ는 흔히 혼자 숙고하며 사람과 상황의 의미·패턴을 읽고, 가치에 맞는 방향으로 차분히 계획하려는 편으로 설명되는 유형 이름이다." },
  ENTP: { ...TYPE_SCOPE, core: "ENTP는 흔히 새로운 가능성과 아이디어를 토론으로 시험하고, 정해진 방식을 유연하게 바꿔 보려는 편으로 설명되는 유형 이름이다." },
});

const PREF_SCOPE = { applies: "네 선호 지표 중 한쪽을 자기보고로 선호한다는 뜻", excludes: ["선호 강도", "능력과 실제 행동의 단정", "반대쪽 선호를 쓰지 못한다는 해석"] };
const prefs = table("mbti", "symbol", "preference", [partial("S-MB-2"), draft], {
  E: { ...PREF_SCOPE, core: "E(외향)는 에너지를 바깥의 사람과 활동에서 얻고 주의를 바깥 세계로 두는 쪽을 선호한다는 뜻이다." },
  I: { ...PREF_SCOPE, core: "I(내향)는 에너지를 내면의 생각과 경험에서 얻고 주의를 안쪽으로 두는 쪽을 선호한다는 뜻이다." },
  N: { ...PREF_SCOPE, core: "N(직관)은 정보를 받아들일 때 의미와 연결, 가능성을 먼저 보는 쪽을 선호한다는 뜻이다." },
  T: { ...PREF_SCOPE, core: "T(사고)는 결론을 내릴 때 논리와 기준의 일관성을 앞세우는 쪽을 선호한다는 뜻이다." },
  F: { ...PREF_SCOPE, core: "F(감정)는 결론을 내릴 때 가치와 사람에게 미치는 영향을 앞세우는 쪽을 선호한다는 뜻이다." },
  J: { ...PREF_SCOPE, core: "J(판단)는 바깥 세계를 계획하고 정리해 결정된 상태로 두는 쪽을 선호한다는 뜻이다." },
  P: { ...PREF_SCOPE, core: "P(인식)는 바깥 세계를 열어 두고 상황에 맞춰 유연하게 대응하는 쪽을 선호한다는 뜻이다." },
});

export const POC_BASE: KnowledgeBase = {
  sources: POC_SOURCES,
  knowledge: [...stems, ...branches, ...dayMasters, ...tenGods, ...combos, ...planets, ...angles, ...signs, ...types, ...prefs],
};
