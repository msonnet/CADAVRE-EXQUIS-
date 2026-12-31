import type React from 'react'
import { poserCadavre, type Cadavre } from '../reve/morceaux'

/**
 * Le poème composé en affiche.
 *
 * Le cadavre exquis est écrit par plusieurs mains qui ne se voient pas : ses
 * morceaux n'ont aucune raison de se ressembler. Chacun reçoit donc une autre
 * lettre — la Bodoni grasse, l'étroite des affiches, l'italique — et le corps
 * que sa longueur lui permet, comme les « Mots en liberté » et les poèmes de
 * Tzara dont vient la direction (`docs/direction-artistique.md`).
 *
 * Deux compositions :
 *   — `grand` : une phrase de quelques morceaux courts. Chaque morceau tient
 *     une bande de la feuille, et laisse la droite au cadavre gravé.
 *   — `vers` : des vers entiers. Ils prennent la largeur ; la suite d'un vers
 *     trop long rentre d'un cran, on voit où il a commencé.
 *
 * Tout est mesuré : le plus long mot tient toujours dans la colonne. Les
 * corps sont en `cqw`, la largeur de la feuille et non celle de l'écran.
 */

export type Lettre = 'bodoni' | 'gothique' | 'italique'

// En centièmes de corps, d'après les fontes de `scripts/polices.py`.
const CHASSES: Record<Lettre, { c: Record<string, number>; serre: number; defaut: number }> = {
  bodoni: {
    serre: -0.045, defaut: 66,
    c: { a: 64, b: 67, c: 54, d: 67, e: 54, f: 42, g: 68, h: 66, i: 35, j: 36, k: 69, l: 39, m: 92, n: 66, o: 57, p: 67, q: 67, r: 55, s: 46, t: 40, u: 66, v: 60, w: 89, x: 59, y: 66, z: 50, "'": 33, '’': 33, '-': 36, œ: 87 },
  },
  italique: {
    serre: -0.045, defaut: 62,
    c: { a: 59, b: 54, c: 52, d: 61, e: 53, f: 46, g: 64, h: 62, i: 35, j: 33, k: 58, l: 32, m: 85, n: 60, o: 56, p: 57, q: 55, r: 50, s: 49, t: 37, u: 60, v: 58, w: 85, x: 61, y: 68, z: 51, "'": 36, '’': 36, '-': 36, œ: 83 },
  },
  gothique: {
    serre: -0.005, defaut: 42,
    c: { a: 39, b: 37, c: 36, d: 39, e: 37, f: 29, g: 42, h: 38, i: 20, j: 21, k: 37, l: 20, m: 57, n: 38, o: 36, p: 37, q: 37, r: 29, s: 37, t: 28, u: 38, v: 36, w: 53, x: 37, y: 37, z: 36, "'": 18, '’': 18, '-': 26, œ: 57 },
  },
}

const FACES: Record<Lettre, React.CSSProperties> = {
  bodoni: { fontFamily: "'Bodoni Moda', serif", fontWeight: 900, fontStyle: 'normal', letterSpacing: '-0.045em', lineHeight: 0.94 },
  italique: { fontFamily: "'Bodoni Moda', serif", fontWeight: 800, fontStyle: 'italic', letterSpacing: '-0.045em', lineHeight: 0.98 },
  gothique: { fontFamily: "'League Gothic', sans-serif", fontWeight: 400, fontStyle: 'normal', letterSpacing: '-0.005em', lineHeight: 1 },
}

function largeurEn(mot: string, lettre: Lettre): number {
  const { c, serre, defaut } = CHASSES[lettre]
  return [...mot].reduce((s, l) => {
    const nue = l.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    return s + (c[nue] ?? c[l] ?? defaut) / 100 + serre
  }, 0)
}

const motsDe = (texte: string) => texte.trim().split(/\s+/)

/** Le plus long mot d'un morceau, en em de sa lettre. */
export const plusLongMotEn = (texte: string, lettre: Lettre): number =>
  Math.max(0.6, ...motsDe(texte).map(m => largeurEn(m, lettre)))

/** Le morceau d'un tenant, espaces comprises. */
const ligneEn = (texte: string, lettre: Lettre): number =>
  motsDe(texte).reduce((s, m) => s + largeurEn(m, lettre), 0) + (motsDe(texte).length - 1) * 0.24

const SUITE: Lettre[] = ['bodoni', 'gothique', 'italique', 'gothique']

export type Composition = 'grand' | 'vers'

/** Une phrase en morceaux courts se compose en grand ; le reste, en vers. */
export function compositionDe(lignes: string[]): Composition {
  return lignes.length > 1 && lignes.length <= 6 && lignes.every(l => l.trim().length <= 26) ? 'grand' : 'vers'
}

export interface VersCompose { lettre: Lettre; style: React.CSSProperties }

/** La lettre du morceau de rang `i`. */
export const lettreDe = (i: number): Lettre => SUITE[i % SUITE.length]

/** Le corps qu'on voudrait à un morceau, sur une feuille de 390 points. */
export function corpsVoulu(ligne: string, lettre: Lettre, grand: boolean, total: number): number {
  const n = ligne.trim().length
  // Quatre vers tiennent l'écran à eux seuls ; douze doivent s'y ranger.
  const ampleur = grand ? 1 : total <= 4 ? 1.3 : total <= 6 ? 1.14 : 1
  return (grand
    ? n <= 9 ? 74 : n <= 14 ? 66 : n <= 20 ? 52 : 42
    : n <= 18 ? 44 : n <= 30 ? 35 : n <= 46 ? 29 : 25) * (lettre === 'gothique' ? 0.86 : 1) * ampleur
}

/** L'axe du cadavre, à droite de la feuille ; son unité, et la marge du texte (en centièmes de la largeur). */
export const CADAVRE_DROITE = 22
const UNITE = 0.2205
const MARGE_TEXTE = 4.6

/**
 * Ce que le cadavre gravé laisse libre à gauche, en regard du morceau `i` sur
 * `n`. Un mot peut effleurer la gravure, pas s'y perdre : encre sur encre, la
 * queue du dodo mangeait le dernier « s » de « vernis ».
 */
export function placeLibre(c: Cadavre, i: number, n: number): number {
  const p = poserCadavre(c)
  // La feuille compte 620 unités de haut (`Tranche`, dans `PoemeDevoile`).
  const haut = (i * 620) / n + 12, bas = ((i + 1) * 620) / n - 12
  const gauche = Math.max(0, ...[
    { x: p.tete.x, de: p.tete.y, a: p.tete.y + p.tete.h },
    { x: p.corps.x, de: p.corps.y, a: p.corps.y + p.corps.h },
    // Les jambes s'écartent en descendant : le haut des cuisses ne gêne pas.
    { x: p.jambes.x, de: p.jambes.y + p.jambes.h * 0.45, a: p.jambes.y + p.jambes.h },
  ].filter(m => m.de < bas && m.a > haut).map(m => -m.x))
  return (100 - CADAVRE_DROITE - gauche * UNITE - MARGE_TEXTE + 2) / 100
}

/**
 * `part` : ce qu'un morceau peut prendre de la largeur de la feuille — moins
 * quand le cadavre gravé tient la droite.
 */
export function composerAffiche(lignes: string[], { composition = compositionDe(lignes), part = 0.9 }: { composition?: Composition; part?: number | ((i: number) => number) } = {}): VersCompose[] {
  const grand = composition === 'grand'
  return lignes.map((ligne, i) => {
    const lettre = lettreDe(i)
    const max = corpsVoulu(ligne, lettre, grand, lignes.length)
    const libre = 100 * (typeof part === 'function' ? part(i) : part)
    // Un morceau qui tient d'un tenant au prix d'un corps à peine plus petit
    // y tient ; sinon il va à la ligne, au corps que permet son plus long mot.
    const entier = libre / ligneEn(ligne, lettre)
    const largeur = grand && entier >= (0.78 * max) / 3.9 ? entier : libre / plusLongMotEn(ligne, lettre)
    // Le corps est pensé pour une feuille de 390 points : il suit sa largeur.
    const corps = `min(${max.toFixed(0)}px, ${Math.min(largeur, max / 3.9).toFixed(2)}cqw)`
    return {
      lettre,
      style: {
        ...FACES[lettre], fontSize: corps, minHeight: 0,
        ...(grand ? { paddingLeft: 0, textIndent: 0, maxWidth: `${(libre + 1).toFixed(1)}cqw` } : { paddingLeft: '0.7em', textIndent: '-0.7em', marginBottom: 9 }),
      },
    }
  })
}

/** La capitale du premier mot : un poème commence. */
export function enCapitale(texte: string): string {
  const t = texte.trim()
  const i = t.search(/[\p{L}\p{N}]/u)
  return i < 0 ? t : t.slice(0, i) + t.charAt(i).toLocaleUpperCase() + t.slice(i + 1)
}
