import type { ActePayant } from './acces'
import { tr } from '../i18n'

/**
 * Le libellé du solde de l'encrier — lot 13 de l'audit du 10 septembre,
 * étendu au flacon et à l'encrier hebdomadaire le 22 septembre.
 *
 * Séparé du composant pour une seule raison : il se mesure. Un compte qui
 * ment est exactement la faute que le lot 9 vient de corriger ailleurs, et
 * celui-ci s'écrit sous le bouton qui déclenche la dépense.
 *
 * Le ton est celui de la revue : petites capitales, pas de point
 * d'exclamation, pas d'emoji.
 *
 * ── Trois réserves, un seul nombre ────────────────────────────────────────
 *
 * Le joueur a désormais jusqu'à trois provisions pour un même acte — le
 * fond d'encrier de la semaine, l'essai offert, le flacon acheté. Les
 * énumérer sous un bouton serait illisible, et personne n'a besoin de
 * savoir dans quel ordre on y puise avant d'appuyer : ce qu'il veut savoir,
 * c'est COMBIEN DE FOIS ENCORE. On additionne donc, et on ne dit qu'un
 * nombre.
 *
 * Une exception, et elle est la seule qui apprenne quelque chose : quand il
 * ne reste QUE le fond hebdomadaire, on nomme la semaine. C'est le moment
 * où le joueur découvre que la chose revient — et c'est la seule occasion
 * de le lui dire sans lui faire un cours.
 */

/** La case de la réserve que chaque acte entame. */
const CASE: Record<ActePayant, 'images' | 'parties' | 'lectures'> = {
  image_pro: 'images',
  partie_ia: 'parties',
  lecture_dessin: 'lectures',
}

export function caseDEssai(acte: ActePayant): 'images' | 'parties' | 'lectures' {
  return CASE[acte]
}

/** Ce dont dispose le joueur pour un acte donné, source par source. */
export interface Reserve {
  essai: number
  /** Illustrations achetées. Nul pour les autres actes. */
  flacon: number
  /**
   * Ce que l'encrier rend chaque lundi. Nul pour les actes qui n'en
   * reçoivent pas — les images sont le flacon, pas l'encrier.
   */
  encrier: number
}

export function resteTotal(r: Reserve): number {
  return r.essai + r.flacon + r.encrier
}

/** N'a-t-il plus que le fond d'encrier de la semaine ? */
function surLeSeulEncrier(r: Reserve): boolean {
  return r.encrier > 0 && r.essai === 0 && r.flacon === 0
}

/**
 * Ce qui s'écrit sous le bouton.
 *
 * À zéro on n'annonce pas l'abonnement : le mur le fait, et il le fait
 * mieux. On annonce seulement que le prochain appui ne passera pas, ce qui
 * est tout ce que le joueur a besoin de savoir AVANT d'appuyer.
 */
export function libelleSolde(acte: ActePayant, r: Reserve): string {
  const reste = resteTotal(r)
  if (reste <= 0) return tr('Encrier à sec', 'Inkwell dry')

  if (surLeSeulEncrier(r)) {
    const s = reste > 1 ? 's' : ''
    return acte === 'partie_ia'
      ? tr(`Encrier · ${reste} partie${s} cette semaine`, `Inkwell · ${reste} game${s} this week`)
      : tr(`Encrier · ${reste} cette semaine`, `Inkwell · ${reste} this week`)
  }

  const s = reste > 1 ? 's' : ''
  switch (acte) {
    case 'image_pro':
      return tr(`Encrier · ${reste} illustration${s}`, `Inkwell · ${reste} illustration${s}`)
    case 'partie_ia':
      return tr(`Encrier · ${reste} partie${s} avec les voix`, `Inkwell · ${reste} game${s} with the voices`)
    case 'lecture_dessin':
      return tr(`Encrier · ${reste} lecture${s} de dessin`, `Inkwell · ${reste} drawing reading${s}`)
  }
}
