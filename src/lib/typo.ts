import type React from 'react'

/**
 * Styles typographiques partagés du carnet — trois rôles, et pas un de plus.
 *
 * `mono` — ce qu'on touche et ce qui renseigne : navigation, boutons, dates,
 * comptes. Raleway, en écriture normale. Le nom est resté de l'époque où ce
 * style était étiré comme une machine à écrire (0.18em, tout en capitales,
 * souvent entre deux tirets) : quarante étiquettes par écran criaient à la
 * même hauteur et le jeu se lisait comme un formulaire. Depuis le 31 décembre
 * les capitales sont pour les titres imprimés de l'affiche, pas pour
 * l'interface. Les chiffres sont alignés (`lnum`) : ceux de Raleway dansent.
 *
 * `rubrique` — le nom d'une section dans une page. Playfair, à l'encre :
 * l'accent est réservé à l'action et au mot du titre.
 *
 * Source unique : toute dérive se corrige ici, pas dans quarante fichiers.
 */
export const mono: React.CSSProperties = {
  fontFamily: "'Raleway', sans-serif",
  letterSpacing: '0.01em',
  fontVariantNumeric: 'lining-nums',
}

export const rubrique: React.CSSProperties = {
  fontFamily: "'Playfair Display', serif",
  fontWeight: 600,
  fontSize: 20,
  lineHeight: 1.25,
  letterSpacing: '-0.005em',
  fontVariantNumeric: 'lining-nums',
}
