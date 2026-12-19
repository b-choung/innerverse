import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 에이전트 지침은 CLAUDE.md에서 관리한다. Next의 AGENTS.md 자동 생성을 끈다.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
