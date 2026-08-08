const CONFETTI_COLORS = [
  "var(--color-brand-500)",
  "var(--color-success-500)",
  "var(--color-warning-500)",
  "var(--color-info-500)",
];

const PIECE_COUNT = 28;

/** Deterministic pseudo-random in [0, 1), seeded by index — keeps the component a
 * pure function of its props (no Math.random / state / effect needed for a purely
 * decorative confetti pattern). */
function seeded(i: number) {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

const PIECES = Array.from({ length: PIECE_COUNT }, (_, i) => ({
  id: i,
  left: Math.round(seeded(i) * 100),
  delay: Math.round(seeded(i + 100) * 200),
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  size: 6 + Math.round(seeded(i + 200) * 5),
}));

interface CelebrationProps {
  title: string;
  amount: string;
}

/** A short confetti burst behind a payout panel. Only mount this when a payout has
 * genuinely been confirmed onchain — never speculatively. */
export function Celebration({ title, amount }: CelebrationProps) {
  return (
    <div className="relative flex flex-col items-center overflow-hidden rounded-2xl border border-success-100 bg-success-50 px-8 py-10">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {PIECES.map((p) => (
          <span
            key={p.id}
            className="absolute top-0 block rounded-sm"
            style={{
              left: `${p.left}%`,
              width: p.size,
              height: p.size * 0.4,
              backgroundColor: p.color,
              animation: `confetti-fall 1.1s ease-in ${p.delay}ms both`,
            }}
          />
        ))}
      </div>
      <div className="relative z-10 flex flex-col items-center" style={{ animation: "pop-in 320ms ease-out both" }}>
        <span className="text-5xl" aria-hidden="true">
          🏆
        </span>
        <p className="mt-3 text-h3 font-extrabold text-success-800">{title}</p>
        <p className="mt-1 text-display font-black text-success-700">+{amount} MON</p>
      </div>
    </div>
  );
}
