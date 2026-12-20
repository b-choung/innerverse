// 화면 확인용 가상 데이터. 계산 결과가 아니며, 계산 검증용 fixture로 쓰지 않는다.
// evidence 값은 계산 엔진을 거치지 않고 손으로 적은 것이라 출생 정보와 맞는다고 보장하지 않는다.
import type { BirthInput, EngineResult, Evidence, Report, System } from "../../lib/domain/types.ts";

export type DemoProfile = {
  demo: true;
  name: string;
  input: BirthInput;
  engines: Record<System, EngineResult<null>>;
  report: Report;
};

const engine = (
  status: EngineResult<null>["status"],
  evidence: Evidence[],
  warnings: string[] = [],
): EngineResult<null> => ({ status, data: null, evidence, warnings, engineVersion: "demo", methodVersion: "demo" });

export const fullProfile: DemoProfile = {
  demo: true,
  name: "가상 프로필 A",
  input: {
    date: "1994-05-17",
    calendar: "solar",
    time: "09:30",
    timePrecision: "exact",
    place: { label: "서울 (예시)", latitude: 37.57, longitude: 126.98, timezone: "Asia/Seoul" },
    mbti: "INFJ",
  },
  engines: {
    saju: engine("complete", [
      { id: "saju:day-master", system: "saju", label: "일간 (예시)", value: "갑목" },
      { id: "saju:element", system: "saju", label: "두드러진 오행 (예시)", value: "토" },
    ]),
    astrology: engine("complete", [
      { id: "astro:sun", system: "astrology", label: "태양 (예시)", value: "황소자리" },
      { id: "astro:moon", system: "astrology", label: "달 (예시)", value: "사자자리" },
      { id: "astro:ascendant", system: "astrology", label: "상승궁 (예시)", value: "게자리" },
    ]),
    mbti: engine("complete", [{ id: "mbti:type", system: "mbti", label: "직접 입력한 유형 (예시)", value: "INFJ" }]),
  },
  report: {
    schemaVersion: "demo-1",
    archetype: {
      title: "정원을 가꾸는 관찰자",
      description: "세 관점의 테마를 엮어 만든 창작적 요약입니다. 유형이나 진단이 아닙니다.",
      evidenceIds: ["saju:day-master", "astro:sun", "mbti:type"],
    },
    perspectives: [
      {
        system: "saju",
        claims: [
          { text: "명리학에서는 갑목을 곧게 자라려는 나무의 상징으로 해석합니다.", evidenceIds: ["saju:day-master"] },
          { text: "토의 기운이 두드러지면 기반을 다지는 테마로 읽어 볼 수 있습니다.", evidenceIds: ["saju:element"] },
        ],
        limitations: ["학파에 따라 오행의 비중을 보는 방식이 다릅니다."],
        reflectionQuestion: "요즘 천천히 키우고 있는 것은 무엇인가요?",
      },
      {
        system: "astrology",
        claims: [
          { text: "서양 점성술에서는 황소자리 태양을 안정과 감각을 중시하는 테마로 읽습니다.", evidenceIds: ["astro:sun"] },
          { text: "사자자리 달은 마음을 드러내고 인정받고 싶은 바람을 상징합니다.", evidenceIds: ["astro:moon"] },
          { text: "게자리 상승궁은 조심스럽게 다가가는 첫인상의 상징으로 읽습니다.", evidenceIds: ["astro:ascendant"] },
        ],
        limitations: ["일부 배치만 살펴본 것이며 차트 전체의 해석이 아닙니다."],
        reflectionQuestion: "편안함을 느끼는 환경에는 어떤 특징이 있나요?",
      },
      {
        system: "mbti",
        claims: [{ text: "INFJ 선호에서는 의미를 살피고 방향을 정리하는 경향을 강조합니다.", evidenceIds: ["mbti:type"] }],
        limitations: ["직접 고른 선호 정보이며 성격을 완전히 설명하지 않습니다."],
        reflectionQuestion: "이 설명 중 내 경험과 다른 부분은 무엇인가요?",
      },
    ],
    intersections: [
      {
        kind: "shared",
        theme: "천천히 쌓아 가는 힘",
        explanation: "사주의 토와 점성술의 황소자리 태양은 모두 기반을 다지는 테마로 읽을 수 있습니다.",
        evidenceIds: ["saju:element", "astro:sun"],
        reflectionQuestion: "오래 이어 온 일 가운데 나를 지탱해 주는 것은 무엇인가요?",
      },
      {
        kind: "tension",
        theme: "드러내기와 간직하기",
        explanation: "점성술의 사자자리 달은 표현을, INFJ 선호 설명은 안으로 정리하는 시간을 강조합니다.",
        evidenceIds: ["astro:moon", "mbti:type"],
        reflectionQuestion: "어떤 상황에서 마음을 더 드러내고 싶어지나요?",
      },
    ],
    topics: [
      { section: "The Self", text: "차분히 살핀 뒤 자기 방향을 세우는 모습이 테마로 읽힙니다.", evidenceIds: ["saju:day-master", "mbti:type"], reflectionQuestion: "스스로 정한 기준 중 지금도 유효한 것은 무엇인가요?" },
      { section: "The Shadow", text: "안정을 지키려는 마음과 변화를 바라는 마음이 부딪힐 수 있습니다.", evidenceIds: ["astro:sun", "astro:moon"], reflectionQuestion: "익숙함 때문에 미루고 있는 일이 있나요?" },
      { section: "The Heart", text: "관계에서는 조심스러운 시작과 따뜻한 표현이라는 두 결을 살펴볼 수 있습니다.", evidenceIds: ["astro:ascendant", "astro:moon"], reflectionQuestion: "가까운 사람에게 어떻게 마음을 전하나요?" },
      { section: "The Path", text: "의미를 느끼며 꾸준히 키울 수 있는 일이 하나의 테마입니다.", evidenceIds: ["saju:day-master", "mbti:type"], reflectionQuestion: "일에서 놓치고 싶지 않은 가치는 무엇인가요?" },
      { section: "The Fortune", text: "돈과 안정의 의미를 돌아보는 상징적 테마이며, 투자 판단의 근거가 아닙니다.", evidenceIds: ["saju:element", "astro:sun"], reflectionQuestion: "나에게 충분하다는 것은 어떤 상태인가요?" },
    ],
    limitations: ["모든 내용은 화면 확인을 위해 지어낸 예시입니다."],
    yearAhead: {
      year: 2027,
      themes: [
        { text: "다져 온 것을 정리하고 다음에 키울 것을 고르는 테마로 읽어 볼 수 있습니다.", evidenceIds: ["saju:day-master"] },
        { text: "편안한 자리에서 한 걸음 나아가 보는 테마를 떠올려 보세요.", evidenceIds: ["astro:sun"] },
      ],
    },
  },
};

// 출생 시간 모름: 기본 시간 가정 표시 확인용.
export const partialProfile: DemoProfile = {
  demo: true,
  name: "가상 프로필 B",
  input: {
    date: "1998-11-02",
    calendar: "solar",
    time: null,
    timePrecision: "unknown",
    place: { label: "부산 (예시)", latitude: 35.18, longitude: 129.08, timezone: "Asia/Seoul" },
    mbti: "ENFP",
  },
  engines: {
    saju: engine(
      "partial",
      [
        { id: "saju:day-master", system: "saju", label: "일간 (예시)", value: "정화" },
        { id: "saju:hour", system: "saju", label: "시주 (예시)", value: "병오", assumed: true },
      ],
      ["출생 시간이 없어 낮 12시를 가정했습니다. 시주는 실제와 다를 수 있습니다."],
    ),
    astrology: engine(
      "partial",
      [
        { id: "astro:sun", system: "astrology", label: "태양 (예시)", value: "전갈자리" },
        { id: "astro:moon", system: "astrology", label: "달 (예시)", value: "양자리", assumed: true },
        { id: "astro:ascendant", system: "astrology", label: "상승궁 (예시)", value: "물병자리", assumed: true },
      ],
      ["출생 시간이 없어 낮 12시를 가정했습니다. 상승궁, 하우스, 달은 실제와 다를 수 있습니다."],
    ),
    mbti: engine("complete", [{ id: "mbti:type", system: "mbti", label: "직접 입력한 유형 (예시)", value: "ENFP" }]),
  },
  report: {
    schemaVersion: "demo-1",
    archetype: {
      title: "작은 불빛의 탐구자",
      description: "세 관점의 테마를 엮어 만든 창작적 요약입니다. 유형이나 진단이 아닙니다.",
      evidenceIds: ["saju:day-master", "astro:sun"],
    },
    perspectives: [
      {
        system: "saju",
        claims: [
          { text: "명리학에서는 정화를 가까이를 밝히는 불의 상징으로 해석합니다.", evidenceIds: ["saju:day-master"] },
          { text: "낮 12시를 가정하면, 병오 시주는 활기를 드러내는 테마로 읽어 볼 수 있습니다.", evidenceIds: ["saju:hour"] },
        ],
        limitations: ["시주는 가정한 시간에 따른 값입니다."],
        reflectionQuestion: "내가 온기를 건네는 순간은 언제인가요?",
      },
      {
        system: "astrology",
        claims: [
          { text: "서양 점성술에서는 전갈자리 태양을 깊이 파고드는 테마로 읽습니다.", evidenceIds: ["astro:sun"] },
          { text: "낮 12시를 가정하면, 양자리 달은 먼저 움직이고 싶은 마음을 상징합니다.", evidenceIds: ["astro:moon"] },
          { text: "낮 12시를 가정하면, 물병자리 상승궁은 거리를 두고 살피는 첫인상으로 읽습니다.", evidenceIds: ["astro:ascendant"] },
        ],
        limitations: ["일부 배치만 살펴본 것이며 차트 전체의 해석이 아닙니다."],
        reflectionQuestion: "오래 마음을 붙들고 있는 질문이 있나요?",
      },
      {
        system: "mbti",
        claims: [{ text: "ENFP 선호에서는 새로운 가능성을 탐색하는 경향을 강조합니다.", evidenceIds: ["mbti:type"] }],
        limitations: ["직접 고른 선호 정보이며 성격을 완전히 설명하지 않습니다."],
        reflectionQuestion: "이 설명 중 내 경험과 다른 부분은 무엇인가요?",
      },
    ],
    intersections: [
      {
        kind: "tension",
        theme: "깊이와 넓이",
        explanation: "점성술의 전갈자리 태양은 깊이 파고드는 테마를, ENFP 선호 설명은 넓게 탐색하는 경향을 강조합니다.",
        evidenceIds: ["astro:sun", "mbti:type"],
        reflectionQuestion: "언제 한 가지에 머물고, 언제 새로운 것을 찾나요?",
      },
      {
        kind: "insufficient",
        theme: "관계를 맺는 방식",
        explanation: "상승궁은 기본 시간을 가정한 값이라 비교의 근거로 쓰지 않습니다.",
        evidenceIds: [],
        reflectionQuestion: "스스로 관찰한 나의 소통 방식은 어떤가요?",
      },
    ],
    topics: [
      { section: "The Self", text: "가까운 곳을 밝히며 깊이 살피는 모습이 테마로 읽힙니다.", evidenceIds: ["saju:day-master", "astro:sun"], reflectionQuestion: "깊이 알고 싶은 나의 모습은 무엇인가요?" },
      { section: "The Shadow", text: "한 가지에 몰두하려는 마음과 넓게 가려는 마음이 부딪힐 수 있습니다.", evidenceIds: ["astro:sun", "mbti:type"], reflectionQuestion: "내려놓지 못하고 있는 생각이 있나요?" },
      { section: "The Heart", text: "관계에서는 온기와 호기심이라는 두 결을 살펴볼 수 있습니다.", evidenceIds: ["saju:day-master", "mbti:type"], reflectionQuestion: "가까운 사람에게 어떻게 관심을 전하나요?" },
      { section: "The Path", text: "새로운 것을 찾아 깊이 다루는 일이 하나의 테마입니다.", evidenceIds: ["astro:sun", "mbti:type"], reflectionQuestion: "몰입했던 일에는 어떤 공통점이 있나요?" },
      { section: "The Fortune", text: "돈과 안정의 의미를 돌아보는 상징적 테마이며, 투자 판단의 근거가 아닙니다.", evidenceIds: ["saju:day-master"], reflectionQuestion: "나는 무엇에 쓰는 것을 아깝지 않게 여기나요?" },
    ],
    limitations: ["모든 내용은 화면 확인을 위해 지어낸 예시입니다.", "출생 시간이 없어 일부 값은 낮 12시를 가정했습니다."],
    yearAhead: {
      year: 2027,
      themes: [
        { text: "곁에 둔 관심사를 더 또렷하게 밝혀 보는 테마로 읽어 볼 수 있습니다.", evidenceIds: ["saju:day-master"] },
        { text: "깊이 파고들 한 가지를 골라 보는 테마를 떠올려 보세요.", evidenceIds: ["astro:sun"] },
      ],
    },
  },
};
