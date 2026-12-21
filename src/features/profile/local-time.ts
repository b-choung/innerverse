// 출생지의 벽시계 시각(IANA 시간대)을 UTC 순간으로 바꾼다. 과거 표준시·서머타임은 Intl의 tzdata를 따른다.

export function isTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

// utc 순간의 벽시계 시각을 UTC인 것처럼 표현한 ms.
export function wallClock(timeZone: string, utc: number): number {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
  });
  const p = Object.fromEntries(format.formatToParts(utc).map((part) => [part.type, Number(part.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

// 전환 직전의 UTC 차이를 적용한다. 서머타임 시작으로 건너뛴 시각을 계산할 때 쓴다.
export function utcBeforeTransition(timeZone: string, wall: number): number {
  return wall - (wallClock(timeZone, wall - 864e5) - (wall - 864e5));
}

// 결과가 없으면 존재하지 않는 시각, 둘이면 서머타임 종료로 두 번 지나간 시각(앞의 것이 먼저).
export function utcCandidates(timeZone: string, wall: number): number[] {
  const offsets = [-864e5, 864e5].map((shift) => wallClock(timeZone, wall + shift) - (wall + shift));
  return [...new Set(offsets.map((offset) => wall - offset))]
    .filter((utc) => wallClock(timeZone, utc) === wall)
    .sort((a, b) => a - b);
}

// utc가 속한 출생지 날짜의 첫 순간과 마지막 순간. 출생 시간을 모를 때 달라지는 값을 가려낸다.
export function dayRange(timeZone: string, utc: number): [number, number] {
  const date = new Date(wallClock(timeZone, utc)).toISOString().slice(0, 10);
  const at = (time: string) => Date.parse(`${date}T${time}:00Z`);
  const start = utcCandidates(timeZone, at("00:00"))[0] ?? utcBeforeTransition(timeZone, at("00:00"));
  const end = utcCandidates(timeZone, at("23:59")).at(-1) ?? utcBeforeTransition(timeZone, at("23:59"));
  return [start, end];
}
