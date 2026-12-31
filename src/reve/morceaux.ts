/**
 * Les morceaux du cadavre — une tête, un corps, des jambes.
 *
 * L'accueil porte un vrai cadavre exquis : trois gravures d'inconnus, qui ne
 * se connaissaient pas, collées bout à bout sur une feuille pliée — comme les
 * collages de 1938. Chaque tirage d'ambiance en compose un autre.
 *
 * Chaque morceau dit sa largeur (sur un écran de 390) et par où il s'attache :
 * `haut` et `bas`, en fractions de l'image. Le corps vient sous la tête, les
 * jambes sous le corps, et l'ordre des calques est celui des maquettes : le
 * corps mord sur la tête, les jambes passent devant le corps.
 *
 * Les planches : `resources/gravures/SOURCES.md` (domaine public). Découpées
 * par `scripts/gravures.py`.
 */

export interface Morceau {
  id: string
  /** Largeur et hauteur du fichier, pour réserver la place. */
  w: number
  h: number
  /** Largeur à l'écran, sur 390 points. */
  large: number
  haut: [number, number]
  bas: [number, number]
  /** Un corps étroit : la tête s'arrête net au pli, comme une bande coupée. */
  etroit?: true
}

export const TETES: Morceau[] = [
  { id: 'tete-poisson', w: 700, h: 619, large: 222, haut: [0.5, 0], bas: [0.52, 0.78] },
  { id: 'tete-dodo', w: 620, h: 717, large: 206, haut: [0.6, 0], bas: [0.58, 0.74] },
  { id: 'tete-cloche', w: 640, h: 405, large: 214, haut: [0.5, 0], bas: [0.5, 0.94] },
]

export const CORPS: Morceau[] = [
  { id: 'corps-reveil', w: 700, h: 741, large: 176, haut: [0.5, 0.02], bas: [0.44, 0.93] },
  { id: 'corps-scarabee', w: 560, h: 1100, large: 172, haut: [0.42, 0.17], bas: [0.44, 0.66], etroit: true },
]

export const JAMBES: Morceau[] = [
  { id: 'jambes-ecorche', w: 560, h: 874, large: 172, haut: [0.72, 0.02], bas: [0.5, 1] },
  { id: 'jambes-homard', w: 620, h: 1150, large: 168, haut: [0.34, 0.02], bas: [0.5, 1] },
]

export interface Cadavre { tete: Morceau; corps: Morceau; jambes: Morceau }

const prendre = <T,>(liste: T[], tirage: number): T => liste[Math.min(liste.length - 1, Math.floor(tirage * liste.length))]

/** Trois nombres de [0, 1[ pris dans le flot de la graine : un cadavre. */
export function cadavreDuTirage(a: number, b: number, c: number): Cadavre {
  return { tete: prendre(TETES, a), corps: prendre(CORPS, b), jambes: prendre(JAMBES, c) }
}

/**
 * Le cadavre imprimé avec un poème. Il se tire de son identifiant : le poème
 * garde le même partout — à la fin de la partie, au recueil, à la galerie.
 */
export function cadavreDuPoeme(id: string): Cadavre {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  const n = (h ^ (h >>> 13)) >>> 0
  return cadavreDuTirage((n % 3) / 3, (Math.floor(n / 3) % 2) / 2, (Math.floor(n / 6) % 2) / 2)
}

export const cleDuCadavre = (c: Cadavre) => `${c.tete.id}|${c.corps.id}|${c.jambes.id}`

export const gravure = (id: string) => `${import.meta.env.BASE_URL}gravures/${id}.webp`

export interface Pose { m: Morceau; x: number; y: number; l: number; h: number }

/** Chaque morceau accroché au précédent. `x` et `y` partent du cou, au milieu. */
export function poserCadavre(c: Cadavre): { tete: Pose; corps: Pose; jambes: Pose; cou: number; hanches: number } {
  const l = (m: Morceau) => ({ l: m.large, h: (m.large * m.h) / m.w })
  const t = l(c.tete), b = l(c.corps), j = l(c.jambes)
  const cou = t.h * c.tete.bas[1]
  const corps = { m: c.corps, ...b, x: -b.l * c.corps.haut[0], y: cou - b.h * c.corps.haut[1] }
  const hx = corps.x + b.l * c.corps.bas[0], hanches = corps.y + b.h * c.corps.bas[1]
  return {
    tete: { m: c.tete, ...t, x: -t.l * c.tete.bas[0], y: 0 },
    corps,
    jambes: { m: c.jambes, ...j, x: hx - j.l * c.jambes.haut[0], y: hanches - j.h * c.jambes.haut[1] },
    cou, hanches,
  }
}
