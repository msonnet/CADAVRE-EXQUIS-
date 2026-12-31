/**
 * Les papiers du jeu — « L'affiche », 31 décembre 2026.
 *
 * Un papier de couleur, et UNE encre. C'est ce que l'auteur a retenu sur les
 * planches (`scripts/temoins/affiches/`) : l'orange de *La Révolution
 * surréaliste* n° 1, ses papillons roses, les aplats violents des affiches de
 * Cieślewicz. Il n'y a donc plus d'accent, ni de second, ni de halo : ce qui
 * compte est plus GRAND, ou imprimé en négatif (encre pleine, lettres couleur
 * du papier). Une seconde couleur ferait un site.
 *
 * Chaque ambiance est tirée au sort pour la journée. Trois sont de nuit : le
 * papier y est sombre et l'encre crème.
 */

export type AmbianceKey = 'minuit' | 'encre' | 'brique' | 'orange' | 'ocre' | 'rose' | 'celadon'

export interface Papier {
  id: AmbianceKey
  /** Le nom qu'on lit aux Réglages. */
  name: string
  nameEn: string
  bg: string
  ink: string
}

const NOIR = '#0b0a08'
const CREME = '#f0e4cc'

export const AMBIANCES: Record<AmbianceKey, Papier> = {
  // ── de nuit ──
  minuit:  { id: 'minuit',  name: 'Bleu minuit',    nameEn: 'Midnight blue', bg: '#141640', ink: CREME },
  encre:   { id: 'encre',   name: 'Encre noire',    nameEn: 'Black ink',     bg: '#0e0c0a', ink: CREME },
  brique:  { id: 'brique',  name: 'Rouge brique',   nameEn: 'Brick red',     bg: '#a92a18', ink: '#f8ecd6' },
  // ── de jour ──
  orange:  { id: 'orange',  name: 'Papier orange',  nameEn: 'Orange paper',  bg: '#e8602c', ink: NOIR },
  ocre:    { id: 'ocre',    name: 'Ocre jaune',     nameEn: 'Yellow ochre',  bg: '#e2b13c', ink: NOIR },
  rose:    { id: 'rose',    name: 'Rose buvard',    nameEn: 'Blotter pink',  bg: '#e88f9d', ink: NOIR },
  celadon: { id: 'celadon', name: 'Vert céladon',   nameEn: 'Celadon green', bg: '#9fb98a', ink: NOIR },
}

export const AMBIANCE_POOL: AmbianceKey[] = ['minuit', 'encre', 'brique', 'orange', 'ocre', 'rose', 'celadon']

/**
 * Les cahiers : une revue change de papier d'une section à l'autre.
 *
 * Le jeu est imprimé sur le papier du jour. Quand le téléphone change de
 * mains, quand une voix écrit, quand on ouvre le recueil, le papier change —
 * on SAIT qu'on n'est plus au même endroit, sans avoir rien lu. Sur le papier
 * orange, ce sont exactement les couleurs des maquettes : le passage en rose,
 * la voix en ocre, le recueil en vert.
 *
 * On reste dans la même lumière : une nuit ne s'allume pas en plein milieu
 * d'une partie.
 */
export type Cahier = 'jeu' | 'passage' | 'voix' | 'recueil' | 'galerie'

const JOUR: AmbianceKey[] = ['orange', 'rose', 'ocre', 'celadon']
const NUIT: AmbianceKey[] = ['minuit', 'brique', 'encre']
const RANG: Record<Cahier, number> = { jeu: 0, passage: 1, voix: 2, recueil: 3, galerie: 1 }
const RANG_NUIT: Record<Cahier, number> = { jeu: 0, passage: 1, voix: 2, recueil: 2, galerie: 1 }

export function papierDuCahier(duJour: AmbianceKey, cahier: Cahier): AmbianceKey {
  const nuit = NUIT.includes(duJour)
  const suite = nuit ? NUIT : JOUR
  return suite[(suite.indexOf(duJour) + (nuit ? RANG_NUIT : RANG)[cahier]) % suite.length]
}

export const estDeNuit = (k: AmbianceKey) => NUIT.includes(k)

/** Les couleurs du jour, telles que les écrans les lisent. */
export interface ColorSchema {
  name: string
  bg: string
  encre: string
  /** L'encre, encore : il n'y a pas d'autre couleur. */
  hex: string
}
