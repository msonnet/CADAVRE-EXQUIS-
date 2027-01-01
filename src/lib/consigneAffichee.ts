import { tr, langueActuelle } from '../i18n'

/**
 * La consigne, telle qu'on la lit à l'écran.
 *
 * Les grilles écrivent leurs consignes pour deux lecteurs : la main, et la
 * voix. La voix reçoit toujours la consigne entière ; la main en lit deux ou
 * trois mots. Trois retours de l'auteur, le 1er janvier, ont fait la règle :
 *
 *  1. « Un nom » ne disait pas qu'il faut l'article. Ce que la phrase exige
 *     se DEMANDE ; un exemple ne dit pas une règle.
 *  2. Tout ce qui est demandé est en gras, et SEULS les exemples sont légers.
 *  3. « Un verbe conjugué qui agit sur quelque chose » : « consignes beaucoup
 *     trop longues ». Une ligne, sans article ni phrase : « Article + nom ».
 *
 *  4. « Il faut préciser s'il est nécessaire d'ajouter un complément au
 *     verbe » : devant « Verbe conjugué », on ne savait pas s'il fallait
 *     écrire « dévore » ou « dévore la lune ». Le complément, c'est la main
 *     suivante qui l'écrit : on le dit, et les points de suspension des
 *     exemples montrent qu'une suite vient.
 */

const TITRES: Record<string, () => string> = {
  nom: () => tr('Nom sans article', 'Noun, no article'),
  verbe: () => tr('Verbe sans complément', 'Verb, no object'),
  'verbe-transitif': () => tr('Verbe sans complément', 'Verb, no object'),
  adjectif: () => tr('Adjectif', 'Adjective'),
  adverbe: () => tr('Adverbe', 'Adverb'),
  'article-adj': () => tr('Article + adjectif', 'Article + adjective'),
  'groupe-nominal': () => tr('Article + nom', 'Article + noun'),
  'groupe-nominal-riche': () => tr('Article + nom', 'Article + noun'),
  'groupe-verbal': () => tr('Verbe + complément', 'Verb + object'),
  'conjonction-coord': () => tr('Mot de liaison', 'Linking word'),
  'conjonction-subord': () => tr('Mot de liaison', 'Linking word'),
  infinitif: () => tr('Verbe à l’infinitif', 'To + verb'),
  'gérondif': () => tr('En + verbe', 'Verb in -ing'),
  proposition: () => tr('Question', 'Question'),
  libre: () => tr('Trois à six mots', 'Three to six words'),
}

const EXEMPLES_FR: Record<string, string> = {
  nom: 'pluie, silence, abîme',
  verbe: 'brûle, disparaît, se tait',
  'verbe-transitif': 'boira, dévore, hante',
  adjectif: 'immobile, nocturne, étrange',
  adverbe: 'doucement, en silence, à jamais',
  'groupe-nominal': 'le cadavre, une ombre, la pluie',
  'groupe-nominal-riche': 'l’ombre portée, un souffle perdu',
  'groupe-verbal': 'traverse la nuit, efface les traces',
  'article-adj': 'un sombre, la vieille, le lourd',
  'conjonction-coord': 'mais, car, pourtant',
  'conjonction-subord': 'quand, si, dès que',
  infinitif: 'brûler, attendre, traverser',
  'gérondif': 'en tombant, en glissant',
  proposition: 'Où vont les ombres\u202f?',
  libre: 'la pluie compte ses clous',
}
const EXEMPLES_EN: Record<string, string> = {
  nom: 'rain, silence, abyss',
  verbe: 'burns, vanishes, falls silent',
  'verbe-transitif': 'drinks, devours, haunts',
  adjectif: 'motionless, nocturnal, strange',
  adverbe: 'softly, in silence, forever',
  'groupe-nominal': 'the corpse, a shadow, the rain',
  'groupe-nominal-riche': 'the cast shadow, a lost breath',
  'groupe-verbal': 'crosses the night, erases the traces',
  'article-adj': 'a dark, the old, the heavy',
  'conjonction-coord': 'but, yet, however',
  'conjonction-subord': 'when, if, as soon as',
  infinitif: 'to burn, to wait, to cross',
  'gérondif': 'falling, slipping away',
  proposition: 'Where do shadows go?',
  libre: 'the rain counts its nails',
}

/** Le complément a ses propres exemples : il reprenait ceux du sujet, mot pour mot. */
const COMPLEMENT = {
  fr: 'un vieux miroir, la porte close',
  en: 'an old mirror, the closed door',
}

export interface ConsigneAffichee {
  /** Tout ce qu'on demande, en deux ou trois mots. */
  titre: string
  /** Des exemples, et rien d'autre, sur une ligne. */
  exemples: string | null
}

export function consigneAffichee(consigne: string, type: string): ConsigneAffichee {
  const ex = consigne.match(/^(.*?)\s*—\s*ex\s*:\s*(.+)$/i)
  const complement = type === 'groupe-nominal-riche' && /complément|object/i.test(consigne)
  let titre = TITRES[type]?.()
  // À l'Atelier, un vers entier n'a pas de longueur imposée.
  if (type === 'libre' && !/\d/.test(consigne)) titre = tr('Un vers', 'A line')
  if (!titre) {
    const nu = ex?.[1] ?? consigne
    titre = nu.charAt(0).toUpperCase() + nu.slice(1)
  }
  const en = langueActuelle() === 'en'
  const bruts = ex
    ? ex[2].split(/\s*,\s*/).map(e => e.trim().replace(/^['"«\s]+|['"»\s]+$/g, '')).join(', ')
    : complement ? COMPLEMENT[en ? 'en' : 'fr']
      : (en ? EXEMPLES_EN : EXEMPLES_FR)[type] ?? null
  // Un verbe qui attend son complément ne se montre pas comme une phrase finie.
  const exemples = type === 'verbe-transitif' && bruts ? bruts.split(', ').map(e => `${e}…`).join(', ') : bruts
  return { titre, exemples }
}

/** Le corps du champ, d'après ce qu'on y a déjà écrit : un mot en grand, un vers plus petit. */
export function corpsDuChamp(texte: string): string {
  const n = texte.length
  return n <= 14 ? 'min(40px, 10.6vw)' : n <= 30 ? 'min(31px, 8.4vw)' : 'min(25px, 6.8vw)'
}
