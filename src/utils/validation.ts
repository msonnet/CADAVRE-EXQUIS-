// Validation grammaticale legere — heuristiques, pas de NLP lourd
//
// En « stricte », un refus BLOQUE : on ne peut pas insister. Deux règles en
// découlent (journal, « La validation stricte, éprouvée ») :
//  · ne jamais refuser une réponse juste — au doute, on laisse passer ;
//  · lire la PLACE des mots plutôt que leur appartenance à une liste :
//    « porte », « marche », « reste » sont des verbes et des noms.
import { langueActuelle } from '../i18n'

// ─── 500 verbes courants (formes conjuguees frequentes) ──────────────────────
const VERBES: Set<string> = new Set([
  // Etre / avoir
  'est','sont','etait','etaient','sera','seront','serait','seraient','soit','soient',
  'a','ont','avait','avaient','aura','auront','aurait','auraient',
  // Aller / venir / faire
  'va','vont','allait','allaient','ira','iront','irait','iraient',
  'vient','viennent','venait','venaient','viendra','viendront',
  'fait','font','faisait','faisaient','fera','feront','ferait','feraient',
  // Voir / savoir / pouvoir / vouloir / devoir
  'voit','voient','voyait','voyaient','verra','verront',
  'sait','savent','savait','savaient','saura','sauront',
  'peut','peuvent','pouvait','pouvaient','pourra','pourront','pourrait','pourraient',
  'veut','veulent','voulait','voulaient','voudra','voudront','voudrait','voudraient',
  'doit','doivent','devait','devaient','devra','devront','devrait','devraient',
  // Verbes du 1er groupe — formes frequentes
  'aime','aiment','aimait','aimaient','aimera','aimeront','aimerait','aimeraient',
  'parle','parlent','parlait','parlaient','parlera','parleront',
  'marche','marchent','marchait','marchaient',
  'mange','mangent','mangeait','mangeaient',
  'pense','pensent','pensait','pensaient',
  'donne','donnent','donnait','donnaient',
  'porte','portent','portait','portaient',
  'trouve','trouvent','trouvait','trouvaient',
  'regarde','regardent','regardait','regardaient',
  'tombe','tombent','tombait','tombaient','tombera','tomberont',
  'brule','brulent','brulait','brulaient',
  'glisse','glissent','glissait','glissaient',
  'pese','pesent','pesait','pesaient',
  'coule','coulent','coulait','coulaient',
  'ouvre','ouvrent','ouvrait','ouvraient',
  'ferme','ferment','fermait','fermaient',
  'traverse','traversent','traversait','traversaient',
  'entre','entrent','entrait','entraient',
  'sort','sortent','sortait','sortaient',
  'monte','montent','montait','montaient',
  'descend','descendent','descendait','descendaient',
  'passe','passent','passait','passaient',
  'reste','restent','restait','restaient',
  'cherche','cherchent','cherchait','cherchaient',
  'touche','touchent','touchait','touchaient',
  'pose','posent','posait','posaient',
  'tire','tirent','tirait','tiraient',
  'jette','jettent','jetait','jetaient',
  'laisse','laissent','laissait','laissaient',
  'prend','prennent','prenait','prenaient','prendra','prendront',
  'tient','tiennent','tenait','tenaient',
  'met','mettent','mettait','mettaient',
  'dit','disent','disait','disaient','dira','diront',
  'crie','crient','criait','criaient',
  'ecoute','ecoutent','ecoutait','ecoutaient',
  'attend','attendent','attendait','attendaient',
  'repond','repondent','repondait','repondaient',
  'comprend','comprennent','comprenait','comprenaient',
  'apprend','apprennent','apprenait','apprenaient',
  'connait','connaissent','connaissait','connaissaient',
  'cache','cachent','cachait','cachaient',
  'suit','suivent','suivait','suivaient',
  'court','courent','courait','couraient',
  'dort','dorment','dormait','dormaient',
  'vit','vivent','vivait','vivaient','vivra','vivront',
  'meurt','meurent','mourait','mouraient',
  'nait','naissent','naissait','naissaient',
  'grandit','grandissent','grandissait','grandissaient',
  'finit','finissent','finissait','finissaient',
  'choisit','choisissent','choisissait','choisissaient',
  'saisit','saisissent','saisissait','saisissaient',
  'souffre','souffrent','souffrait','souffraient',
  'pleure','pleurent','pleurait','pleuraient',
  'rit','rient','riait','riaient',
  'sent','sentent','sentait','sentaient',
  'tourne','tournent','tournait','tournaient',
  'change','changent','changeait','changeaient',
  'brise','brisent','brisait','brisaient',
  'creuse','creusent','creusait','creusaient',
  'boit','boivent','buvait','buvaient','boira','boiront',
  // Ceux que le jeu donne en exemple, et leurs voisins
  'devore','devorent','devorait','devoraient','hante','hantent','hantait','hantaient',
  'ronge','rongent','rongeait','avale','avalent','avalait','effleure','effleurent',
  'souleve','soulevent','recoud','berce','bercent','efface','effacent','engloutit',
  'mord','mordent','mordait','perd','perdent','perdait','vend','vendent','rend','rendent',
  'tue','tuent','tuait','oublie','oublient','oubliait','dissout','lave','lavent',
  // Conditionnel / futur (pour conditionnelle)
  'serait','seraient','aurait','auraient','irait','iraient',
  'ferait','feraient','viendrait','viendraient',
  'disparaitrait','disparaitraient','comprendrait','comprendraient',
  'tomberait','tomberaient','brulerait','bruleraient',
  'oublierait','oublieraient','traverserait','traverseraient',
  'apparaitrait','apparaitraient','deviendrait','deviendraient',
])

// ─── Articles et determinants ─────────────────────────────────────────────────
const ARTICLES = new Set([
  'le','la','les','l','un','une','des','du','de','d',
  'ce','cet','cette','ces','mon','ma','mes','ton','ta','tes',
  'son','sa','ses','notre','votre','leur','nos','vos','leurs',
  'quel','quelle','quels','quelles',
])

// ─── Adjectifs courants ───────────────────────────────────────────────────────
const ADJECTIFS_COURANTS = new Set([
  'grand','grande','grands','grandes','petit','petite','petits','petites',
  'vieux','vieille','vieilles','jeune','jeunes','nouveau','nouvelle','nouveaux','nouvelles',
  'beau','belle','beaux','belles','bon','bonne','bons','bonnes',
  'mauvais','mauvaise','mauvaises','long','longue','longs','longues',
  'haut','haute','hauts','hautes','bas','basse','basses',
  'noir','noire','noirs','noires','blanc','blanche','blancs','blanches',
  'rouge','rouges','bleu','bleue','bleus','bleues','vert','verte','verts','vertes',
  'froid','froide','froids','froides','chaud','chaude','chauds','chaudes',
  'dur','dure','durs','dures','doux','douce','douces',
  'fort','forte','forts','fortes','faible','faibles',
  'lent','lente','lents','lentes','rapide','rapides',
  'ancien','ancienne','anciens','anciennes',
  'vide','vides','plein','pleine','pleins','pleines',
  'mort','morte','morts','mortes','vivant','vivante','vivants','vivantes',
  'seul','seule','seuls','seules','dernier','derniere','derniers','dernieres',
  'premier','premiere','premiers','premieres',
  'secret','secrete','secrets','secretes','silencieux','silencieuse',
  'nocturne','nocturnes','etrange','etranges','pale','pales',
  'profond','profonde','profonds','profondes','creux','creuse',
  'brise','brisee','brises','brisees','perdu','perdue','perdus','perdues',
  'ouvert','ouverte','ouverts','ouvertes','ferme','fermee','fermes','fermees',
  'sale','sales','propre','propres','nu','nue','nus','nues',
  'lourd','lourde','lourds','lourdes','leger','legere','legers','legeres',
  'exquis','exquise','exquises','cruel','cruelle','cruels','cruelles',
  'douloureux','douloureuse','rouille','rouilee',
  'immobile','immobiles','tremblant','tremblante','tremblants','tremblantes',
])

// ─── Mots interrogatifs ───────────────────────────────────────────────────────
const MOTS_INTERROGATIFS = new Set([
  'ou','quand','comment','pourquoi','qui','que','quoi','combien',
  'quel','quelle','quels','quelles','lequel','laquelle','lesquels','lesquelles',
])

export type TypeCase = 'nom' | 'verbe' | 'verbe-transitif' | 'adjectif' | 'adverbe' | 'groupe-nominal' | 'groupe-nominal-riche' | 'groupe-verbal' | 'proposition' | 'libre' | 'article-adj' | 'conjonction-coord' | 'conjonction-subord' | 'infinitif' | 'gérondif'
export type NiveauValidation = 'stricte' | 'souple' | 'desactivee'

export interface ResultatValidation {
  valide: boolean
  message?: string   // affiche seulement si pas valide
}

function normaliser(mot: string): string {
  return mot.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

function mots(texte: string): string[] {
  return texte.trim().split(/\s+/).filter(Boolean)
}

function premiermot(texte: string): string {
  return mots(texte)[0]?.toLowerCase() ?? ''
}

/**
 * Le mot dépouillé de ce qui le précède : « s'effondre » → « effondre ».
 * La liste de verbes ne contient que des formes nues ; « s'effondre » n'y
 * tombait donc jamais, et « l'attend » non plus.
 */
function sansClitique(mot: string): string {
  return normaliser(mot).replace(/^(s|m|t|n|l|j|c|d|qu)['’]/, '')
}

/**
 * Le pronom réfléchi accroché à un verbe — « s'effondre », « se referme »,
 * « m'échappe ». Aucun nom français ne le porte : c'est la seule marque
 * verbale qu'on puisse lire sans dictionnaire, et elle vaut pour les verbes
 * qu'aucune liste ne contiendra jamais.
 */
function porteUnReflechi(texte: string): boolean {
  const ms = mots(texte)
  return ms.some((m, i) =>
    /^(s|m|t)['’]\S/i.test(m) || (['se', 'me', 'te'].includes(normaliser(m)) && i < ms.length - 1))
}

/** Le mot sans sa ponctuation : « dévore… » → « dévore ». */
function nu(mot: string): string {
  return mot.normalize('NFC').replace(/^[«"“”(\s]+|[»"“”).,;:!?…\s]+$/g, '')
}

/**
 * Ce mot est-il une forme conjuguée connue ? La liste est sans accents, et
 * c'est là que l'on se trompait : « brûlé » y tombait sur « brûle », « à » sur
 * « a ». Un participe en -é n'est jamais une forme conjuguée à lui seul.
 */
function estFormeVerbale(mot: string): boolean {
  const brut = nu(mot).toLowerCase()
  if (brut === 'à' || brut === 'là' || /é(e|s|es)?$/.test(brut)) return false
  return VERBES.has(normaliser(brut)) || VERBES.has(sansClitique(brut))
}

/**
 * Y a-t-il un verbe là-dedans ? La liste répond oui pour les formes courantes ;
 * le réfléchi répond oui pour tout le reste.
 */
function contientVerbe(texte: string): boolean {
  return mots(texte).some(estFormeVerbale) || porteUnReflechi(texte)
}

/** Ce mot-ci ouvre-t-il un groupe NOMINAL ? (« l'ombre » compte, « s'effondre » non) */
function ouvreSurUnDeterminant(mot: string): boolean {
  return ARTICLES.has(normaliser(mot).replace(/['’].*$/, ''))
}

/** Ce qui tient lieu d'article sans en être un : « chaque fêlure », « trois corbeaux ». */
const AUTRES_DETERMINANTS = new Set([
  'chaque','tout','toute','tous','toutes','quelque','quelques','plusieurs','maint','mainte',
  'nul','nulle','aucun','aucune','certain','certaine','certains','certaines',
  'ledit','ladite','lesdits','lesdites','deux','trois','quatre','cinq','six','sept','huit',
  'neuf','dix','onze','douze','treize','vingt','trente','cent','mille',
])

/**
 * Le nom est-il venu sans son article ? « vin » dans la case du complément
 * casse la phrase : « le cadavre exquis boira vin nouveau ». Un nom propre
 * s'en passe, et se reconnaît à sa capitale.
 */
function sansDeterminant(texte: string): boolean {
  const tete = mots(texte)[0] ?? ''
  return !ouvreSurUnDeterminant(tete) && !AUTRES_DETERMINANTS.has(normaliser(tete)) && !/^\p{Lu}/u.test(tete)
}

/** Ces formes-là sont aussi des noms, des adjectifs ou des prépositions. */
const VERBES_ET_NOMS = new Set([
  'porte','marche','reste','sort','court','fait','dit','tombe','vit','ferme','glisse','touche','pose','cache',
  'brise','creuse','entre','passe','traverse','tire','monte','coule','change','laisse','donne','ecoute','soit',
  'aura','lave','brule','tourne','pense','crie',
])

/** Après ces mots, un article est chez lui : « le bord de LA nuit ». */
const RELAIS = new Set([
  'de','des','du','a','au','aux','en','dans','sur','sous','par','pour','avec','sans','vers','chez','contre','entre',
  'derriere','devant','avant','apres','depuis','pendant','des','jusque','hors','selon','malgre','parmi','sauf','outre',
  'durant','et','ou','ni','mais','comme','plein','tout','toute','tous','toutes','voici','voila','pas','non','plus',
])
const RELATIFS = new Set(['qui','que','quoi','dont','ou','lequel','laquelle'])
const DETERMINANTS_NETS = new Set([
  'le','la','les','un','une','mon','ma','mes','ta','tes','sa','ses','notre','votre','leur','leurs','nos','vos','ce','cet','cette','ces',
])
const PRONOMS_SUJETS = new Set(['je','tu','il','elle','on','nous','vous','ils','elles'])

/**
 * Une phrase s'est-elle glissée là où l'on attend un nom ? On ne compte plus
 * les mots : « la porte de la nuit » en a cinq et n'est pas une phrase, « la
 * lune dort » en a trois et en est une. Ce qui trahit, passé le nom :
 *  · une négation ou un pronom réfléchi ;
 *  · une forme conjuguée qui n'est pas aussi un nom ;
 *  · un mot directement suivi d'un article : « dévore LA nuit ».
 * Derrière « qui », « que », « où », le verbe est à sa place.
 */
function estUnePhrase(texte: string): boolean {
  const bruts = mots(texte)
  const ms = bruts.map(m => nu(m).toLowerCase()).filter(Boolean)
  const n = ms.map(normaliser)
  if (!n.length) return false
  if (PRONOMS_SUJETS.has(n[0]) || /^j['’]/.test(n[0])) return true
  const relatif = n.findIndex(m => RELATIFS.has(m) || /^qu['’]/.test(m))
  const fin = relatif === -1 ? n.length : relatif
  const elide = /^[ld]['’]./.test(n[0])
  const debut = !elide && (ARTICLES.has(n[0]) || AUTRES_DETERMINANTS.has(n[0])) ? 2 : 1
  for (let i = debut; i < fin; i++) {
    const dernier = i === n.length - 1
    if (['ne', 'se', 'me', 'te'].includes(n[i]) || /^[nsmt]['’]./.test(n[i])) return true
    // « la rive est », « le côté est du fleuve », « la lettre a »
    const cardinal = (n[i] === 'est' || n[i] === 'a') && (dernier || ['du', 'de', 'des'].includes(n[i + 1]))
    if (!cardinal && ms[i] !== 'à' && !/é(e|s|es)?$/.test(ms[i]) && VERBES.has(n[i]) && !VERBES_ET_NOMS.has(n[i])) return true
    const suite = ms[i + 1]
    if (i + 1 < fin && !/[,;:.!?…]$/.test(bruts[i]) && !RELAIS.has(n[i].replace(/^d['’]/, '')) && !/(é(e|s|es)?|ie|ies)$/.test(ms[i])
      && ((DETERMINANTS_NETS.has(suite) && i + 2 < n.length) || /^l['’]./.test(suite))) return true
  }
  return false
}

// Le même garde que le serveur (`sansComplement`, api/claude.ts) : une mesure
// les tient d'accord (`validationStricte.test.ts`).
export const INTRANSITIF_FR = /^(trembl|tressaill|frissonn|fremi|vacill|chavir|titub|chancel|disparai|disparu|apparai|apparu|tomb|demeur|somnol|dor[mt]|meur(s|t|ent)?$|mour|agonis|rod|deriv|scintill|miroit|etincel|stridul|culmin|ramp|lui(t|s|sent|ra|sait)$|git$|persist|subsist|exist|resist|surgi|jailli|affleur)/
export const INTRANSITIF_EN = /^(trembl|shiver|shudder|waver|totter|stagger|vanish|disappear|appear|fall|fell$|remain|linger|slumber|sleep|slept|die[sd]?$|prowl|drift|glow|glimmer|shimmer|flicker|twinkl|exist|persist|emerg|arise|arose|crawl|lurk|gleam)/

/** Les infinitifs en -re : « dévore », « ouvre » ou « livre » interdisent d'en faire une règle. */
const INFINITIFS_RE = /^((ap|com|sur|re|entre)?prendre|(re|sus|de|etn?|at|en|des|def|f|p|v|t|rep|ep|pret|sous)?(r?endre|cendre|pandre)|(re|cor)?(perdre|mordre|tordre|pondre)|(con|re|mor|par)?fondre|(cor|inter)?rompre|(a|com|de|re)?battre|(re|per|pro|ad|sou|trans|com|o|e)?mettre|(re|sur)?vivre|(pour)?suivre|(re)?boire|croire|(re|e)?lire|(re|inter|contre|mau|me|pre)?dire|(de|re|in|trans|pres|sous)?(e|s)crire|(sou)?rire|cuire|(re)?luire|nuire|(con|pro|se|re|tra|intro|de)duire|(de|cons|ins|re)?truire|construire|(de|re|satis)?faire|(se )?taire|(de|com)?plaire|(dis|ex|sous|abs)?traire|(re)?naitre|(re)?connaitre|(ap|dis|com|trans)?paraitre|(ac|de)?croitre|etre|(re|de)?peindre|(e|re|de)?teindre|(e|as|as)?treindre|atteindre|(con)?traindre|craindre|plaindre|(re|con|dis)?joindre|feindre|enfreindre|geindre|(re|de)?coudre|moudre|(re|dis|ab)soudre|(con)?vaincre|(con|ex|in)clure|(e|en)?clore|suffire|frire)$/

const DEVANT_LE_VERBE = new Set(['ne', 'se', 'me', 'te', 'y', 'en', 'lui', 'nous', 'vous'])
const PREPOSITIONS = new Set(['a','dans','sur','sous','avec','sans','par','pour','chez','vers','comme','contre','devant','derriere','entre','de'])
/** Dans la liste des adjectifs, mais conjugués aussi : « vide », « jeûne », « dure ». */
const ADJECTIFS_ET_VERBES = new Set(['vide', 'sale', 'rouille', 'pale', 'creuse', 'ferme', 'brise', 'dure', 'jeune'])

const MSG = {
  article: 'Il manque l’article : « le vin », « un miroir ».',
  phrase: 'Un article et un nom, pas une phrase.',
  verbe: 'Il faut un verbe conjugué : « dévore », « boira ».',
  seul: 'Le verbe seul : le complément vient après.',
  transitif: 'Il faut un verbe à complément : « dévore », « hante ».',
  adjectif: 'Il faut un adjectif : « exquis », « brisé ».',
}

/** Ce qui ne va pas dans une case de verbe ; `suivi` quand un complément vient après. */
function fauteDeVerbe(texte: string, suivi: boolean): string | null {
  const ms = mots(texte).map(m => nu(m).toLowerCase()).filter(Boolean)
  const n = ms.map(normaliser)
  if (!n.length) return MSG.verbe
  const dernier = n.length - 1
  let i = 0
  while (i < dernier && DEVANT_LE_VERBE.has(n[i])) i++
  const tete = n[i].replace(/^(n|s|m|t|l|y)['’]/, '')
  const connu = ms.some(estFormeVerbale)

  const ouvreNominal = DETERMINANTS_NETS.has(ms[0]) || ['des', 'du', 'son', 'ton'].includes(ms[0])
  if (ouvreNominal && !(ms[1] && estFormeVerbale(ms[1]) && !suivi)) {
    // « le mange » porte déjà son complément ; « la lune » n'est pas un verbe.
    return suivi && ['le', 'la', 'les'].includes(ms[0]) && ms.length === 2 && estFormeVerbale(ms[1]) && !VERBES_ET_NOMS.has(n[1]) ? MSG.seul : MSG.verbe
  }
  if (PREPOSITIONS.has(n[0]) && ms[0] !== 'a' && !connu) return MSG.verbe
  if (ms[0] === 'en' && !connu && ms.length > 1) return MSG.verbe
  // « hier » et « fier » mis à part, rien de conjugué ne finit ainsi.
  if (/(er|ir)$/.test(tete) && !(dernier > i && tete === 'hier')) return MSG.verbe
  if (INFINITIFS_RE.test(tete)) return MSG.verbe

  if (suivi) {
    if (n[0] === 'se' || /^s['’]/.test(n[0])) return MSG.transitif
    if (/^l['’]/.test(n[0])) return estFormeVerbale(ms[0]) ? MSG.seul : MSG.verbe
    // « tombe sur », « tremble devant » : la préposition ouvre au complément.
    if (INTRANSITIF_FR.test(tete) && !(dernier > i && (PREPOSITIONS.has(n[dernier])))) return MSG.transitif
    for (let k = i + 1; k <= dernier; k++) {
      if (ms[k] === 'un' && n[k + 1] === 'peu') continue
      if (DETERMINANTS_NETS.has(ms[k]) || ['des', 'du', 'son', 'ton'].includes(ms[k]) || /^[ld]['’]./.test(ms[k])) return MSG.seul
    }
  }

  // Un mot seul : la fin du mot suffit à écarter ce qui ne peut être un verbe
  // à la troisième personne — « maison », « exquis », « soleil », « brisé ».
  if (i === dernier && !estFormeVerbale(ms[i])) {
    if (/é(e|s|es)?$/.test(ms[i])) return MSG.verbe
    if (!/([eat]|[aeo]nd|[eo]rd|oud|ied|vainc)$/.test(tete)) return MSG.verbe
    if (ADJECTIFS_COURANTS.has(tete) && !ADJECTIFS_ET_VERBES.has(tete)) return MSG.verbe
  }
  return null
}

/** Un nom, un verbe, mais pas d'adjectif ? « un peu triste » et « qui tremble » en tiennent lieu. */
function fauteDAdjectif(texte: string): string | null {
  const ms = mots(texte).map(m => nu(m).toLowerCase()).filter(Boolean)
  const n = ms.map(normaliser)
  if (!n.length) return MSG.adjectif
  if (ms[0] === 'un' && ['peu', 'brin', 'rien', 'tantinet'].includes(n[1])) return null
  if (DETERMINANTS_NETS.has(ms[0]) || /^l['’]/.test(n[0])) return MSG.adjectif
  if (PRONOMS_SUJETS.has(n[0]) || ['ne', 'se'].includes(n[0]) || /^[ns]['’]/.test(n[0])) return MSG.adjectif
  if (estFormeVerbale(ms[0]) && !ADJECTIFS_COURANTS.has(n[0]) && !['court', 'fait', 'dit', 'entre'].includes(n[0])) return MSG.adjectif
  // Un futur, un imparfait pluriel : aucune liste n'en viendrait à bout.
  if (ms.length === 1 && /((e|i|d|v|r)ra|eront|iront|dront|vront|aient)$/.test(n[0])) return MSG.adjectif
  return null
}

function contientArticle(texte: string): boolean {
  return mots(texte).some(m => ARTICLES.has(m.toLowerCase()))
}

function contientMotInterrogatif(texte: string): boolean {
  return mots(texte).some(m => MOTS_INTERROGATIFS.has(normaliser(m)))
}

// ─── Ressources anglaises ─────────────────────────────────────────────────────
// Même philosophie que le français : des heuristiques franches, pas de NLP.
// L'anglais n'a ni genre ni accord — la validation porte sur la catégorie.

const ARTICLES_EN = new Set([
  'the','a','an','this','that','these','those','some','any','no','every','each',
  'my','your','his','her','its','our','their','one',
])

// Formes verbales fréquentes (présent 3e pers., prétérits irréguliers, modaux)
const VERBES_EN = new Set([
  'is','are','was','were','has','have','had','does','did','do',
  'will','would','can','could','may','might','must','shall','should',
  'goes','went','comes','came','falls','fell','burns','burned','burnt',
  'glides','glided','trembles','trembled','devours','devoured','crosses','crossed',
  'weighs','weighed','holds','held','keeps','kept','sleeps','slept',
  'dreams','dreamt','dreamed','breathes','breathed','drinks','drank',
  'eats','ate','sings','sang','cries','cried','whispers','whispered',
  'waits','waited','watches','watched','opens','opened','closes','closed',
  'breaks','broke','carries','carried','becomes','became','remains','remained',
  'rises','rose','sinks','sank','swallows','swallowed','knows','knew',
  'sees','saw','hears','heard','feels','felt','takes','took','gives','gave',
  'makes','made','says','said','tells','told','finds','found','loses','lost',
  'leaves','left','turns','turned','runs','ran','walks','walked','flies','flew',
  'dies','died','lives','lived','grows','grew','begins','began','ends','ended',
  'forgets','forgot','remembers','remembered','counts','counted','erases','erased',
  'lifts','lifted','gnaws','gnawed','wavers','wavered','prowls','prowled',
  'consents','consented','recoils','recoiled','capsizes','capsized',
  'mends','mended','cradles','cradled','hollows','hollowed','tames','tamed',
  'engulfs','engulfed','grazes','grazed','cracks','cracked','slips','slipped',
  'melts','melted','shivers','shivered','bleeds','bled','waits','stands','stood',
])

const MOTS_INTERROGATIFS_EN = new Set([
  'who','what','where','when','why','how','which','whose','whom',
])

const CONJ_COORD_EN = new Set([
  'but','and','or','so','yet','for','nor','however','though','still','thus',
])

const CONJ_SUBORD_EN = new Set([
  'when','if','while','as','although','because','before','after','until',
  'since','unless','whereas','once','whenever','though','lest',
])

// Locutions adverbiales : tête de groupe prépositionnel court
const TETES_LOCUTION_ADV_EN = new Set([
  'without','in','at','by','for','on','under','beyond','against','through',
])

const ADVERBES_INVARIABLES_EN = new Set([
  'forever','elsewhere','backwards','sideways','gently','softly','slowly',
  'silently','quietly','again','away','beneath','everywhere','nowhere',
  'always','never','almost','already','still','twice',
])

function motsEN(texte: string): string[] {
  return texte.trim().split(/\s+/).filter(Boolean)
}

function normEN(mot: string): string {
  return mot.toLowerCase().replace(/[.,;:!?…»«"“”'']+$/g, '').replace(/^[«"“”'']+/g, '')
}

function contientVerbeEN(texte: string): boolean {
  return motsEN(texte).some(m => VERBES_EN.has(normEN(m)))
}

function contientArticleEN(texte: string): boolean {
  return motsEN(texte).some(m => ARTICLES_EN.has(normEN(m)))
}

function ressembleAdverbeEN(texte: string): boolean {
  const ms = motsEN(texte).map(normEN)
  if (ms.length === 1) {
    return ms[0].endsWith('ly') || ADVERBES_INVARIABLES_EN.has(ms[0])
  }
  // Locution courte : « without a sound », « in silence », « at dusk »
  return ms.length <= 3 && TETES_LOCUTION_ADV_EN.has(ms[0])
}

/** Aussi des noms ou des participes : « the left hand », « a rose », « a lost breath ». */
const VERBES_ET_NOMS_EN = new Set([
  'falls','burns','dreams','drinks','cries','waits','watches','turns','runs','walks','flies','lives','ends','counts',
  'lifts','cracks','slips','hollows','leaves','finds','holds','breaks','rises','sinks','swallows','feels','stands',
  'cradles','whispers','shivers','crosses','closes','opens','grazes','dies','says','makes','takes',
])
const AUXILIAIRES_EN = new Set(['is','are','was','were','has','had','have','does','did','shall','should','would','could'])
const RELATIFS_EN = new Set(['that','who','which','whom','whose','where','when','while'])
const RELAIS_EN = new Set([
  'of','in','on','at','by','for','from','with','without','under','over','beneath','below','above','behind','beyond','before',
  'after','between','among','against','through','across','along','around','into','onto','upon','near','toward','towards',
  'inside','outside','within','during','until','since','like','unlike','as','than','but','and','or','nor','to','via','past',
  'off','out','up','down','about','except','beside','besides','amid','amidst','throughout','all','both','half','such','not',
])
const DETERMINANTS_NETS_EN = new Set(['the','a','an','my','your','his','her','its','our','their','these','those'])
const AUTRES_DETERMINANTS_EN = new Set([
  'two','three','four','five','six','seven','eight','nine','ten','twelve','hundred','thousand','all','both','many','few',
  'several','another','such','half','much','more','most','either','neither','enough',
])
const PLURIELS_EN = new Set(['men','women','children','teeth','feet','mice','geese','people','oxen','lice','sheep','wolves'])
const PRONOMS_SUJETS_EN = new Set(['i','you','he','she','it','we','they'])
const ING_CONJUGUES = new Set(['bring','sing','ring','cling','fling','sting','swing','spring','string','wring'])

const MSG_EN = {
  article: 'The article is missing: “the wine”, “a mirror”.',
  phrase: 'An article and a noun, not a sentence.',
  verbe: 'It takes a conjugated verb: “devours”, “drinks”.',
  seul: 'The verb alone: its object comes next.',
  transitif: 'It takes a verb with an object: “devours”, “haunts”.',
}

const verbeSurEN = (m: string) => VERBES_EN.has(m) && /[^s]s$/.test(m) && !VERBES_ET_NOMS_EN.has(m) && !AUXILIAIRES_EN.has(m)

/** Le pendant anglais de `estUnePhrase`. */
function estUnePhraseEN(texte: string): boolean {
  const bruts = motsEN(texte)
  const n = bruts.map(normEN)
  if (!n.length) return false
  if (PRONOMS_SUJETS_EN.has(n[0])) return true
  const relatif = n.findIndex((m, i) => i > 0 && RELATIFS_EN.has(m))
  const fin = relatif === -1 ? n.length : relatif
  const debut = ARTICLES_EN.has(n[0]) || AUTRES_DETERMINANTS_EN.has(n[0]) ? 2 : 1
  for (let i = debut; i < fin; i++) {
    if ((AUXILIAIRES_EN.has(n[i]) && i < n.length - 1) || verbeSurEN(n[i])) return true
    if (i + 2 < n.length && i + 1 < fin && !/[,;:.!?…]$/.test(bruts[i]) && !RELAIS_EN.has(n[i]) && DETERMINANTS_NETS_EN.has(n[i + 1])) return true
  }
  return false
}

/** « lighthouse » sans article ; « old mirrors », « god's hand » et « Paris » s'en passent. */
function sansDeterminantEN(texte: string): boolean {
  const bruts = motsEN(texte), n = bruts.map(normEN)
  if (ARTICLES_EN.has(n[0]) || AUTRES_DETERMINANTS_EN.has(n[0]) || /^\p{Lu}/u.test(bruts[0] ?? '') || /['’]s$/.test(bruts[0] ?? '')) return false
  const coupe = n.findIndex((m, i) => i > 0 && (RELAIS_EN.has(m) || RELATIFS_EN.has(m)))
  const tete = n[(coupe === -1 ? n.length : coupe) - 1] ?? ''
  return verbeSurEN(tete) || !(/[^s]s$/.test(tete) || PLURIELS_EN.has(tete))
}

function fauteDeVerbeEN(texte: string, suivi: boolean): string | null {
  const n = motsEN(texte).map(normEN).filter(Boolean)
  // “no longer loves” opens on a word that is otherwise a determiner.
  if (!n.length || n[0] === 'to' || (ARTICLES_EN.has(n[0]) && n[1] !== 'longer')) return MSG_EN.verbe
  if (RELAIS_EN.has(n[0]) && n[0] !== 'not' && !contientVerbeEN(texte)) return MSG_EN.verbe
  if (n.length === 1 && n[0].endsWith('ing') && !ING_CONJUGUES.has(n[0])) return MSG_EN.verbe
  if (!suivi) return null
  const dernier = n[n.length - 1]
  for (let k = 1; k < n.length; k++)
    if (DETERMINANTS_NETS_EN.has(n[k]) || ['me', 'him', 'them', 'us', 'it', 'some', 'any', 'another'].includes(n[k])) return MSG_EN.seul
  // “falls upon”, “drifts over”: the preposition opens onto the object.
  if (n.some(m => INTRANSITIF_EN.test(m)) && !(n.length > 1 && RELAIS_EN.has(dernier))) return MSG_EN.transitif
  return null
}

// Validation stricte anglaise — miroir du système français, catégorie par catégorie.
function validerCaseEN(texte: string, type: TypeCase, nomNuAdmis: boolean): ResultatValidation {
  const ms = motsEN(texte)
  const n = ms.length

  switch (type) {
    case 'verbe':
    case 'verbe-transitif': {
      const faute = fauteDeVerbeEN(texte, type === 'verbe-transitif')
      return faute ? { valide: false, message: faute } : { valide: true }
    }

    case 'nom': {
      // The article is already written, one piece before: « the exquisite the corpse ».
      if (ARTICLES_EN.has(normEN(ms[0] ?? '')) && normEN(ms[0]) !== 'one') {
        return { valide: false, message: 'The noun alone: its article is already written.' }
      }
      if (estUnePhraseEN(texte) || (n === 1 && verbeSurEN(normEN(ms[0])))) {
        return { valide: false, message: 'It takes a noun: “corpse”, “shadow”.' }
      }
      return { valide: true }
    }

    case 'adjectif': {
      if (contientVerbeEN(texte)) {
        return { valide: false, message: 'Are you sure? The prompt asks for an adjective.' }
      }
      if (n > 3) {
        return { valide: false, message: 'One or two words at most for this piece.' }
      }
      return { valide: true }
    }

    case 'groupe-nominal':
    case 'groupe-nominal-riche': {
      if (estUnePhraseEN(texte)) return { valide: false, message: MSG_EN.phrase }
      if (!nomNuAdmis && sansDeterminantEN(texte)) return { valide: false, message: MSG_EN.article }
      return { valide: true }
    }

    case 'proposition': {
      if (!texte.includes('?') && !MOTS_INTERROGATIFS_EN.has(normEN(ms[0] ?? ''))) {
        return { valide: false, message: 'The prompt asks for a question — end with a “?”.' }
      }
      return { valide: true }
    }

    case 'article-adj': {
      if (!ARTICLES_EN.has(normEN(ms[0] ?? ''))) {
        return { valide: false, message: 'The article is missing: “a dark”, “the old”.' }
      }
      if (n === 1) return { valide: false, message: 'The article and the adjective: “a dark”, “the old”.' }
      if (n > 4) return { valide: false, message: 'The article and the adjective only: the noun comes next.' }
      return { valide: true }
    }

    case 'gérondif': {
      // Gérondif anglais : forme en -ing en tête (« falling », « burning slowly »)
      if (n >= 1 && normEN(ms[0]).endsWith('ing')) return { valide: true }
      return { valide: false, message: "The prompt asks for an -ing form (e.g. 'falling', 'burning slowly')." }
    }

    case 'adverbe': {
      if (ressembleAdverbeEN(texte)) return { valide: true }
      if (contientVerbeEN(texte) && n > 2) {
        return { valide: false, message: "The prompt asks for an adverb or adverbial phrase (e.g. 'gently', 'without a sound', 'forever')." }
      }
      return { valide: true }
    }

    case 'groupe-verbal': {
      // Même raison qu'en français : on lit la place, pas la liste.
      const msEN = motsEN(texte)
      if (n <= 2) return { valide: true }
      if (contientVerbeEN(texte)) return { valide: true }
      if (!ARTICLES_EN.has(normEN(msEN[0]))) return { valide: true }
      return { valide: false, message: "This reads as a noun phrase. The prompt asks for a conjugated verb followed by a short complement (e.g. 'crosses the night', 'burns in silence')." }
    }

    case 'conjonction-coord': {
      if (n > 2) {
        return { valide: false, message: "The prompt asks for a conjunction, a single word (e.g. 'but', 'yet', 'however')." }
      }
      if (contientVerbeEN(texte)) {
        return { valide: false, message: 'The prompt asks for a conjunction, not a full sentence.' }
      }
      if (n === 1 && CONJ_COORD_EN.has(normEN(ms[0]))) return { valide: true }
      return { valide: true }
    }

    case 'conjonction-subord': {
      if (n > 3) {
        return { valide: false, message: "The prompt asks for a subordinating conjunction (e.g. 'when', 'while', 'as soon as')." }
      }
      if (contientVerbeEN(texte) && n > 2) {
        return { valide: false, message: 'The prompt asks for a conjunction, not a full clause.' }
      }
      if (n === 1 && CONJ_SUBORD_EN.has(normEN(ms[0]))) return { valide: true }
      return { valide: true }
    }

    case 'infinitif': {
      // Infinitif anglais : « to burn » — ou verbe nu toléré
      if (n === 2 && normEN(ms[0]) === 'to') return { valide: true }
      if (n === 1 && !contientArticleEN(texte)) return { valide: true }
      if (contientArticleEN(texte)) {
        return { valide: false, message: 'An infinitive is a bare verb, no article (e.g. «to burn», «to wait»).' }
      }
      return { valide: false, message: "The prompt asks for an infinitive: one verb (e.g. 'to burn', 'to wait')." }
    }

    case 'libre':
    default:
      return { valide: true }
  }
}

/** « Trois à six mots » : la grille donne les bornes en chiffres, l'Atelier n'en donne pas. */
function fauteDeLongueur(texte: string, consigne: string, langue: 'fr' | 'en'): ResultatValidation | null {
  const bornes = consigne.match(/(\d+)\D+(\d+)/)
  if (!bornes) return null
  const [min, max] = [Number(bornes[1]), Number(bornes[2])]
  // « pourquoi ? » compte un mot : le point d'interrogation est seul.
  const n = mots(texte).filter(m => /[\p{L}\p{N}]/u.test(m)).length
  if (n >= min && n <= max) return null
  return { valide: false, message: langue === 'en'
    ? `${min} to ${max} words: you wrote ${n}.`
    : `De ${min} à ${max} mots : tu en as écrit ${n}.` }
}

// ─── Validateur principal ─────────────────────────────────────────────────────

export function validerCase(
  texte: string,
  type: TypeCase,
  niveau: NiveauValidation,
  /** L'Atelier admet le nom nu à certaines places : « lacune penche sur l'abîme ». */
  nomNuAdmis = false,
  /** Un salon a sa langue, qui n'est pas toujours celle du téléphone ; un vers a parfois sa longueur. */
  { langue = langueActuelle(), consigne = '' }: { langue?: 'fr' | 'en'; consigne?: string } = {},
): ResultatValidation {
  // Anglais : validation par catégorie — pas d'accords ni de genre, mais les
  // mêmes garde-fous de forme que le français (verbe présent, longueurs, têtes).
  if (langue === 'en') {
    if (niveau === 'desactivee') return { valide: true }
    if (!texte.trim()) return { valide: false, message: 'Write something first.' }
    if (niveau === 'souple') return { valide: true }
    return (type === 'libre' ? fauteDeLongueur(texte, consigne, 'en') : null) ?? validerCaseEN(texte, type, nomNuAdmis)
  }
  if (niveau === 'desactivee') return { valide: true }
  if (!texte.trim()) return { valide: false, message: 'Écris quelque chose.' }

  // En mode souple, on valide juste que le champ n'est pas vide
  if (niveau === 'souple') return { valide: true }

  // Mode strict : heuristiques par type
  switch (type) {
    case 'verbe':
    case 'verbe-transitif': {
      const faute = fauteDeVerbe(texte, type === 'verbe-transitif')
      return faute ? { valide: false, message: faute } : { valide: true }
    }

    case 'nom': {
      // L'article est toléré : c'est la couture qui le retire.
      if (estUnePhrase(texte)) {
        return { valide: false, message: 'Il faut un nom, pas une phrase.' }
      }
      return { valide: true }
    }

    case 'adjectif': {
      const faute = fauteDAdjectif(texte)
      return faute ? { valide: false, message: faute } : { valide: true }
    }

    case 'groupe-nominal': {
      // « Article + nom », et rien de plus : un adjectif vient souvent derrière.
      // Une proposition entière passait ici sans un mot, et cela a produit « Le
      // garçon se couche tient du vide » dans un atelier réel.
      if (estUnePhrase(texte)) return { valide: false, message: MSG.phrase }
      if (mots(texte).length > 3) return { valide: false, message: 'Plus court : un article et un nom.' }
      if (!nomNuAdmis && sansDeterminant(texte)) return { valide: false, message: MSG.article }
      return { valide: true }
    }

    case 'groupe-nominal-riche': {
      if (estUnePhrase(texte)) return { valide: false, message: MSG.phrase }
      if (!nomNuAdmis && sansDeterminant(texte)) return { valide: false, message: MSG.article }
      return { valide: true }
    }

    case 'proposition': {
      if (texte.includes('?') || contientMotInterrogatif(texte)) return { valide: true }
      return { valide: true }
    }

    case 'article-adj': {
      const ms = mots(texte)
      if (ms.length === 2 && contientArticle(texte)) return { valide: true }
      if (ms.length === 1 && contientArticle(texte)) return { valide: false, message: "Écris l'article ET l'adjectif (ex : 'un sombre', 'le vieux')." }
      return { valide: true }
    }

    case 'gérondif': {
      const ms = mots(texte)
      // Doit commencer par "en" (gérondif = "en + participe présent")
      if (ms.length >= 2 && normaliser(ms[0]) === 'en') return { valide: true }
      if (ms.length === 1 && !contientArticle(texte)) return { valide: true }
      return { valide: false, message: "Un gérondif commence par « en » (ex : 'en tombant', 'en brûlant')." }
    }

    case 'adverbe': {
      if (contientVerbe(texte) && mots(texte).length > 2) {
        return { valide: false, message: "La consigne demande un adverbe ou une locution adverbiale (ex : 'doucement', 'sans bruit', 'à jamais')." }
      }
      return { valide: true }
    }

    case 'groupe-verbal': {
      // La liste des cinq cents verbes courants ne peut pas suffire ici : les
      // voix — et le médium avec elles — écrivent « dissèque », « macère »,
      // « calcine », « s'effondre ». Exiger l'appartenance à une liste, c'est
      // refuser tout le vocabulaire pour lequel ce jeu existe.
      //
      // On lit donc la PLACE, pas le mot : un groupe verbal commence par son
      // verbe, un groupe nominal par son déterminant. On ne refuse que ce qui
      // ouvre sur un déterminant sans qu'aucune marque verbale ne se montre.
      const ms = mots(texte)
      if (ms.length <= 2) return { valide: true }
      if (contientVerbe(texte)) return { valide: true }
      if (!ouvreSurUnDeterminant(ms[0])) return { valide: true }
      return {
        valide: false,
        message: "Ceci se lit comme un groupe nominal. La consigne demande un verbe conjugué, suivi d'un complément court (ex : 'traverse la nuit', 'brûle en silence').",
      }
    }

    case 'conjonction-coord': {
      const ms = mots(texte)
      if (ms.length > 2) {
        return { valide: false, message: "La consigne demande une conjonction, un mot seul (ex : 'mais', 'car', 'or', 'pourtant')." }
      }
      // « soit », « cela dit », « reste que » lient aussi.
      if (contientVerbe(texte) && !/\b(soit|dit|reste)\b/i.test(texte)) {
        return { valide: false, message: "La consigne demande une conjonction, pas une phrase complète." }
      }
      return { valide: true }
    }

    case 'conjonction-subord': {
      const ms = mots(texte)
      if (ms.length > 3) {
        return { valide: false, message: "La consigne demande une conjonction de subordination (ex : 'quand', 'lorsque', 'dès que')." }
      }
      if (contientVerbe(texte) && ms.length > 2) {
        return { valide: false, message: "La consigne demande une conjonction, pas une proposition complète." }
      }
      return { valide: true }
    }

    case 'infinitif': {
      const ms = mots(texte)
      if (ms.length > 2) {
        return { valide: false, message: "La consigne demande un infinitif : un seul verbe (ex : 'brûler', 'attendre', 'traverser')." }
      }
      if (contientArticle(texte)) {
        return { valide: false, message: "Un infinitif est un verbe seul, sans article." }
      }
      return { valide: true }
    }

    case 'libre':
      return fauteDeLongueur(texte, consigne, 'fr') ?? { valide: true }

    default:
      return { valide: true }
  }
}
