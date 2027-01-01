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
 * ── En gras ce qu'il faut écrire, en léger des exemples ───────────────────
 *
 * « Un complément » était en gras et « avec son article » dans la ligne
 * légère : la moitié de la consigne passait pour un commentaire. La règle
 * de l'auteur, le même jour : SEULS les exemples ne sont pas en gras. Toute
 * exigence vit donc dans `titre`, et `detail` ne porte rien d'autre que des
 * exemples. Un conseil (« une image physique et inattendue ») se montre par
 * l'exemple ; la voix, elle, le lit toujours.
 *
 * Rien d'autre ne change : la voix reçoit toujours la consigne entière.
 */

const TITRES: Record<string, () => string> = {
  nom: () => tr('Un nom sans article', 'A noun, no article'),
  verbe: () => tr('Un verbe conjugué', 'A verb'),
  'verbe-transitif': () => tr('Un verbe conjugué qui agit sur quelque chose', 'A verb that acts on something'),
  adjectif: () => tr('Un adjectif', 'An adjective'),
  adverbe: () => tr('Un adverbe', 'An adverb'),
  'article-adj': () => tr('Un article et un adjectif', 'An article and an adjective'),
  'groupe-nominal': () => tr('Un nom et son article', 'A noun and its article'),
  'groupe-nominal-riche': () => tr('Un sujet avec son article', 'A subject with its article'),
  'groupe-verbal': () => tr('Un verbe et son complément', 'A verb and its object'),
  'conjonction-coord': () => tr('Un mot de liaison', 'A linking word'),
  'conjonction-subord': () => tr('Un mot de liaison', 'A linking word'),
  infinitif: () => tr('Un verbe à l’infinitif', 'A verb with “to”'),
  'gérondif': () => tr('Un verbe avec « en »', 'A verb in -ing'),
  proposition: () => tr('Une question', 'A question'),
  libre: () => tr('Un vers de trois à six mots', 'A line of three to six words'),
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

/** Deux vers, chacun sur sa ligne : à la virgule, ils n'en feraient qu'un. */
const VERS = {
  fr: 'la pluie compte ses clous\nun escalier mâche la nuit',
  en: 'the rain counts its nails\na staircase chews the night',
}

/** Le complément a ses propres exemples : il reprenait ceux du sujet, mot pour mot. */
const COMPLEMENT = {
  fr: 'un vieux miroir, la porte close, le bord du gouffre',
  en: 'an old mirror, the closed door, the edge of the gulf',
}

export interface ConsigneAffichee {
  /** Tout ce qu'on demande. */
  titre: string
  /** Des exemples, et rien d'autre. */
  exemples: string | null
  /** Clavier ouvert, un ou deux : ils tiennent sur une ligne. */
  court: string | null
}

/** On va à la ligne entre deux exemples, jamais au milieu d'un. */
const entiers = (exemples: string) =>
  exemples.includes(', ') ? exemples.split(', ').map(e => e.replace(/ /g, '\u00a0')).join(', ') : exemples

/** Autant d'exemples qu'une ligne en porte, deux au plus. */
function abreger(exemples: string): string {
  const [a, b] = exemples.split(/, |\n/)
  const deux = `${a}, ${b}`
  return b && !exemples.includes('\n') && deux.length <= 46 ? deux : a
}

export function consigneAffichee(consigne: string, type: string): ConsigneAffichee {
  const ex = consigne.match(/^(.*?)\s*—\s*ex\s*:\s*(.+)$/i)
  const complement = type === 'groupe-nominal-riche' && /complément|object/i.test(consigne)
  const sujet = type === 'groupe-nominal-riche' && /sujet|subject/i.test(consigne)
  let titre = TITRES[type]?.()
  if (complement) titre = tr('Un complément avec son article', 'An object with its article')
  // L'Atelier laisse parfois la phrase en l'air : ce nom-là n'est sujet de rien.
  else if (type === 'groupe-nominal-riche' && !sujet) titre = TITRES['groupe-nominal']()
  // À l'Atelier, un vers entier n'a pas de longueur imposée.
  else if (type === 'libre' && !/\d/.test(consigne)) titre = tr('Un vers', 'A line')
  if (!titre) {
    const nu = ex?.[1] ?? consigne
    titre = nu.charAt(0).toUpperCase() + nu.slice(1)
  }
  const en = langueActuelle() === 'en'
  const exemples = ex
    ? ex[2].split(/\s*,\s*/).map(e => e.trim().replace(/^['"«\s]+|['"»\s]+$/g, '')).join(', ')
    : type === 'libre' ? VERS[en ? 'en' : 'fr']
      : complement ? COMPLEMENT[en ? 'en' : 'fr']
        : (en ? EXEMPLES_EN : EXEMPLES_FR)[type] ?? null
  return { titre, exemples: exemples && entiers(exemples), court: exemples && entiers(abreger(exemples)) }
}

/** Le corps du champ, d'après ce qu'on y a déjà écrit : un mot en grand, un vers plus petit. */
export function corpsDuChamp(texte: string): string {
  const n = texte.length
  return n <= 14 ? 'min(40px, 10.6vw)' : n <= 30 ? 'min(31px, 8.4vw)' : 'min(25px, 6.8vw)'
}
