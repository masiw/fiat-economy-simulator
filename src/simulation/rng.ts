/**
 * Mulberry32 — a fast, seedable 32-bit PRNG. Returns values in [0, 1).
 * Use this via `EconomyConfig.rng` to make simulation runs fully
 * reproducible.
 *
 * Usage:
 *   const rng = createSeededRng(42);
 *   new Economy({ rng });
 */
export function createSeededRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
