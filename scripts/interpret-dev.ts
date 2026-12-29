// 개발 전용: 가상 프로필 하나로 해석 입력을 만들고, --confirm이 있을 때만 Claude API를 한 번 호출한다. 공개 endpoint가 아니다.
//   pnpm interpret:dev                      # 드라이런(네트워크·API 키 불필요): 입력 크기와 예상 최대 비용만 출력
//   node --env-file=.env.local scripts/interpret-dev.ts --profile 정확한시간 --condition B --confirm
// 키는 환경 변수 ANTHROPIC_API_KEY로만 읽는다. 결과는 .local/interpretation/에만 저장하며 Git에 포함되지 않는다.
// 요청 전문, 출생 정보, 키는 출력·저장하지 않는다. 자동 재시도와 모델 전환은 없다.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { POC_PROFILES, pocPayload } from "../src/fixtures/knowledge/profiles.ts";
import { callInterpretation, estimateRun, FIRST_CALL_CONFIG, MissingApiKeyError, settingsFingerprint } from "../src/features/interpretation/api.ts";
import { buildConditions } from "../src/features/interpretation/input.ts";
import { buildRequest } from "../src/features/interpretation/prompt.ts";
import { selectKnowledge, validateKnowledgeBase } from "../src/features/knowledge/load.ts";
import { POC_BASE } from "../src/features/knowledge/poc-content.ts";

if (process.env.NODE_ENV === "production") {
  console.error("개발 전용 스크립트입니다. production에서는 실행하지 않습니다.");
  process.exit(1);
}
const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};
const profile = arg("profile", "정확한시간") as keyof typeof POC_PROFILES;
const condition = arg("condition", "B");
if (!(profile in POC_PROFILES) || !["A", "B", "C"].includes(condition)) {
  console.error(`프로필(${Object.keys(POC_PROFILES).join(", ")})과 조건(A, B, C)을 확인하세요.`);
  process.exit(1);
}
// 개발용 draft 자료는 dev 모드로 직접 고른다. 이 경로는 사용자 요청에서 접근할 수 없다.
const { A, B, C, selection } = buildConditions(pocPayload(profile), selectKnowledge(validateKnowledgeBase(POC_BASE), "dev"));
const input = { A, B, C }[condition as "A" | "B" | "C"];
const request = buildRequest(input);
const plan = estimateRun(request, FIRST_CALL_CONFIG);
// 비교 기록용: 이 조건에서 실제로 보낸 Knowledge와 B(전체 조회) 대비 빠진 것. C의 omitted는 예산 선택이 남긴 제외 이유다.
const sentIds = (input.knowledge?.items ?? []).map((i) => i.id);
const allIds = (B.knowledge?.items ?? []).map((i) => i.id);
const knowledge = { sentCount: sentIds.length, sentIds, excludedFromAll: allIds.filter((id) => !sentIds.includes(id)), omitted: condition === "C" ? selection.omitted : [] };
const git = (...a: string[]) => execFileSync("git", a, { encoding: "utf8" }).trim();
console.log(`프로필 ${profile} / 조건 ${condition} / 모델 ${FIRST_CALL_CONFIG.model} / max_tokens ${FIRST_CALL_CONFIG.maxTokens} / effort ${FIRST_CALL_CONFIG.effort}`);
console.log(`추정 입력 ${plan.estimatedInputTokens} 토큰(가정값), 예상 최대 비용 $${plan.maxCost.usd.toFixed(4)} (${plan.maxCost.basis})`);
console.log(`Knowledge ${knowledge.sentCount}개 전송(전체 조회 ${allIds.length}개) / 요청 설정 지문 ${settingsFingerprint(request, FIRST_CALL_CONFIG)}`);
if (!process.argv.includes("--confirm")) {
  console.log("드라이런입니다. 실제 호출은 --confirm이 있을 때만 한 번 합니다.");
  process.exit(0);
}
try {
  const context = { runAtUtc: new Date().toISOString(), gitHead: git("rev-parse", "HEAD"), workingTree: git("status", "--porcelain") === "" ? "clean" : "dirty", knowledge }; // 호출 직전 값. .local/은 gitignore라 결과 파일이 dirty를 만들지 않는다
  const { record, report, rawText } = await callInterpretation({ profile, condition, input, request, apiKey: process.env.ANTHROPIC_API_KEY });
  mkdirSync(".local/interpretation", { recursive: true });
  const path = `.local/interpretation/${new Date().toISOString().replace(/[:.]/g, "-")}-${profile}-${condition}.json`;
  writeFileSync(path, JSON.stringify({ context, record, report, rawText }, null, 2));
  console.log(`결과: ${record.outcome} / stop ${record.stopReason} / 실제 사용량 ${JSON.stringify(record.usage)} / ${record.latencyMs}ms / $${record.cost?.usd.toFixed(4) ?? "-"}`);
  console.log(`저장: ${path}`);
} catch (e) {
  console.error(e instanceof MissingApiKeyError ? e.message : `호출 실패: ${e instanceof Error ? e.message : "알 수 없는 오류"}`);
  process.exit(1);
}
