/**
 * Le corps d'un grand mot.
 *
 * Une affiche imprime chaque mot aussi gros que la feuille le permet. Un
 * corps fixe ne le permet pas : « Règles » tient à 74 px sur 390 points,
 * « Préparatifs » non, et le même mot anglais en demande un troisième. On
 * mesure donc le mot — les chasses de la Bodoni Moda 900, telles que
 * `scripts/polices.py` la fabrique — et l'on prend le plus grand corps où le
 * plus long mot tient dans la colonne, sans dépasser `max`.
 *
 * Le retour à la ligne se fait aux espaces : c'est le plus long MOT qui
 * compte, jamais la phrase.
 */

// En centièmes de corps.
const CHASSES: Record<string, number> = {
  a: 64, b: 67, c: 54, d: 67, e: 54, f: 42, g: 68, h: 66, i: 35, j: 36, k: 69, l: 39, m: 92, n: 66, o: 57, p: 67, q: 67, r: 55, s: 46,
  t: 40, u: 66, v: 60, w: 89, x: 59, y: 66, z: 50, A: 83, B: 76, C: 73, D: 81, E: 67, F: 64, G: 80, H: 85, I: 47, J: 64, K: 85, L: 66,
  M: 95, N: 79, O: 80, P: 73, Q: 80, R: 79, S: 63, T: 72, U: 75, V: 83, W: 123, X: 85, Y: 76, Z: 67, 'œ': 87, 'æ': 87,
  "'": 32, '’': 33, '-': 36, '‐': 36, '?': 62, '!': 44, ',': 34, '.': 32, ':': 32, ' ': 25, '\u202f': 13, '\u00a0': 25,
}
const NOMBRE = 66
/** Le resserrement des titres (`.titre-page`, `.action-mot`), en em. */
export const SERRE = -0.045

const nue = (c: string) => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** La largeur d'un mot, en em, une fois resserré. */
export function largeurDuMot(mot: string): number {
  return [...mot].reduce((s, c) => s + (CHASSES[nue(c)] ?? CHASSES[c] ?? NOMBRE) / 100 + SERRE, 0)
}

/** Le plus long mot : on coupe aux espaces ordinaires et après un trait d'union. */
export function plusLongMot(texte: string): number {
  return Math.max(0.5, ...texte.split(/ |(?<=[-‐])/).map(largeurDuMot))
}

/**
 * Le corps, en CSS. `part` : ce que le mot peut prendre de la colonne —
 * moins de 1 quand une note ou une gravure tient à côté.
 * `ligne` : la phrase entière doit tenir sur une ligne.
 */
export function corpsDuTitre(texte: string, max: number, { part = 1, ligne = false } = {}): string {
  const em = ligne ? largeurDuMot(texte) : plusLongMot(texte)
  // Le téléphone en grande largeur (tablette) s'arrête à la colonne du jeu.
  return `min(${max}px, calc((min(100vw, 620px) - 2 * var(--marge)) * ${(part / em).toFixed(3)}))`
}

/** La plus étroite des colonnes où la phrase tient en `n` lignes, en em. */
function largeurEnLignes(mots: string[], n: number): number {
  const tout = largeurDuMot(mots.join(' '))
  if (n <= 1 || mots.length < 2) return tout
  return Math.min(tout, ...mots.slice(1).map((_, i) =>
    Math.max(largeurDuMot(mots.slice(0, i + 1).join(' ')), largeurEnLignes(mots.slice(i + 1), n - 1))))
}

/**
 * Le corps d'une consigne : tout ce qu'on demande est en gras, et « Un verbe
 * conjugué qui agit sur quelque chose » n'est plus un grand mot. Deux lignes
 * si elles restent grandes (un dixième de la colonne), trois sinon ; clavier
 * ouvert, une puis deux, d'un cran plus petit.
 */
export function corpsDeConsigne(texte: string, { part = 0.9, serre = false } = {}): string {
  const mots = texte.split(' ')
  const assez = part / (serre ? 0.088 : 0.108)
  const n = serre ? 1 : 2
  const tient = largeurEnLignes(mots, n) <= assez
  const em = largeurEnLignes(mots, tient ? n : n + 1)
  return `min(${serre ? (tient ? 40 : 30) : 58}px, calc((min(100vw, 620px) - 2 * var(--marge)) * ${(part / Math.max(0.5, em)).toFixed(3)}))`
}

/** Le plus grand corps, en CSS, où le titre tient sur deux lignes. */
export function corpsSurDeuxLignes(texte: string, max: number): string {
  const mots = texte.split(' ')
  const coupes = mots.map((_, i) => Math.max(largeurDuMot(mots.slice(0, i).join(' ')), largeurDuMot(mots.slice(i).join(' '))))
  return `min(${max}px, calc((min(100vw, 620px) - 2 * var(--marge)) / ${(Math.min(...coupes) * 1.015).toFixed(3)}))`
}
