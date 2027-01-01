import { tr, langueActuelle } from '../i18n'

/**
 * La consigne, telle qu'on la lit à l'écran.
 *
 * Les grilles écrivent leurs consignes pour deux lecteurs : la main, et la
 * voix. « article + nom — ex : "le vin", "la flamme" » sert au modèle ; à
 * l'écran cela se lisait comme un exercice de grammaire. L'affiche le dit en
 * mots simples, en grand, avec des exemples dessous.
 *
 * ── Ce que la phrase exige se DEMANDE ─────────────────────────────────────
 *
 * L'affiche demandait « Un nom » et laissait les exemples montrer l'article.
 * L'auteur, sur son iPhone, le 1er janvier : il faut demander le déterminant
 * avec le nom, sinon la phrase ne fonctionne pas. On ne compte donc plus sur
 * les exemples pour dire une règle : l'article, sa présence ou son absence,
 * et le complément qui suit le verbe sont écrits.
 *
 * Rien d'autre ne change : la voix reçoit toujours la consigne entière.
 */

const TITRES: Record<string, () => string> = {
  nom: () => tr('Un nom sans article', 'A noun, no article'),
  verbe: () => tr('Un verbe conjugué', 'A verb'),
  'verbe-transitif': () => tr('Un verbe conjugué', 'A verb'),
  adjectif: () => tr('Un adjectif', 'An adjective'),
  adverbe: () => tr('Un adverbe', 'An adverb'),
  'article-adj': () => tr('Un article et un adjectif', 'An article and an adjective'),
  'groupe-nominal': () => tr('Un nom et son article', 'A noun and its article'),
  'groupe-nominal-riche': () => tr('Un sujet', 'A subject'),
  'groupe-verbal': () => tr('Un verbe et son complément', 'A verb and its object'),
  'conjonction-coord': () => tr('Un mot de liaison', 'A linking word'),
  'conjonction-subord': () => tr('Un mot de liaison', 'A linking word'),
  infinitif: () => tr('Un verbe à l’infinitif', 'A verb with “to”'),
  'gérondif': () => tr('Un verbe avec « en »', 'A verb in -ing'),
  proposition: () => tr('Une question', 'A question'),
  libre: () => tr('Un vers', 'A line'),
}

/** Ce que les exemples ne suffisent pas à faire comprendre. */
const PRECISIONS: Record<string, () => string> = {
  'groupe-nominal-riche': () => tr('avec son article', 'with its article'),
  'verbe-transitif': () => tr('qui agit sur quelque chose', 'one that acts on something'),
}

const EXEMPLES_FR: Record<string, string> = {
  nom: 'pluie, silence, abîme',
  verbe: 'brûle, disparaît, se tait',
  'verbe-transitif': 'boira, dévore, hante',
  adjectif: 'immobile, nocturne, étrange',
  adverbe: 'doucement, en silence, à jamais',
  'groupe-nominal': 'le cadavre, une ombre, la pluie',
  'groupe-nominal-riche': 'l’ombre portée, un souffle perdu, la nuit sans fond',
  'groupe-verbal': 'traverse la nuit, efface les traces',
  'article-adj': 'un sombre, la vieille, le lourd',
  'conjonction-coord': 'mais, car, pourtant',
  'conjonction-subord': 'quand, si, dès que',
  infinitif: 'brûler, attendre, traverser',
  'gérondif': 'en tombant, en glissant',
  proposition: 'Où vont les ombres\u202f? Que reste-t-il encore\u202f?',
}
const EXEMPLES_EN: Record<string, string> = {
  nom: 'rain, silence, abyss',
  verbe: 'burns, vanishes, falls silent',
  'verbe-transitif': 'drinks, devours, haunts',
  adjectif: 'motionless, nocturnal, strange',
  adverbe: 'softly, in silence, forever',
  'groupe-nominal': 'the corpse, a shadow, the rain',
  'groupe-nominal-riche': 'the cast shadow, a lost breath, a bottomless night',
  'groupe-verbal': 'crosses the night, erases the traces',
  'article-adj': 'a dark, the old, the heavy',
  'conjonction-coord': 'but, yet, however',
  'conjonction-subord': 'when, if, as soon as',
  infinitif: 'to burn, to wait, to cross',
  'gérondif': 'falling, slipping away',
  proposition: 'Where do shadows go? What remains of us?',
}

/** Le complément a ses propres exemples : il reprenait ceux du sujet, mot pour mot. */
const COMPLEMENT = {
  fr: 'un vieux miroir, la porte close, le bord du gouffre',
  en: 'an old mirror, the closed door, the edge of the gulf',
}

export interface ConsigneAffichee {
  titre: string
  /** Une ligne d'exemples, ou une précision. */
  detail: string | null
  /** Clavier ouvert, un ou deux exemples : la consigne tient sur une ligne. */
  court: string | null
  /** Vrai quand `detail` est une suite d'exemples : on l'annonce à l'oreille. */
  exemples: boolean
}

export function consigneAffichee(consigne: string, type: string): ConsigneAffichee {
  const ex = consigne.match(/^(.*?)\s*—\s*ex\s*:\s*(.+)$/i)
  const reste = consigne.match(/^(.*?)\s+—\s+(.+)$/)
  let titre = TITRES[type]?.()
  const complement = type === 'groupe-nominal-riche' && /complément|object/i.test(consigne)
  const sujet = type === 'groupe-nominal-riche' && /sujet|subject/i.test(consigne)
  if (complement) titre = tr('Un complément', 'An object')
  // L'Atelier laisse parfois la phrase en l'air : ce nom-là n'est sujet de rien.
  else if (type === 'groupe-nominal-riche' && !sujet) titre = TITRES['groupe-nominal']()
  if (!titre) {
    const nu = ex?.[1] ?? reste?.[1] ?? consigne
    titre = nu.charAt(0).toUpperCase() + nu.slice(1)
  }
  const precision = type === 'groupe-nominal-riche' && !sujet && !complement ? undefined : PRECISIONS[type]?.()
  const preciser = (d: string) => (precision ? tr(`${precision} : ${d}`, `${precision}: ${d}`) : d)
  const abreger = (d: string) => {
    const [a, b] = d.split(', ')
    const deux = b ? preciser(`${a}, ${b}`) : preciser(a)
    return deux.length <= 46 ? deux : preciser(a)
  }
  if (ex) {
    const detail = ex[2].split(/\s*,\s*/).map(e => e.trim().replace(/^['"«\s]+|['"»\s]+$/g, '')).join(', ')
    return { titre, detail: preciser(detail), court: abreger(detail), exemples: !precision }
  }
  if (type === 'libre') {
    return { titre, detail: tr('de trois à six mots, une image physique et inattendue', 'three to six words, one physical, unexpected image'), court: tr('de trois à six mots, une image physique', 'three to six words, one physical image'), exemples: false }
  }
  const en = langueActuelle() === 'en'
  const generique = complement ? COMPLEMENT[en ? 'en' : 'fr'] : (en ? EXEMPLES_EN : EXEMPLES_FR)[type]
  const detail = generique ? preciser(generique) : reste?.[2] ?? null
  return { titre, detail, court: generique ? abreger(generique) : detail, exemples: !!generique && !precision }
}

/** Le corps du champ, d'après ce qu'on y a déjà écrit : un mot en grand, un vers plus petit. */
export function corpsDuChamp(texte: string): string {
  const n = texte.length
  return n <= 14 ? 'min(40px, 10.6vw)' : n <= 30 ? 'min(31px, 8.4vw)' : 'min(25px, 6.8vw)'
}
