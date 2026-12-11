import { useMemo } from 'react';

/**
 * Subtle ambient neural particle grid behind sections.
 */
export default function ParticleBackground() {
  const particles = useMemo(
    () =>
      Array.from({ length: 24 }, (_, idx) => ({
        id: idx,
        left: `${(idx * 37 + 11) % 98}%`,
        top: `${(idx * 53 + 7) % 95}%`,
        size: (idx % 3) + 2,
        delay: `${(idx % 6) * 0.7}s`,
        duration: `${4 + (idx % 5)}s`,
        color: idx % 2 === 0 ? 'bg-cyan-400/25' : 'bg-violet-400/25',
      })),
    []
  );

  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      aria-hidden="true"
    >
      {particles.map((p) => (
        <span
          key={p.id}
          className={`absolute rounded-full ${p.color} animate-pulse`}
          style={{
            left: p.left,
            top: p.top,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDelay: p.delay,
            animationDuration: p.duration,
          }}
        />
      ))}
    </div>
  );
}
