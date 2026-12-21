// 출생 정보의 선택 저장(docs/ARCHITECTURE.md '저장'). 사용자가 켰을 때만 이 브라우저의 localStorage에 둔다.
// 리포트는 입력으로 다시 계산할 수 있으므로 저장하지 않는다.
import type { BirthInput } from "../../lib/domain/types.ts";
import { resolveBirth } from "./resolve-birth.ts";

export const STORAGE_KEY = "innerverse:birth";
export const SCHEMA_VERSION = 1;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

// 접근 자체가 막힌 브라우저(저장 차단, 시크릿 모드 일부)에서는 undefined.
function browserStore(): Store | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function clearBirth(store: Store | undefined = browserStore()): boolean {
  try {
    store?.removeItem(STORAGE_KEY);
    return store !== undefined;
  } catch {
    return false;
  }
}

export function saveBirth(input: BirthInput, store: Store | undefined = browserStore()): boolean {
  try {
    store?.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: SCHEMA_VERSION, input }));
    return store !== undefined;
  } catch {
    return false;
  }
}

// 읽을 수 없거나 버전·내용이 맞지 않으면 지우고 null.
export function loadBirth(store: Store | undefined = browserStore()): BirthInput | null {
  try {
    const raw = store?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { schemaVersion?: unknown; input?: BirthInput };
    if (saved.schemaVersion === SCHEMA_VERSION && saved.input && resolveBirth(saved.input).ok) return saved.input;
  } catch {
    // 아래에서 지운다.
  }
  clearBirth(store);
  return null;
}
