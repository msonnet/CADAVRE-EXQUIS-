// ════════════════════════════════════════════════
// PRNG mulberry32 — pseudo-aléatoire déterministe par seed
// ════════════════════════════════════════════════

/** Renvoie une fonction qui produit des nombres entre 0 et 1, déterministe. */
export function mulberry32(seed: number): () => number {
  return function () {
    let t = (seed += 0x6D2B79F5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Pioche un élément aléatoire. */
export function pickOne<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)]
}
