import { tr, langueActuelle } from '../i18n'

/**
 * La consigne, telle qu'on la lit à l'écran.
 *
 * Les grilles écrivent leurs consignes pour deux lecteurs : la main, et la
 * voix. « article + nom — ex : "le vin", "la flamme" » sert au modèle ; à
 * l'écran cela se lisait comme un exercice de grammaire. L'affiche demande
 * « Un nom », en grand, et les exemples dessous disent le reste — l'article
 * y est.
 *
 * Rien d'autre ne change : la voix reçoit toujours la consigne entière.
 */

const TITRES: Record<string, () => string> = {
  nom: () => tr('Un nom', 'A noun'),
  verbe: () => tr('Un verbe', 'A verb'),
  adjectif: () => tr('Un adjectif', 'An adjective'),
  adverbe: () => tr('Un adverbe', 'An adverb'),
  'article-adj': () => tr('Un adjectif', 'An adjective'),
  'groupe-nominal': () => tr('Un nom', 'A noun'),
  'groupe-nominal-riche': () => tr('Un sujet', 'A subject'),
  'groupe-verbal': () => tr('Une action', 'An action'),
  proposition: () => tr('Une question', 'A question'),
  libre: () => tr('Un vers', 'A line'),
}

const EXEMPLES_FR: Record<string, string> = {
  nom: 'la pluie, un silence, l’abîme',
  verbe: 'brûle, disparaît, se tait',
  adjectif: 'immobile, nocturne, étrange',
  adverbe: 'doucement, en silence, à jamais',
  'groupe-nominal': 'le cadavre, une ombre, la pluie',
  'groupe-nominal-riche': 'l’ombre portée, un souffle perdu, la nuit sans fond',
  'groupe-verbal': 'traverse la nuit, efface les traces',
  proposition: 'Où vont les ombres\u202f? Que reste-t-il encore\u202f?',
}
const EXEMPLES_EN: Record<string, string> = {
  nom: 'the rain, a silence, the abyss',
  verbe: 'burns, vanishes, falls silent',
  adjectif: 'motionless, nocturnal, strange',
  adverbe: 'softly, in silence, forever',
  'groupe-nominal': 'the corpse, a shadow, the rain',
  'groupe-nominal-riche': 'the cast shadow, a lost breath, a bottomless night',
  'groupe-verbal': 'crosses the night, erases the traces',
  proposition: 'Where do shadows go? What remains of us?',
}

export interface ConsigneAffichee {
  titre: string
  /** Une ligne d'exemples, ou une précision. */
  detail: string | null
  /** Vrai quand `detail` est une suite d'exemples : on l'annonce à l'oreille. */
  exemples: boolean
}

export function consigneAffichee(consigne: string, type: string): ConsigneAffichee {
  const ex = consigne.match(/^(.*?)\s*—\s*ex\s*:\s*(.+)$/i)
  const reste = consigne.match(/^(.*?)\s+—\s+(.+)$/)
  let titre = TITRES[type]?.()
  if (type === 'groupe-nominal-riche' && /complément|object/i.test(consigne)) titre = tr('Un complément', 'An object')
  if (!titre) {
    const nu = ex?.[1] ?? reste?.[1] ?? consigne
    titre = nu.charAt(0).toUpperCase() + nu.slice(1)
  }
  if (ex) {
    const detail = ex[2].split(/\s*,\s*/).map(e => e.trim().replace(/^['"«\s]+|['"»\s]+$/g, '')).join(', ')
    return { titre, detail, exemples: true }
  }
  if (type === 'libre') {
    return { titre, detail: tr('de trois à six mots, une image physique et inattendue', 'three to six words, one physical, unexpected image'), exemples: false }
  }
  const generique = (langueActuelle() === 'en' ? EXEMPLES_EN : EXEMPLES_FR)[type]
  return { titre, detail: generique ?? reste?.[2] ?? null, exemples: !!generique }
}

/** Le corps du champ, d'après ce qu'on y a déjà écrit : un mot en grand, un vers plus petit. */
export function corpsDuChamp(texte: string): string {
  const n = texte.length
  return n <= 14 ? 'min(40px, 10.6vw)' : n <= 30 ? 'min(31px, 8.4vw)' : 'min(25px, 6.8vw)'
}
