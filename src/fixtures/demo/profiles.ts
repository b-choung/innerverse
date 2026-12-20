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
        "당신은 급하게 뛰기보다 터를 고른 뒤 크게 키우는 쪽이 맞습니다. 새 일을 벌일 때는 지킬 기준 하나를 먼저 정하고 시작하세요.",
        "사주의 갑목과 토, 황소자리 태양, INFJ 선호가 모두 '자기 기준'과 '꾸준함'을 가리킵니다.",
        "관계에서는 마음을 조금 더 일찍 꺼내세요. 게자리 상승궁과 I 선호는 조심스럽게 살피게 하지만, 사자자리 달은 알아봐 주기를 바랍니다. 말하지 않으면 그 바람은 채워지기 어렵습니다.",
        "안정과 새 의미 사이에서 고민된다면, 지금 가진 것을 버리지 말고 그 위에 하나를 더해 보는 쪽을 권합니다.",
        "세 관점을 엮은 상징적 해석이며, 앞으로의 일을 보장하지는 않습니다.",
      ].join("\n\n"),
      evidenceIds: ["saju:day-master", "saju:element", "astro:sun", "astro:moon", "astro:ascendant", "mbti:type"],
    },
    perspectives: [
      {
        system: "saju",
        claims: [
          { text: "방향을 정했다면 쉽게 바꾸지 말고 끝까지 키워 보세요. 명리학에서 갑목은 곧게 자라는 큰 나무입니다. 다만 버티는 것과 고집부리는 것은 다르니, 가지 하나쯤은 바람에 맞춰 굽혀도 됩니다.", evidenceIds: ["saju:day-master"] },
          { text: "벌이기보다 마무리에서 힘을 내세요. 두드러진 토는 땅을 다지는 기운이라 맡은 일을 거두는 데 어울립니다. 너무 오래 재고 있다면 작은 것부터 먼저 심으세요.", evidenceIds: ["saju:element"] },
          { text: "배운 것은 눈에 보이는 결과물로 꺼내 놓으세요. 월주는 일하는 무대를 비추는 자리이고, 기사월은 화의 열기 속에 토가 놓인 모습입니다.", evidenceIds: ["saju:month"] },
        ],
        limitations: ["학파에 따라 오행의 비중과 기둥을 읽는 방식이 다릅니다."],
        reflectionQuestion: "요즘 천천히 키우고 있는 것은 무엇인가요?",
      },
      {
        system: "astrology",
        claims: [
          { text: "빠른 승부보다 오래 가꿀 수 있는 것을 고르세요. 흙의 고정 별자리인 황소자리 태양은 손에 잡히는 안정에서 힘을 냅니다. 익숙하다는 이유만으로 붙드는 것은 한 번 점검하세요.", evidenceIds: ["astro:sun"] },
          { text: "잘한 일은 스스로 말하세요. 사자자리 달은 따뜻하게 표현하고 알아봐지기를 바랍니다. 알아주기만 기다리면 서운함이 쌓이기 쉽습니다.", evidenceIds: ["astro:moon"] },
          { text: "처음 만나는 자리에서는 서두르지 않아도 됩니다. 게자리 상승궁은 분위기를 살핀 뒤 마음을 여는 편이니, 편한 사람 한 명부터 만드세요.", evidenceIds: ["astro:ascendant"] },
          { text: "중요한 답은 시간을 달라고 한 뒤에 하세요. 황소자리 수성은 천천히 정리해 분명하게 말할 때 가장 힘이 있습니다.", evidenceIds: ["astro:mercury"] },
        ],
        limitations: ["일부 배치만 살펴본 것이며 각도(애스펙트) 등 차트 전체의 해석이 아닙니다."],
        reflectionQuestion: "편안함을 느끼는 환경에는 어떤 특징이 있나요?",
      },
      {
        system: "mbti",
        claims: [
          { text: "큰 결정 앞에서는 혼자 그림을 그릴 시간을 먼저 잡으세요. INFJ의 I와 N은 조용한 시간에 힘을 얻고 사실 뒤의 의미를 보는 선호입니다.", evidenceIds: ["mbti:type"] },
          { text: "사람에게 미칠 영향을 살핀 뒤 마감일을 정하세요. F와 J는 가치를 기준으로 고르고 계획대로 마무리할 때 편안한 선호입니다.", evidenceIds: ["mbti:type"] },
          { text: "완성된 생각이 아니어도 먼저 꺼내 보세요. 마음속 그림을 다듬다 말을 아끼거나, 남을 챙기다 내 필요를 미루는 것이 이 선호의 약한 고리입니다.", evidenceIds: ["mbti:type"] },
        ],
        limitations: ["직접 고른 선호 정보이며 성격이나 능력을 측정한 결과가 아닙니다."],
        reflectionQuestion: "이 설명 중 내 경험과 다른 부분은 무엇인가요?",
      },
    ],
    intersections: [
      {
        kind: "shared",
        theme: "천천히 쌓아 가는 힘",
        explanation: "서두르지 말고 다져서 마무리하는 것, 이것이 당신의 가장 믿을 만한 방식입니다. 사주의 토는 관리하는 땅으로, 황소자리 태양은 손에 잡히는 안정으로, INFJ의 J 선호는 계획으로 같은 쪽을 말합니다.",
        evidenceIds: ["saju:element", "astro:sun", "mbti:type"],
        reflectionQuestion: "오래 이어 온 일 가운데 나를 지탱해 주는 것은 무엇인가요?",
      },
      {
        kind: "shared",
        theme: "자기 기준",
        explanation: "중요한 갈림길에서는 당신의 기준을 믿으세요. 갑목의 곧게 뻗는 상징과 INFJ의 가치 판단이 만납니다. 하나는 자라는 힘, 하나는 고르는 방식이라 같은 말은 아닙니다.",
        evidenceIds: ["saju:day-master", "mbti:type"],
        reflectionQuestion: "남의 말에도 바꾸지 않았던 기준은 무엇인가요?",
      },
      {
        kind: "tension",
        theme: "드러내기와 간직하기",
        explanation: "먼저 안에서 정리하고, 정리되면 반드시 밖으로 꺼내세요. 사자자리 달은 알아봐 주기를 바라는데 I 선호는 안에 담아 두려 해서 둘이 엇갈립니다.",
        evidenceIds: ["astro:moon", "mbti:type"],
        reflectionQuestion: "어떤 상황에서 마음을 더 드러내고 싶어지나요?",
      },
      {
        kind: "tension",
        theme: "지키기와 내다보기",
        explanation: "꿈은 크게 그리되 첫 단추는 손에 잡히는 것으로 끼우세요. 황소자리 태양은 지금의 것을, N 선호는 아직 없는 가능성을 봅니다.",
        evidenceIds: ["astro:sun", "mbti:type"],
        reflectionQuestion: "최근의 선택에서 현실과 이상 중 무엇이 앞섰나요?",
      },
      {
        kind: "insufficient",
        theme: "일과 진로의 적성",
        explanation: "직업 하나를 콕 집어 드리지는 않겠습니다. 월주가 일하는 무대를 비추기는 하지만, 지금 근거로는 세 체계가 같은 일을 가리키지 않습니다.",
        evidenceIds: [],
        reflectionQuestion: "해 본 일 가운데 시간 가는 줄 몰랐던 것은 무엇인가요?",
      },
    ],
    topics: [
      { section: "The Self", text: "남의 속도보다 당신의 기준을 따르세요. 충분히 살핀 뒤 방향을 세울 때 가장 당신답게 읽힙니다.", evidenceIds: ["saju:day-master", "mbti:type"], reflectionQuestion: "스스로 정한 기준 중 지금도 유효한 것은 무엇인가요?" },
      { section: "The Shadow", text: "안정을 지키느라 바라던 변화를 미루지 마세요. 작은 것 하나를 먼저 바꿔 보는 쪽을 권합니다.", evidenceIds: ["astro:sun", "astro:moon"], reflectionQuestion: "익숙함 때문에 미루고 있는 일이 있나요?" },
      { section: "The Heart", text: "조심스럽게 시작하되, 마음이 정해지면 숨기지 말고 따뜻하게 말하세요.", evidenceIds: ["astro:ascendant", "astro:moon"], reflectionQuestion: "가까운 사람에게 어떻게 마음을 전하나요?" },
      { section: "The Path", text: "의미를 느끼는 일을 고르고, 성과보다 지속을 먼저 챙기세요.", evidenceIds: ["saju:day-master", "mbti:type"], reflectionQuestion: "일에서 놓치고 싶지 않은 가치는 무엇인가요?" },
      { section: "The Fortune", text: "돈은 크게 벌 궁리보다 지키고 쌓는 습관에서 마음이 놓이는 쪽입니다. 상징적 해석이며, 투자 판단의 근거가 아닙니다.", evidenceIds: ["saju:element", "astro:sun"], reflectionQuestion: "나에게 충분하다는 것은 어떤 상태인가요?" },
    ],
    limitations: ["모든 내용은 화면 확인을 위해 지어낸 예시입니다."],
    yearAhead: {
      year: 2027,
      themes: [
        { text: "2027년에는 새로 벌이기 전에 다져 온 것부터 정리하고, 다음에 키울 하나를 고르세요.", evidenceIds: ["saju:day-master"] },
        { text: "익숙한 자리에서 한 걸음만 나가 보세요. 크게 옮기기보다 작게 시험해 보는 해로 삼기를 권합니다.", evidenceIds: ["astro:sun"] },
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
        "당신은 넓게 둘러보되, 마지막에는 하나를 깊게 파야 힘이 납니다. 관심사가 여럿이라면 지금 가장 오래 생각난 것 하나를 골라 끝까지 가 보세요.",
        "정화의 가까이 비추는 불빛, 전갈자리 태양의 파고드는 힘, ENFP의 가능성을 떠올리는 선호를 함께 본 답입니다.",
        "사람을 만날 때는 여럿에게 열되, 속 이야기는 믿는 한두 사람에게 하세요. 그래야 호기심과 깊이가 서로를 갉아먹지 않습니다.",
        "출생 시간이 없어 달·상승궁·시주는 이 답에 쓰지 않았습니다. 세 관점을 엮은 상징적 해석이며, 앞으로의 일을 보장하지는 않습니다.",
      ].join("\n\n"),
      evidenceIds: ["saju:day-master", "astro:sun", "astro:mercury", "mbti:type"],
    },
    perspectives: [
      {
        system: "saju",
        claims: [
          { text: "모두를 비추려 하지 말고, 정한 한곳을 오래 밝히세요. 명리학에서 정화는 촛불이나 등불입니다. 작아 보여도 쉽게 꺼지지 않는 힘으로 읽습니다.", evidenceIds: ["saju:day-master"] },
          { text: "생각이 깊어질수록 결정할 날짜를 정해 두세요. 두드러진 수는 깊게 흐르는 기운이라, 불의 일간을 조심스럽게 만들 수 있습니다.", evidenceIds: ["saju:element"] },
          { text: "떠오르는 생각은 적어 두는 그릇을 만드세요. 월주 임술은 물과 마른 땅이 겹친 모습이라, 흘러가는 것을 담아 둘 때 쓸모가 생깁니다.", evidenceIds: ["saju:month"] },
          { text: "낮 12시를 가정하면, 병오 시주는 활기를 밖으로 드러내라는 쪽입니다. 실제 시간이 다르면 이 풀이는 맞지 않을 수 있습니다.", evidenceIds: ["saju:hour"] },
        ],
        limitations: ["학파에 따라 오행의 비중과 기둥을 읽는 방식이 다릅니다."],
        reflectionQuestion: "내가 온기를 건네는 순간은 언제인가요?",
      },
      {
        system: "astrology",
        claims: [
          { text: "겉만 보고 고르지 말고 속까지 확인한 뒤 마음을 주세요. 물의 고정 별자리인 전갈자리 태양은 한번 들어간 곳에 깊이 머뭅니다.", evidenceIds: ["astro:sun"] },
          { text: "궁금한 것은 끝까지 묻고, 확신이 서면 짧고 분명하게 말하세요. 전갈자리 수성의 방식입니다.", evidenceIds: ["astro:mercury"] },
          { text: "낮 12시를 가정하면, 양자리 달은 마음이 움직일 때 먼저 해 보라고 합니다. 달은 하루 안에도 별자리가 바뀔 수 있어 실제와 다를 수 있습니다.", evidenceIds: ["astro:moon"] },
          { text: "낮 12시를 가정하면, 물병자리 상승궁은 처음에는 한 걸음 떨어져 살피는 편이 어울립니다. 상승궁은 출생 시간에 가장 민감한 값입니다.", evidenceIds: ["astro:ascendant"] },
        ],
        limitations: ["일부 배치만 살펴본 것이며 각도(애스펙트) 등 차트 전체의 해석이 아닙니다."],
        reflectionQuestion: "오래 마음을 붙들고 있는 질문이 있나요?",
      },
      {
        system: "mbti",
        claims: [
          { text: "새 사람과 새 일에서 기운을 채우세요. ENFP의 E와 N은 바깥의 만남과 앞으로의 가능성에서 힘을 얻는 선호입니다.", evidenceIds: ["mbti:type"] },
          { text: "마음이 가는 일에는 먼저 뛰어들되, 무엇을 소중히 할지는 분명히 하세요. F와 P는 가치를 살피고 선택지를 열어 두는 선호입니다.", evidenceIds: ["mbti:type"] },
          { text: "새로 시작하기 전에 하던 것 하나를 끝내세요. 흥미가 흩어지고 마무리가 밀리는 것이 이 선호의 약한 고리입니다.", evidenceIds: ["mbti:type"] },
        ],
        limitations: ["직접 고른 선호 정보이며 성격이나 능력을 측정한 결과가 아닙니다."],
        reflectionQuestion: "이 설명 중 내 경험과 다른 부분은 무엇인가요?",
      },
    ],
    intersections: [
      {
        kind: "shared",
        theme: "겉 너머를 살피기",
        explanation: "남들이 지나치는 것을 당신은 한 번 더 들여다보세요. 거기에 답이 있는 쪽입니다. 정화의 불빛, 전갈자리 태양, ENFP의 N 선호가 모두 보이는 것 너머를 가리킵니다.",
        evidenceIds: ["saju:day-master", "astro:sun", "mbti:type"],
        reflectionQuestion: "남들이 지나친 것에서 무언가를 발견한 적이 있나요?",
      },
      {
        kind: "tension",
        theme: "깊이와 넓이",
        explanation: "넓게 둘러보는 때와 깊게 파는 때를 나눠 쓰세요. 전갈자리 태양은 하나를, ENFP 선호는 여러 가능성을 향해 서로 당깁니다.",
        evidenceIds: ["astro:sun", "mbti:type"],
        reflectionQuestion: "언제 한 가지에 머물고, 언제 새로운 것을 찾나요?",
      },
      {
        kind: "tension",
        theme: "조용한 불빛과 바깥의 활기",
        explanation: "여럿 속에서 충전했다면 조용히 정리할 시간도 꼭 남기세요. 정화는 한곳을 밝히는 상징이고 E 선호는 바깥에서 힘을 얻어, 둘이 엇갈립니다.",
        evidenceIds: ["saju:day-master", "mbti:type"],
        reflectionQuestion: "여럿이 있을 때와 둘이 있을 때의 나는 어떻게 다른가요?",
      },
      {
        kind: "insufficient",
        theme: "관계에서의 첫인상",
        explanation: "첫인상은 아직 말씀드리지 않겠습니다. 상승궁과 시주는 낮 12시를 가정한 값이라 답의 근거로 쓰지 않습니다.",
        evidenceIds: [],
        reflectionQuestion: "스스로 관찰한 나의 소통 방식은 어떤가요?",
      },
    ],
    topics: [
      { section: "The Self", text: "가까운 곳부터 밝히세요. 깊이 살피는 눈이 당신의 무기로 읽힙니다.", evidenceIds: ["saju:day-master", "astro:sun"], reflectionQuestion: "깊이 알고 싶은 나의 모습은 무엇인가요?" },
      { section: "The Shadow", text: "한 가지에 매달리거나 여러 갈래로 흩어질 때는, 내려놓을 것 하나를 먼저 정하세요.", evidenceIds: ["astro:sun", "mbti:type"], reflectionQuestion: "내려놓지 못하고 있는 생각이 있나요?" },
      { section: "The Heart", text: "온기는 말보다 관심 있는 질문으로 전하세요. 당신의 호기심이 다정함이 됩니다.", evidenceIds: ["saju:day-master", "mbti:type"], reflectionQuestion: "가까운 사람에게 어떻게 관심을 전하나요?" },
      { section: "The Path", text: "새것을 찾는 데서 멈추지 말고, 하나를 골라 남들보다 깊이 다루세요.", evidenceIds: ["astro:sun", "mbti:type"], reflectionQuestion: "몰입했던 일에는 어떤 공통점이 있나요?" },
      { section: "The Fortune", text: "돈은 마음이 진짜 가는 곳에 쓰임을 정해 둘 때 덜 새는 쪽입니다. 상징적 해석이며, 투자 판단의 근거가 아닙니다.", evidenceIds: ["saju:day-master"], reflectionQuestion: "나는 무엇에 쓰는 것을 아깝지 않게 여기나요?" },
    ],
    limitations: ["모든 내용은 화면 확인을 위해 지어낸 예시입니다.", "출생 시간이 없어 일부 값은 낮 12시를 가정했습니다."],
    yearAhead: {
      year: 2027,
      themes: [
        { text: "2027년에는 곁에 둔 관심사 가운데 하나를 골라 또렷하게 밝히세요.", evidenceIds: ["saju:day-master"] },
        { text: "넓히기보다 깊이 들어가는 해로 삼기를 권합니다. 한 가지를 끝까지 파 보세요.", evidenceIds: ["astro:sun"] },
      ],
    },
  },
};
