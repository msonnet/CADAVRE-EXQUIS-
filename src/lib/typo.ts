import type React from 'react'

/**
 * Les lettres de « L'affiche » — trois rôles, et pas un de plus.
 *
 * `mono` — ce qu'on touche et ce qui renseigne : navigation, boutons, dates,
 * comptes. League Gothic, l'étroite des affiches. Elle est agrandie de 22 %
 * à la fabrication (`scripts/polices.py`) : écrire 15, c'est lire 18. Le nom
 * est resté de l'époque où ce style imitait une machine à écrire.
 *
 * `rubrique` — le nom d'une section dans une page : la Bodoni grasse des
 * titres, un cran plus bas.
 *
 * `phrase` — ce qu'on lit : une explication, un exemple, un vers. Bodoni
 * italique. La League Gothic crie dès la deuxième ligne.
 *
 * Il n'y a qu'une encre : on ne pâlit pas un texte pour le rendre second, on
 * le compose plus petit, ou dans une autre lettre.
 */
export const mono: React.CSSProperties = {
  fontFamily: "'League Gothic', sans-serif",
  fontWeight: 400,
  letterSpacing: '0.005em',
}

export const rubrique: React.CSSProperties = {
  fontFamily: "'Bodoni Moda', serif",
  fontWeight: 900,
  fontSize: 30,
  lineHeight: 0.95,
  letterSpacing: '-0.035em',
}

export const phrase: React.CSSProperties = {
  fontFamily: "'Bodoni Texte', serif",
  fontStyle: 'italic',
  fontWeight: 500,
  fontSize: 17,
  lineHeight: 1.35,
}
