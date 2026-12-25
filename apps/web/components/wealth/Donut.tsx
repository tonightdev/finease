export interface Slice {
  key: string;
  label: string;
  value: number;
  color: string;
}

const SIZE = 112;
const WIDTH = 16;
const RADIUS = (SIZE - WIDTH) / 2;
const LENGTH = 2 * Math.PI * RADIUS;
const GAP = 3;

/** Parts of a whole. The figures stand next to it, so it needs no labels. */
export function Donut({
  slices,
  label,
  children,
}: {
  slices: Slice[];
  label: string;
  children?: React.ReactNode;
}) {
  const shown = slices.filter((s) => s.value > 0);
  const total = shown.reduce((sum, s) => sum + s.value, 0);
  const gap = shown.length > 1 ? GAP : 0;
  const arcs = shown.map((s, i) => {
    const before = shown.slice(0, i).reduce((sum, x) => sum + x.value, 0);
    return {
      ...s,
      start: (before / total) * LENGTH,
      length: Math.max(1.5, (s.value / total) * LENGTH - gap),
    };
  });
  return (
    <div className="relative size-28 shrink-0 max-[359px]:size-20">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="turn-in size-full -rotate-90"
        role="img"
        aria-label={label}
      >
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke={total > 0 ? "transparent" : "var(--chart-grid)"}
          strokeWidth={WIDTH}
        />
        {arcs.map((a) => (
          <circle
            key={a.key}
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke={a.color}
            strokeWidth={WIDTH}
            strokeDasharray={`${a.length} ${LENGTH - a.length}`}
            strokeDashoffset={-a.start}
          >
            <title>{`${a.label}: ${Math.round((a.value / total) * 100)}%`}</title>
          </circle>
        ))}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  );
}
