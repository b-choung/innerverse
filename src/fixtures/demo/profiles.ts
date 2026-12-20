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
      { id: "saju:month", system: "saju", label: "월주 (예시)", value: "기사" },
    ]),
    astrology: engine("complete", [
      { id: "astro:sun", system: "astrology", label: "태양 (예시)", value: "황소자리" },
      { id: "astro:moon", system: "astrology", label: "달 (예시)", value: "사자자리" },
      { id: "astro:ascendant", system: "astrology", label: "상승궁 (예시)", value: "게자리" },
      { id: "astro:mercury", system: "astrology", label: "수성 (예시)", value: "황소자리" },
    ]),
    mbti: engine("complete", [{ id: "mbti:type", system: "mbti", label: "직접 입력한 유형 (예시)", value: "INFJ" }]),
  },
  report: {
    schemaVersion: "demo-1",
    archetype: {
      title: "정원을 가꾸는 관찰자",
      description: [
        "세 관점을 겹쳐 보면, 충분히 살핀 뒤 자기 방향을 정하고 그것을 오래 가꾸는 사람의 모습이 그려집니다. 사주의 갑목과 토, 황소자리 태양, INFJ 선호가 각자의 말로 '자기 기준'과 '꾸준함'을 건드립니다.",
        "관계에서는 두 결이 함께 보입니다. 게자리 상승궁과 INFJ의 I 선호는 조심스럽게 살피며 다가가는 모습을, 사자자리 달은 마음을 따뜻하게 드러내고 알아봐지기를 바라는 모습을 이야기합니다. 처음에는 조용해 보여도 안에는 표현하고 싶은 것이 많은 사람으로 읽어 볼 수 있습니다.",
        "엇갈리는 지점은 손에 잡히는 안정과 아직 보이지 않는 의미 사이입니다. 익숙한 것을 지키려는 마음이 그려 둔 미래를 늦추는지, 오히려 받쳐 주는지 자신의 경험과 비교해 보세요.",
        "이 설명은 세 관점의 테마를 엮어 만든 창작적 요약이며, 유형이나 진단이 아닙니다.",
      ].join("\n\n"),
      evidenceIds: ["saju:day-master", "saju:element", "astro:sun", "astro:moon", "astro:ascendant", "mbti:type"],
    },
    perspectives: [
      {
        system: "saju",
        claims: [
          { text: "명리학에서는 갑목을 곧게 자라려는 큰 나무의 상징으로 해석합니다. 방향이 정해지면 꾸준히 위로 뻗는 힘, 스스로 세운 기준을 지키려는 태도를 이야기할 때 자주 쓰는 비유입니다. 한편 굽히기보다 버티는 쪽을 택하기 쉽다는 점도 함께 살핍니다.", evidenceIds: ["saju:day-master"] },
          { text: "토의 기운이 두드러지면 땅을 다지듯 현실의 기반을 살피는 테마로 읽습니다. 맡은 일을 마무리하고 가진 것을 관리하는 모습과 연결해 볼 수 있습니다. 같은 기운이 지나치면 움직이기 전에 너무 오래 따져 보는 모습으로 풀기도 합니다.", evidenceIds: ["saju:element"] },
          { text: "월주는 주로 자라 온 환경과 일하는 무대를 비추는 자리로 봅니다. 기사월은 화의 열기 속에 토가 놓인 모습이라, 배운 것을 눈에 보이는 결과로 옮기려는 테마를 떠올려 볼 수 있습니다.", evidenceIds: ["saju:month"] },
        ],
        limitations: ["학파에 따라 오행의 비중과 기둥을 읽는 방식이 다릅니다."],
        reflectionQuestion: "요즘 천천히 키우고 있는 것은 무엇인가요?",
      },
      {
        system: "astrology",
        claims: [
          { text: "서양 점성술에서는 황소자리 태양을 안정과 감각을 중시하는 테마로 읽습니다. 흙 원소의 고정 별자리로서, 빠르게 바꾸기보다 손에 잡히는 것을 오래 가꾸는 태도를 상징합니다. 그늘로는 익숙한 방식을 놓기 어려운 고집을 함께 이야기합니다.", evidenceIds: ["astro:sun"] },
          { text: "달은 마음이 반응하는 방식을 상징합니다. 사자자리 달은 따뜻하게 표현하고, 그 표현이 알아봐지기를 바라는 테마로 읽습니다. 인정받지 못했다고 느낄 때 서운함이 커지는 모습도 같은 상징에서 다룹니다.", evidenceIds: ["astro:moon"] },
          { text: "상승궁은 세상에 다가가는 방식과 첫인상의 상징입니다. 게자리 상승궁은 상대의 분위기를 먼저 살피고, 안전하다고 느낀 뒤에 마음을 여는 테마로 읽습니다.", evidenceIds: ["astro:ascendant"] },
          { text: "수성은 생각하고 말하는 방식을 상징합니다. 황소자리 수성은 천천히 정리해 분명하게 말하는 테마로 읽으며, 급하게 답을 요구받는 상황이 불편할 수 있다고 풉니다.", evidenceIds: ["astro:mercury"] },
        ],
        limitations: ["일부 배치만 살펴본 것이며 각도(애스펙트) 등 차트 전체의 해석이 아닙니다."],
        reflectionQuestion: "편안함을 느끼는 환경에는 어떤 특징이 있나요?",
      },
      {
        system: "mbti",
        claims: [
          { text: "INFJ에서 I와 N은 혼자 생각을 모으는 시간에서 힘을 얻고, 눈앞의 사실보다 그 뒤의 의미와 흐름에 주목하는 선호를 뜻합니다. 유형 이론에서는 앞날의 그림을 먼저 그려 보는 방식으로 설명합니다.", evidenceIds: ["mbti:type"] },
          { text: "F와 J는 결정할 때 사람과 가치에 미칠 영향을 살피고, 정해 둔 계획으로 마무리하는 것을 편하게 여기는 선호입니다. 관계에서는 상대를 배려하면서도 자기 기준은 분명히 두는 모습으로 설명되곤 합니다.", evidenceIds: ["mbti:type"] },
          { text: "같은 선호가 부담이 될 때도 다룹니다. 마음속 그림이 완성될 때까지 말을 아끼거나, 남을 먼저 챙기다 자신의 필요를 뒤로 미루는 모습입니다. 실제 모습은 상황과 경험에 따라 다를 수 있습니다.", evidenceIds: ["mbti:type"] },
        ],
        limitations: ["직접 고른 선호 정보이며 성격이나 능력을 측정한 결과가 아닙니다."],
        reflectionQuestion: "이 설명 중 내 경험과 다른 부분은 무엇인가요?",
      },
    ],
    intersections: [
      {
        kind: "shared",
        theme: "천천히 쌓아 가는 힘",
        explanation: "사주의 토, 점성술의 황소자리 태양, INFJ의 J 선호는 출발점과 용어가 서로 다르지만 모두 '서두르기보다 다져서 마무리한다'는 쪽을 가리킵니다. 사주는 관리하는 땅으로, 점성술은 손에 잡히는 안정으로, MBTI는 계획을 선호하는 방식으로 말합니다.",
        evidenceIds: ["saju:element", "astro:sun", "mbti:type"],
        reflectionQuestion: "오래 이어 온 일 가운데 나를 지탱해 주는 것은 무엇인가요?",
      },
      {
        kind: "shared",
        theme: "자기 기준",
        explanation: "갑목의 곧게 뻗는 상징과 INFJ의 '분명한 자기 기준' 설명은 스스로 옳다고 여기는 방향을 지키려는 테마에서 만납니다. 다만 사주는 자라는 힘을, MBTI는 가치에 따라 판단하는 선호를 말하므로 같은 뜻은 아닙니다.",
        evidenceIds: ["saju:day-master", "mbti:type"],
        reflectionQuestion: "남의 말에도 바꾸지 않았던 기준은 무엇인가요?",
      },
      {
        kind: "tension",
        theme: "드러내기와 간직하기",
        explanation: "점성술의 사자자리 달은 마음을 드러내고 알아봐지기를 바라는 테마인 반면, INFJ의 I 선호는 안에서 충분히 정리한 뒤 꺼내는 쪽을 강조합니다. 표현하고 싶은 마음과 아끼는 태도가 함께 있다고 볼지, 한쪽이 더 맞는다고 볼지는 경험에 비춰 판단해 보세요.",
        evidenceIds: ["astro:moon", "mbti:type"],
        reflectionQuestion: "어떤 상황에서 마음을 더 드러내고 싶어지나요?",
      },
      {
        kind: "tension",
        theme: "지키기와 내다보기",
        explanation: "점성술의 황소자리 태양은 지금 손에 잡히는 것을 중시하는 반면, INFJ의 N 선호는 아직 보이지 않는 가능성과 의미에 주목합니다. 두 체계는 시선을 두는 곳에 대해 서로 다른 관점을 제시합니다.",
        evidenceIds: ["astro:sun", "mbti:type"],
        reflectionQuestion: "최근의 선택에서 현실과 이상 중 무엇이 앞섰나요?",
      },
      {
        kind: "insufficient",
        theme: "일과 진로의 적성",
        explanation: "사주의 월주에서 일하는 무대를 떠올릴 수는 있지만, 여기 있는 근거만으로는 세 체계가 특정 직업이나 적성을 함께 말한다고 보기 어렵습니다. 그래서 비교를 보류합니다.",
        evidenceIds: [],
        reflectionQuestion: "해 본 일 가운데 시간 가는 줄 몰랐던 것은 무엇인가요?",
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
        { id: "saju:element", system: "saju", label: "두드러진 오행 (예시)", value: "수" },
        { id: "saju:month", system: "saju", label: "월주 (예시)", value: "임술" },
        { id: "saju:hour", system: "saju", label: "시주 (예시)", value: "병오", assumed: true },
      ],
      ["출생 시간이 없어 낮 12시를 가정했습니다. 시주는 실제와 다를 수 있습니다."],
    ),
    astrology: engine(
      "partial",
      [
        { id: "astro:sun", system: "astrology", label: "태양 (예시)", value: "전갈자리" },
        { id: "astro:mercury", system: "astrology", label: "수성 (예시)", value: "전갈자리" },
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
      description: [
        "세 관점을 겹쳐 보면, 겉으로 보이는 것에서 멈추지 않고 그 너머를 알고 싶어 하는 사람의 모습이 그려집니다. 정화의 가까이 비추는 불빛, 전갈자리 태양의 파고드는 힘, ENFP의 가능성을 떠올리는 선호가 여기서 만납니다.",
        "호기심은 바깥으로 넓게 뻗고, 마음은 한곳에 깊이 머무는 두 움직임이 함께 있는 것으로 읽어 볼 수 있습니다. 새로운 사람과 일에서 힘을 얻다가도, 정말 중요한 것 앞에서는 말을 아끼고 끝까지 따져 보는 식입니다.",
        "흥미가 여러 곳으로 나뉘는 것과 하나를 놓지 못하는 것 가운데 지금의 나에게 더 가까운 쪽은 어디인지 살펴보세요. 출생 시간이 없어, 시간에 따라 달라지는 달·상승궁·시주는 이 종합 설명에 쓰지 않았습니다.",
        "이 설명은 세 관점의 테마를 엮어 만든 창작적 요약이며, 유형이나 진단이 아닙니다.",
      ].join("\n\n"),
      evidenceIds: ["saju:day-master", "astro:sun", "astro:mercury", "mbti:type"],
    },
    perspectives: [
      {
        system: "saju",
        claims: [
          { text: "명리학에서는 정화를 가까이를 밝히는 촛불이나 등불의 상징으로 해석합니다. 넓게 내리쬐기보다 한곳을 오래 비추며 살피는 모습, 조용하지만 쉽게 꺼지지 않으려는 마음을 이야기할 때 쓰는 비유입니다.", evidenceIds: ["saju:day-master"] },
          { text: "수의 기운이 두드러지면 생각이 깊게 흐르고 상황에 맞춰 모양을 바꾸는 테마로 읽습니다. 불의 상징을 가진 일간에게는 조심스럽게 살피게 만드는 환경으로 풀기도 합니다.", evidenceIds: ["saju:element"] },
          { text: "월주는 자라 온 환경과 일하는 무대를 비추는 자리로 봅니다. 임술월은 물과 마른 땅이 겹친 모습이라, 흘러가는 생각을 담아 둘 그릇을 찾는 테마를 떠올려 볼 수 있습니다.", evidenceIds: ["saju:month"] },
          { text: "낮 12시를 가정하면, 병오 시주는 활기를 밖으로 드러내는 테마로 읽어 볼 수 있습니다. 실제 시간이 다르면 이 풀이는 적용되지 않을 수 있습니다.", evidenceIds: ["saju:hour"] },
        ],
        limitations: ["학파에 따라 오행의 비중과 기둥을 읽는 방식이 다릅니다."],
        reflectionQuestion: "내가 온기를 건네는 순간은 언제인가요?",
      },
      {
        system: "astrology",
        claims: [
          { text: "서양 점성술에서는 전갈자리 태양을 깊이 파고드는 테마로 읽습니다. 물 원소의 고정 별자리로서, 겉으로 보이는 것 아래를 확인하려 하고 한번 마음을 준 대상에 오래 머무는 태도를 상징합니다.", evidenceIds: ["astro:sun"] },
          { text: "수성은 생각하고 말하는 방식을 상징합니다. 전갈자리 수성은 질문을 끝까지 따라가고, 확신이 서기 전에는 말을 아끼는 테마로 읽습니다.", evidenceIds: ["astro:mercury"] },
          { text: "낮 12시를 가정하면, 양자리 달은 마음이 움직이면 먼저 해 보고 싶은 바람을 상징합니다. 달은 하루 안에도 별자리가 바뀔 수 있어 실제와 다를 수 있습니다.", evidenceIds: ["astro:moon"] },
          { text: "낮 12시를 가정하면, 물병자리 상승궁은 한 걸음 떨어져 살피는 첫인상으로 읽습니다. 상승궁은 출생 시간에 가장 민감한 값 가운데 하나입니다.", evidenceIds: ["astro:ascendant"] },
        ],
        limitations: ["일부 배치만 살펴본 것이며 각도(애스펙트) 등 차트 전체의 해석이 아닙니다."],
        reflectionQuestion: "오래 마음을 붙들고 있는 질문이 있나요?",
      },
      {
        system: "mbti",
        claims: [
          { text: "ENFP에서 E와 N은 사람이나 바깥 활동과의 만남에서 힘을 얻고, 눈앞의 사실보다 앞으로의 가능성에 주목하는 선호를 뜻합니다. 유형 이론에서는 새로운 연결을 먼저 떠올리는 방식으로 설명합니다.", evidenceIds: ["mbti:type"] },
          { text: "F와 P는 결정할 때 가치와 사람에 미칠 영향을 살피고, 선택지를 열어 둔 채 상황에 맞춰 가는 것을 편하게 여기는 선호입니다. 관심 있는 일에는 빠르게 뛰어드는 모습으로 설명되곤 합니다.", evidenceIds: ["mbti:type"] },
          { text: "같은 선호가 부담이 될 때도 다룹니다. 흥미가 여러 곳으로 나뉘거나 마무리를 미루게 되는 모습입니다. 실제 모습은 상황과 경험에 따라 다를 수 있습니다.", evidenceIds: ["mbti:type"] },
        ],
        limitations: ["직접 고른 선호 정보이며 성격이나 능력을 측정한 결과가 아닙니다."],
        reflectionQuestion: "이 설명 중 내 경험과 다른 부분은 무엇인가요?",
      },
    ],
    intersections: [
      {
        kind: "shared",
        theme: "겉 너머를 살피기",
        explanation: "사주의 정화, 점성술의 전갈자리 태양, ENFP의 N 선호는 서로 다른 말로 '보이는 것에서 멈추지 않는다'는 테마를 건드립니다. 사주는 가까이 비추는 불빛, 점성술은 아래로 파고드는 힘, MBTI는 가능성을 떠올리는 선호로 설명합니다.",
        evidenceIds: ["saju:day-master", "astro:sun", "mbti:type"],
        reflectionQuestion: "남들이 지나친 것에서 무언가를 발견한 적이 있나요?",
      },
      {
        kind: "tension",
        theme: "깊이와 넓이",
        explanation: "점성술의 전갈자리 태양은 하나를 깊이 파고드는 테마인 반면, ENFP 선호 설명은 여러 가능성을 넓게 탐색하는 경향을 강조합니다. 두 관점을 억지로 합치기보다 어느 때 어느 쪽이 나타나는지 살펴보세요.",
        evidenceIds: ["astro:sun", "mbti:type"],
        reflectionQuestion: "언제 한 가지에 머물고, 언제 새로운 것을 찾나요?",
      },
      {
        kind: "tension",
        theme: "조용한 불빛과 바깥의 활기",
        explanation: "사주의 정화는 조용히 한곳을 밝히는 상징으로, ENFP의 E 선호는 바깥의 만남에서 힘을 얻는 방식으로 읽습니다. 관계의 크기와 에너지를 쓰는 곳에 대해 서로 다른 그림을 제시합니다.",
        evidenceIds: ["saju:day-master", "mbti:type"],
        reflectionQuestion: "여럿이 있을 때와 둘이 있을 때의 나는 어떻게 다른가요?",
      },
      {
        kind: "insufficient",
        theme: "관계에서의 첫인상",
        explanation: "상승궁과 시주는 기본 시간을 가정한 값이라 비교의 근거로 쓰지 않습니다.",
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
