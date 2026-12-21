import assert from "node:assert/strict";
import { test } from "node:test";
import type { BirthInput } from "../../lib/domain/types.ts";
import { clearBirth, loadBirth, saveBirth, STORAGE_KEY } from "./storage.ts";

const input: BirthInput = {
  date: "1994-05-17", calendar: "solar", time: null, timePrecision: "unknown",
  place: { label: "서울특별시", latitude: 37.58, longitude: 127, timezone: "Asia/Seoul" }, mbti: "INFJ",
};
const memory = () => {
  const map = new Map<string, string>();
  return { map, getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
};

test("저장한 입력을 그대로 불러오고, 지우면 남지 않는다", () => {
  const store = memory();
  assert.equal(loadBirth(store), null);
  assert.ok(saveBirth(input, store));
  assert.deepEqual(loadBirth(store), input);
  assert.ok(clearBirth(store));
  assert.equal(store.map.size, 0);
  assert.equal(loadBirth(store), null);
});

test("깨졌거나 버전이 다르거나 검증에 실패한 값은 지우고 무시한다", () => {
  for (const raw of ["{", "null", JSON.stringify({ schemaVersion: 2, input }), JSON.stringify({ schemaVersion: 1, input: { ...input, mbti: "XXXX" } })]) {
    const store = memory();
    store.setItem(STORAGE_KEY, raw);
    assert.equal(loadBirth(store), null, raw);
    assert.equal(store.map.size, 0, raw);
  }
});

test("저장소를 쓸 수 없으면 실패를 알린다", () => {
  const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("full"); }, removeItem: () => { throw new Error("blocked"); } };
  assert.equal(saveBirth(input, broken), false);
  assert.equal(loadBirth(broken), null);
  assert.equal(clearBirth(broken), false);
  assert.equal(saveBirth(input, undefined), false);
});
