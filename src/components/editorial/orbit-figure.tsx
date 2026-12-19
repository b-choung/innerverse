// 장식용 선화. 계산 결과가 아니므로 gold를 쓰고 접근성 트리에서 숨긴다.
const STARS = [
  [200, 74],
  [91, 263],
  [309, 263],
  [52, 96],
  [356, 148],
  [236, 372],
];

export function OrbitFigure({ className }: { className?: string }) {
  return (
    <figure className={className}>
      <svg aria-hidden="true" viewBox="0 0 400 400" className="h-auto w-full text-gold" fill="none" stroke="currentColor">
        <circle cx="200" cy="200" r="188" />
        <circle cx="200" cy="200" r="180" strokeDasharray="1 8" strokeWidth="6" />
        <ellipse cx="200" cy="200" rx="188" ry="68" transform="rotate(-24 200 200)" />
        <circle cx="200" cy="160" r="86" />
        <circle cx="165" cy="220" r="86" />
        <circle cx="235" cy="220" r="86" />
        <path d="M200 12v376M12 200h376" strokeDasharray="2 6" />
        {STARS.map(([x, y]) => (
          <path key={`${x}-${y}`} d={`M${x} ${y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z`} fill="currentColor" stroke="none" />
        ))}
      </svg>
      <figcaption className="mt-3 text-center text-caption text-muted-foreground">
        세 관점의 교차를 표현한 장식 도형이며, 출생 차트가 아닙니다.
      </figcaption>
    </figure>
  );
}
