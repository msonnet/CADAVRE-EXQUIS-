import { Bande, Feuillet } from '../components/Papier'
import { Action, BarreAction, EnTete, Titre } from '../components/Interface'
import CouvertureDuPli from '../components/CouvertureDuPli'
import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import PageTransition from '../components/PageTransition'
import { cadavreDuPoeme, useReve } from '../reve'
import { corpsDuTitre } from '../lib/titre'
import { papierDeLAffiche } from '../lib/papier'
import { useSound } from '../hooks/useSound'
import { useClavierOuvert } from '../hooks/useClavierOuvert'
import { mono, phrase, rubrique } from '../lib/typo'
import { tr, langueActuelle } from '../i18n'
import { garderSiAbsent } from '../db'
import { poemeDuJour, idJour } from '../lib/versRecueil'
import BoutonRecolte from '../components/BoutonRecolte'
import { CLAVIER_VERS } from '../lib/clavier'
import { zoneVivante } from '../lib/a11y'
import { vibrer } from '../utils/haptics'
import FeuilletPlie from '../components/FeuilletPlie'
import PoemeDevoile from '../components/PoemeDevoile'
import { usePartage } from '../hooks/usePartage'
import { mentionIA } from '../lib/attribution'
import { nomDeVoix } from '../data/voiceIds'
import { refusDuVers, MOTS_MAX, type RefusVers } from '../lib/jourLogique'
import {
  lireJour, poserVers, dernierPoemeScelle, signalerVers, almanach, lirePoemeScelle, horsLigne,
  type EtatDuJour, type PoemeScelle, type MotifRefus, type ChaineScellee,
} from '../lib/jour'
import {
  dejaDeplie, marquerDeplie, scelleGarde, almanachGarde, dernierAttendu, noterMain,
} from '../lib/jourLocal'
import { fermeture, heureAnnonce, libelleHeure } from '../lib/horlogeJour'
import { pointerSerie } from '../utils/streak'
import {
  annoncerScellement, etatAnnonce, rearmerRappelSiActif, type EtatAnnonce,
} from '../utils/notifications'

/**
 * Le poème du jour — une chaîne, une main, un vers.
 *
 * ── Ce que cet écran montre, et ce qu'il cache ────────────────────────────
 *
 * Un MOT. L'écho du vers précédent, et rien d'autre : ni le poème, ni le
 * nombre de mots des autres, ni qui vient de passer. C'est le pli du
 * papier, et il n'est pas tenu ici — la politique RLS refuse la lecture et
 * l'API ne renvoie que l'écho. Cette page ne pourrait pas tricher.
 *
 * ── Trois états, trois écrans ─────────────────────────────────────────────
 *
 *  · tu n'as pas écrit  → l'écho, un champ, ton rang à venir
 *  · tu as écrit        → ton vers, l'heure où il se referme, et une suite
 *  · le poème d'hier    → scellé, lisible, ton vers mis en avant
 *
 * On ne montre jamais le poème du jour en cours, même à qui y a déjà écrit.
 * Attendre minuit UTC EST le jeu.
 *
 * ── Ce qui n'attend pas le réseau ─────────────────────────────────────────
 *
 * La phrase de la règle, et le poème scellé déjà reçu : il ne change plus,
 * l'appareil le garde (`jourLocal`). Seule la case où l'on pose son vers
 * attend le registre — et elle n'attend plus que six secondes.
 */

function ordinal(n: number): string {
  return tr(n === 1 ? '1ᵉʳ' : `${n}ᵉ`, n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`)
}

function libelleRefus(m: MotifRefus | RefusVers): string {
  switch (m) {
    case 'vide': return tr('Il faut écrire quelque chose.', 'Write something first.')
    case 'inconvenant': return tr('Ce vers ne peut pas entrer dans le poème de tout le monde. Choisis d’autres mots.', 'This line can’t go into everyone’s poem. Choose other words.')
    case 'trop-de-mots': return tr(`Un vers, pas une strophe : ${MOTS_MAX} mots au plus.`, `One line, not a stanza: ${MOTS_MAX} words at most.`)
    case 'trop-long': return tr('Un vers, pas une strophe.', 'One line, not a stanza.')
    case 'plusieurs-lignes': return tr('Un seul vers.', 'A single line.')
    case 'deja-ecrit': return tr('Tu as déjà donné ta main aujourd’hui.', 'You have already given your hand today.')
    case 'scelle': return tr('Le poème du jour vient de se refermer.', 'Today’s poem has just closed.')
    case 'auth': return tr('Impossible d’ouvrir une identité. Réessaie.', 'Could not open an identity. Try again.')
    default: return tr('Le registre ne répond pas. Réessaie dans un instant.', 'The register is not answering. Try again shortly.')
  }
}

/**
 * « DEMAIN À 9 H » — quand l'annonce partira, dit dans le fuseau du joueur.
 * C'est presque toujours demain ; aux fuseaux où la révélation passe minuit
 * local, ce peut être le surlendemain, et l'on écrit alors la date.
 */
function quandAnnonce(d: Date): string {
  const demain = new Date(); demain.setDate(demain.getDate() + 1)
  const h = libelleHeure(d, langueActuelle())
  if (d.toDateString() === demain.toDateString()) return tr(`demain à ${h}`, `tomorrow at ${h}`)
  const date = d.toLocaleDateString(tr('fr-FR', 'en-GB'), { day: 'numeric', month: 'short' })
  return tr(`le ${date} à ${h}`, `on ${date} at ${h}`)
}

/** « 22 sept. » — le jour UTC d'une chaîne, dans la langue du joueur. */
function dateAlmanach(jour: string): string {
  const d = new Date(`${jour}T12:00:00Z`)
  return d.toLocaleDateString(tr('fr-FR', 'en-GB'), { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

export default function PoemeDuJour() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const seance = useReve()
  const { jouer } = useSound()
  const serre = useClavierOuvert()
  const encre = seance?.ambiance.ink ?? '#0f0805'
  const bg = seance?.ambiance.bg ?? '#f0e4cc'

  const langue = langueActuelle()
  /*
    LE POÈME GARDÉ, AVANT TOUTE REQUÊTE.

    Un poème scellé ne change plus : celui qu'on a déjà reçu s'affiche au
    premier rendu, sans étoile qui tourne, et le réseau ne fait ensuite que
    le confirmer. Il n'est présenté comme « le poème achevé » que s'il est
    bien le plus récent qu'on puisse attendre à cette heure ; une copie plus
    ancienne n'est qu'une page de l'almanach jusqu'à ce que le registre
    réponde.
  */
  const [garde] = useState(() => {
    const voulu = params.get('jour')
    const p = (voulu ? scelleGarde(langue, voulu) : null) ?? scelleGarde(langue)
    const connu = [almanachGarde(langue)[0]?.jour, scelleGarde(langue)?.jour]
      .filter((j): j is string => !!j).sort().pop() ?? null
    return { poeme: p, dernier: connu && connu >= dernierAttendu(new Date()) ? connu : null }
  })

  const [etat, setEtat] = useState<EtatDuJour | null>(null)
  const [hier, setHier] = useState<PoemeScelle | null>(garde.poeme)
  /** L'almanach — les journées scellées, et laquelle est la dernière. */
  const [jours, setJours] = useState<ChaineScellee[]>(() => almanachGarde(langue))
  const [dernier, setDernier] = useState<string | null>(garde.dernier)
  const [ouverture, setOuverture] = useState<string | null>(null)
  /** Le jour de l'almanach qu'on n'a pas pu ouvrir — ni gardé, ni reçu. */
  const [echecJour, setEchecJour] = useState<string | null>(null)
  /** Pourquoi la case du vers n'est pas là : pas de réseau, ou un registre muet. */
  const [reseau, setReseau] = useState<'hors-ligne' | 'muet' | null>(null)
  /** L'annonce du poème achevé, telle que l'écran « TON VERS » la propose. */
  const [annonce, setAnnonce] = useState<EtatAnnonce | 'demande' | 'refusee'>('muette')
  const haut = useRef<HTMLDivElement>(null)
  const [chargement, setChargement] = useState(true)
  const [texte, setTexte] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [toutVoir, setToutVoir] = useState(false)
  /** Posé d'avance : on l'a déjà déplié, la feuille arrive ouverte. */
  const [pose, setPose] = useState(() => !!garde.poeme && dejaDeplie(garde.poeme.jour))

  /*
    LE DÉPLI DU POÈME SCELLÉ.

    Trois états, et non deux : le feuillet fermé, le dépli en cours, le
    feuillet ouvert avec ses coutures.

    ── Pourquoi il ne se rejoue pas ──────────────────────────────────────

    « Une belle animation qu'on subit une deuxième fois est pire qu'une
    animation bancale » — c'est la règle du dévoilement de fin de partie et
    elle vaut ici. On retient donc LE JOUR déjà déplié (`cadavre-jour-deplie`,
    dans `jourLocal`, que l'accueil lit aussi) : revenir sur la page dans la
    même journée rouvre le poème à plat, sans rien redemander.
  */
  const [deplie, setDeplie] = useState(() => !!garde.poeme && dejaDeplie(garde.poeme.jour))
  // Le titre du poème scellé reçoit le focus quand on le déplie : le bouton
  // « Déplier » disparaît sous le doigt, et le focus tombait sur BODY — le
  // lecteur d'écran ne disait pas que le poème venait d'arriver.
  const titrePoeme = useRef<HTMLHeadingElement>(null)
  const focaliserPoeme = useRef(false)
  useEffect(() => {
    if (!deplie || !focaliserPoeme.current) return
    focaliserPoeme.current = false
    titrePoeme.current?.focus({ preventScroll: true })
  }, [deplie])
  /**
   * Les coutures s'affichent d'abord — c'est la récompense annoncée.
   * On les retire pour LIRE, ce qui est l'autre usage d'un poème, et le
   * geste est le poème lui-même : on le touche.
   */
  const [coutures, setCoutures] = useState(true)
  const [revele, setRevele] = useState(() => !!garde.poeme && dejaDeplie(garde.poeme.jour))
  /**
   * Le poème affiché, et si le joueur y a déjà touché. Quand le réseau
   * répond après coup, on remplace la copie gardée par la fraîche ; on ne
   * change de JOUR sous ses doigts que s'il n'a encore rien ouvert.
   */
  const vue = useRef<{ jour: string | null; touche: boolean }>({ jour: garde.poeme?.jour ?? null, touche: false })
  // Les vers qu'on vient de signaler, le temps de la visite : le serveur ne
  // dit pas « déjà signalé » deux fois de suite, et griser le drapeau évite
  // d'appuyer en boucle sans retour.
  const [signales, setSignales] = useState<Set<string>>(new Set())
  const champ = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let vivant = true
    async function charger() {
      setChargement(true); setReseau(null)
      const [e, h, a] = await Promise.all([lireJour(), dernierPoemeScelle(), almanach()])
      // `?jour=` — un numéro touché au sommaire de la galerie. Il ouvre CE
      // jour, plié comme depuis l'almanach ; sans lui on aurait mené le
      // lecteur au dernier poème et laissé le sien à chercher plus bas. Un
      // jour inconnu ou illisible retombe sur le dernier, sans bruit.
      const voulu = params.get('jour')
      const cible = voulu && voulu !== h?.jour ? a.find(j => j.jour === voulu) : undefined
      const choisi = cible ? (await lirePoemeScelle(cible)) ?? h : h
      if (!vivant) return
      setEtat(e); setChargement(false)
      // Sobrement, et en distinguant les deux : sans réseau, c'est au
      // téléphone qu'il faut regarder ; avec, c'est le registre qui se tait.
      if (!e) setReseau(horsLigne() ? 'hors-ligne' : 'muet')
      if (a.length) setJours(a)
      if (h) setDernier(h.jour)
      if (choisi) recevoir(choisi)
      // Ta main est posée aujourd'hui : l'accueil le dira (✦), et le rappel
      // du soir saute ce soir-ci. Ne replanifie qu'à la nouvelle.
      if (e?.monVers && noterMain(langue, e.jour, e.monVers.rang)) void rearmerRappelSiActif()
    }
    void charger()
    // Le réseau revient : on relit sans attendre un geste. C'est le cas du
    // train qui sort du tunnel, exactement celui qu'on vise.
    const retour = () => { if (vivant) void charger() }
    window.addEventListener('online', retour)
    return () => { vivant = false; window.removeEventListener('online', retour) }
  }, [])

  /** La copie fraîche d'un poème : elle remplace la gardée sans rien rejouer. */
  function recevoir(p: PoemeScelle) {
    if (vue.current.jour === p.jour) {
      setHier(p)
      entrerAuRecueil(p)
    } else if (!vue.current.touche) {
      montrer(p)
    }
  }

  // Qui a posé un vers garde le poème : il entre au recueil, avec les
  // noms des mains. Sans geste — les deux boutons sous le poème restent
  // deux. Un visiteur qui n'a rien écrit ne s'en voit rien ajouter.
  function entrerAuRecueil(h: PoemeScelle) {
    if (h.monRang === null) return
    garderSiAbsent(poemeDuJour({ langue: langueActuelle(), jour: h.jour, vers: h.vers }))
      .catch(() => { /* stockage refusé : le poème reste lisible ici */ })
  }

  /** Montrer un poème scellé — le dernier, ou un jour de l'almanach. */
  function montrer(h: PoemeScelle | null) {
    vue.current.jour = h?.jour ?? null
    setHier(h)
    setToutVoir(false)
    setCoutures(true)
    if (h) entrerAuRecueil(h)
    // Déjà déplié : le feuillet s'ouvre à plat, sans redemander le geste ni
    // rejouer la séquence. Sinon il arrive plié.
    const ouvert = !!h && dejaDeplie(h.jour)
    setDeplie(ouvert); setRevele(ouvert); setPose(ouvert)
  }

  async function ouvrirJour(c: ChaineScellee) {
    if (ouverture || c.jour === hier?.jour) return
    jouer('clic')
    vue.current.touche = true
    setEchecJour(null)
    // Un jour déjà gardé s'ouvre tout de suite ; le réseau ne fait que le
    // confirmer derrière.
    const g = scelleGarde(langue, c.jour)
    if (g) {
      montrer(g)
      haut.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      void lirePoemeScelle(c).then(p => { if (p) recevoir(p) })
      return
    }
    setOuverture(c.jour)
    const p = await lirePoemeScelle(c)
    setOuverture(null)
    if (!p) { setEchecJour(c.jour); return }
    montrer(p)
    haut.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  /*
    L'ANNONCE, PROPOSÉE SOUS TON VERS.

    Elle ne se demandait nulle part ailleurs que dans les Réglages, au
    rappel du soir : la plupart des mains ne recevaient donc jamais la
    nouvelle la plus désirable du jeu. Le moment juste pour la demander est
    celui-ci — le joueur vient de donner sa main et attend la suite.
  */
  useEffect(() => {
    if (!etat?.monVers) return
    let vivant = true
    void etatAnnonce(etat.jour).then(v => {
      // Ne jamais redescendre : l'annonce a pu être armée entre-temps.
      if (vivant) setAnnonce(a => a === 'armee' ? a : v)
    })
    return () => { vivant = false }
  }, [etat?.jour, !!etat?.monVers])

  async function demanderAnnonce() {
    if (!etat?.monVers || annonce === 'demande') return
    jouer('clic')
    setAnnonce('demande')
    const ok = await annoncerScellement(etat.monVers.rang, etat.jour, true)
    setAnnonce(ok ? 'armee' : 'refusee')
  }

  async function envoyer() {
    if (envoi) return
    const refus = refusDuVers(texte, langueActuelle())
    if (refus) { setErreur(libelleRefus(refus)); return }

    setEnvoi(true); setErreur(null)
    const r = await poserVers(texte)
    setEnvoi(false)
    if (!r.ok) {
      setErreur(libelleRefus(r.motif))
      // Le rendez-vous a pu bouger sous nos pieds — on relit plutôt que de
      // laisser un écran qui ment.
      if (r.motif === 'deja-ecrit' || r.motif === 'scelle') setEtat(await lireJour())
      return
    }
    jouer('soumettre')
    // La série ne compte que les jours où une main a réellement écrit.
    pointerSerie()
    const jour = etat?.jour
    if (jour) {
      // Retenir la main AVANT de replanifier : c'est elle qui fait sauter
      // le rappel de ce soir.
      noterMain(langue, jour, r.rang)
      void rearmerRappelSiActif()
    }
    // Et l'on se donne rendez-vous — sans rien demander : seul celui qui a
    // déjà accepté les notifications est prévenu d'office.
    const annonceArmee = jour ? annoncerScellement(r.rang, jour) : Promise.resolve(false)
    setEtat(await lireJour())
    setTexte('')
    if (await annonceArmee) setAnnonce('armee')
  }

  async function signaler(id: string) {
    if (signales.has(id)) return
    setSignales(s => new Set(s).add(id))
    const r = await signalerVers(id)
    // Retiré sur-le-champ : le vers a atteint le seuil, on relit le poème
    // plutôt que de laisser le texte signalé à l'écran. Un registre muet
    // rendait `null` et faisait disparaître le poème entier.
    if (r.ok && r.retire) {
      const p = await dernierPoemeScelle()
      if (p) recevoir(p)
    }
  }

  const partage = usePartage({ libelleCopie: tr('Poème copié', 'Poem copied') })

  /**
   * Partager le poème du jour.
   *
   * Le texte porte la MENTION DES VOIX dès qu'une machine y a écrit —
   * article 50 de l'AI Act, et la même règle que l'export du recueil. Elle
   * n'est pas décorative ici : le plancher de cinq vers fait qu'un poème
   * peu fréquenté en contient presque toujours.
   *
   * Le jour sert de graine : deux personnes qui partagent le même poème
   * obtiennent la même affiche, ce qui est la moindre des choses pour un
   * texte qu'elles ont écrit ensemble.
   */
  async function partagerLePoeme() {
    if (!hier || partage.enCours) return
    const lignes = hier.vers.map(v => v.texte)
    const mention = hier.vers.some(v => v.voix) ? `\n\n${mentionIA()}` : ''
    await partage.partager({
      type: 'poeme',
      titre: tr(`Le poème du ${hier.jour}`, `The poem of ${hier.jour}`),
      texte: lignes.join('\n') + mention,
      bg, ink: encre,
      seed: hier.jour,
    })
  }

  const aEcrit = !!etat?.monVers
  /** L'heure locale où la chaîne d'aujourd'hui se ferme : « 2 h », « 5 PM ». */
  const heureFermeture = etat ? libelleHeure(fermeture(etat.jour), langue) : ''

  // La révélation s'ouvre sur TON vers et ses deux voisins : les inconnus entre
  // lesquels le sort t'a mise. Ouvrir un long poème au premier vers cacherait
  // la seule chose qu'on vient chercher.
  const monIndice = hier?.monRang != null ? hier.monRang - 1 : null
  const fenetre = !hier ? [] : toutVoir || monIndice === null
    ? hier.vers
    : hier.vers.slice(Math.max(0, monIndice - 1), Math.min(hier.vers.length, monIndice + 2))
  const partiel = !!hier && fenetre.length < hier.vers.length
  const autresJours = jours.filter(j => j.jour !== hier?.jour)

  /** Sous chaque vers, son rang et la main qui l'a écrit. */
  function couture(i: number) {
    const v = fenetre[i]
    if (!v || !hier) return null
    const signature = v.aMoi
      ? tr('toi', 'you')
      : v.voix
        // La forme d'`attribution` pour une voix : recousu en feuillet, le nom
        // y redevient un lien.
        ? (v.voixNom ? `${tr('voix', 'voice')} · ${nomDeVoix(v.voixNom, langue)}` : tr('voix', 'voice'))
        : (v.pseudo || tr('une main', 'a hand'))
    const nom = v.aMoi
      ? tr('Toi', 'You')
      : v.voix ? (v.voixNom ? nomDeVoix(v.voixNom, langue) : tr('Une voix', 'A voice')) : v.pseudo ?? tr('Anonyme', 'Anonymous')
    return (
      <div data-couture style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px 10px', margin: '4px 0 12px' }}>
        <span style={{ ...mono, fontSize: 17, lineHeight: 1.15, ...(v.aMoi ? { background: encre, color: bg, padding: '1px 8px 3px' } : {}) }}>
          {v.rang} · {nom}{v.retire && ` · ${tr('vers retiré', 'line withdrawn')}`}
        </span>
        {/* Garder le vers d'une autre main : ce sont eux qui font les meilleurs
            assemblages. Le lien vers le poème n'est posé que s'il est au recueil. */}
        <BoutonRecolte
          texte={v.texte}
          poemeId={hier.monRang !== null ? idJour(langue, hier.jour) : undefined}
          poemeTitre={tr('Poème du jour', 'Poem of the day')}
          datePoeme={Date.parse(`${hier.jour}T12:00:00Z`)}
          signature={signature}
          auteur={v.voix ? 'ia' : 'humain'}
        />
        {/* On ne signale ni le sien (ce serait récrire le poème des autres après
            coup), ni celui d'une voix, qui n'a pas de main à protéger. */}
        {!v.aMoi && !v.voix && !v.retire && (
          <button
            type="button"
            onClick={e => { e.stopPropagation(); void signaler(v.id) }}
            disabled={signales.has(v.id)}
            aria-label={signales.has(v.id) ? tr('Vers signalé', 'Line reported') : tr('Signaler ce vers', 'Report this line')}
            style={{ ...mono, fontSize: 15, lineHeight: 1, padding: '5px 0 7px', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', textDecoration: signales.has(v.id) ? undefined : 'underline', textUnderlineOffset: 4 }}
          >
            {signales.has(v.id) ? tr('Signalé', 'Reported') : tr('Signaler', 'Report')}
          </button>
        )}
      </div>
    )
  }

  return (
    <PageTransition className="tour-ecrit page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
        <EnTete retour={tr('Accueil', 'Home')} onRetour={() => navigate('/')}>
          {etat && <span>{dateAlmanach(etat.jour)}</span>}
        </EnTete>
        {/* Clavier ouvert, il se dit encore et ne se voit plus : sur un petit
            iPhone, il poussait « Donner » sous les touches. */}
        <div className={serre ? 'sr-only' : undefined}>
          <Titre max={68} part={0.96}>{tr('Le poème du jour', 'The poem of the day')}</Titre>
        </div>

        {/* ── LA RÈGLE ── écrite avant toute réponse du réseau. */}
        {serre && <div style={{ height: 12 }} />}
        {!aEcrit && !serre && (
          <p style={{ ...phrase, fontSize: 19, lineHeight: 1.3, margin: '14px 0 16px' }}>
            {tr(
              'Une seule feuille pour tout le monde. Tu y ajoutes un vers, et du précédent tu ne vois que le dernier mot.',
              'One sheet for everyone. You add a line to it, and of the one before you see only the last word.',
            )}
          </p>
        )}

        {/* Seule la case du vers attend le registre. */}
        {chargement && !etat && (
          <p role="status" style={{ ...phrase, fontSize: 24, minHeight: 120, margin: 0 }}>
            {tr('On cherche la feuille du jour', 'Looking for today’s sheet')}<span className="points-attente" aria-hidden />
          </p>
        )}

        {!chargement && !etat && (
          <div style={{ minHeight: 120 }} {...zoneVivante}>
            <p style={{ ...phrase, fontSize: 24, lineHeight: 1.2, margin: 0 }}>
              {reseau === 'hors-ligne'
                ? <>
                    {tr('Pas de réseau.', 'No network.')}<br />
                    {hier
                      ? tr('Ta main attendra son retour ; le poème achevé, lui, est gardé ici.', 'Your hand will wait for it; the finished poem is kept here.')
                      : tr('Ta main attendra son retour.', 'Your hand will wait for it.')}
                  </>
                : <>
                    {tr('Le registre ne répond pas.', 'The register is not answering.')}<br />
                    {tr('Reviens dans un instant.', 'Come back shortly.')}
                  </>}
            </p>
            {/* Le réseau pendu ne prévient pas de son retour. */}
            {reseau === 'muet' && (
              <button type="button" className="geste" onClick={() => { jouer('clic'); window.dispatchEvent(new Event('online')) }}>
                {tr('Réessayer', 'Try again')}
              </button>
            )}
          </div>
        )}

        {/* ── LA FEUILLE DU JOUR ── l'écho en tête, et le vers qu'on y ajoute. */}
        {etat && !aEcrit && !etat.scelle && (
          <section>
            <Feuillet plis={Math.min(etat.mains, 4)} serre={serre} style={{ margin: '0 -4px' }}>
              <Bande>
                <div style={{ ...mono, fontSize: 19 }}>
                  {etat.mains === 0 ? tr('L’amorce du jour', 'Today’s seed') : tr('L’écho', 'The echo')}
                </div>
                <div className="titre-page" style={{ fontSize: corpsDuTitre(etat.echo, 62, { part: 0.86 }), margin: '4px 0 12px -0.045em', overflowWrap: 'anywhere' }}>
                  {etat.echo}
                </div>
                <input
                  ref={champ}
                  {...CLAVIER_VERS}
                  value={texte}
                  onChange={e => { setTexte(e.target.value); if (erreur) setErreur(null) }}
                  onKeyDown={e => { if (e.key === 'Enter') envoyer() }}
                  placeholder={tr('Écris ton vers', 'Write your line')}
                  className="champ-carnet champ-bande w-full"
                  aria-label={tr('Ton vers', 'Your line')}
                />
                {erreur && <p {...zoneVivante} style={{ ...phrase, fontSize: 19, lineHeight: 1.25, margin: '10px 0 0' }}>{erreur}</p>}
              </Bande>
            </Feuillet>
            <p style={{ ...mono, display: serre ? 'none' : undefined, fontSize: 17, lineHeight: 1.25, margin: '14px 0 18px' }}>
              {etat.mains === 0
                ? tr('Personne n’a encore écrit. Tu ouvres le poème.', 'No one has written yet. You open the poem.')
                : tr(`${etat.mains} ${etat.mains > 1 ? 'mains sont passées' : 'main est passée'}. Tu seras la ${ordinal(etat.rang)}.`,
                     `${etat.mains} ${etat.mains > 1 ? 'hands have passed' : 'hand has passed'}. You will be the ${ordinal(etat.rang)}.`)}
              <br />
              {tr(`Personne ne lira ton vers avant ${heureFermeture}.`, `No one will read your line before ${heureFermeture}.`)}
            </p>
          </section>
        )}

        {/* ── TU AS ÉCRIT ── le rendez-vous est pris. */}
        {etat && aEcrit && etat.monVers && (
          <section>
            <h2 style={{ ...rubrique, margin: '18px 0 4px' }}>{tr('Ton vers', 'Your line')}</h2>
            <p style={{ ...phrase, fontSize: 32, lineHeight: 1.1, margin: 0 }}>{etat.monVers.texte}</p>
            {/*
              L'HEURE LOCALE, et non « minuit » : le poème se ferme à minuit
              UTC, soit 2 h à Lamastre l'été et 17 h en Californie.
            */}
            <p style={{ ...phrase, fontSize: 19, lineHeight: 1.3, margin: '16px 0 8px' }}>
              {tr(
                `Tu es la ${ordinal(etat.monVers.rang)} main du poème. Il se referme à ${heureFermeture}, et tu sauras alors entre qui le sort t’a mise.`,
                `You are the ${ordinal(etat.monVers.rang)} hand of the poem. It closes at ${heureFermeture}, and you will learn then between whom chance placed you.`,
              )}
            </p>
            {/* L'annonce ne se propose que si l'appareil sait notifier. */}
            {(annonce === 'proposable' || annonce === 'demande') && (
              <button type="button" className="geste" onClick={demanderAnnonce} disabled={annonce === 'demande'}>
                {tr('M’écrire quand il sera achevé', 'Tell me when it is finished')}
              </button>
            )}
            {annonce === 'armee' && (
              <p {...zoneVivante} style={{ ...mono, fontSize: 19, margin: '10px 0' }}>
                {tr('On t’écrira', 'We will write to you')} {quandAnnonce(heureAnnonce(etat.jour, new Date()))}
              </p>
            )}
            {annonce === 'refusee' && (
              <p {...zoneVivante} style={{ ...mono, fontSize: 17, lineHeight: 1.25, margin: '10px 0' }}>
                {tr('Notifications refusées. Les réglages du téléphone les rouvrent.', 'Notifications declined. Your phone settings can reopen them.')}
              </p>
            )}
          </section>
        )}

        {/* ── LE POÈME ACHEVÉ ── il s'efface le temps d'écrire, clavier ouvert. */}
        {hier && (
          <section key={hier.jour} ref={haut} style={{ display: serre ? 'none' : undefined, marginTop: 30, scrollMarginTop: 'calc(var(--sa-top) + 16px)' }}>
            <hr className="border-0 m-0" style={{ borderTop: `4px solid ${encre}`, marginBottom: 12 }} />
            {/* Il reçoit le focus au dépli : le bouton disparaît sous le doigt. */}
            <h2 ref={titrePoeme} tabIndex={-1} className="titre-page" style={{ fontSize: corpsDuTitre(tr('Le poème achevé', 'The finished poem'), 56), margin: '0 0 14px', outline: 'none' }}>
              {hier.jour === dernier ? tr('Le poème achevé', 'The finished poem') : tr('Dans l’almanach', 'From the almanac')}
            </h2>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, minHeight: 34 }}>
              <span style={{ ...mono, fontSize: 17 }}>
                {dateAlmanach(hier.jour)} · {hier.vers.length} {hier.vers.length > 1 ? tr('vers', 'lines') : tr('vers', 'line')}
                {' · '}
                {hier.vers.filter(v => !v.voix).length} {tr('mains', 'hands')}
              </span>
              {dernier && hier.jour !== dernier && (
                <button type="button" className="geste" onClick={() => { const c = jours.find(j => j.jour === dernier); if (c) void ouvrirJour(c) }}>
                  {tr('Le dernier', 'The latest')}
                </button>
              )}
            </div>
            <p style={{ ...phrase, fontSize: 24, lineHeight: 1.15, margin: '0 0 14px' }}>{hier.amorce}</p>

            <div style={{ margin: '0 calc(-1 * var(--marge))' }}>
              {!deplie ? (
                <FeuilletPlie
                  vers={fenetre.length}
                  titre={tr('Déplier', 'Unfold')}
                  libelle={tr('Déplier le poème', 'Unfold the poem')}
                  onOuvrir={() => { vue.current.touche = true; jouer('clic'); vibrer('devoilement'); focaliserPoeme.current = true; setDeplie(true) }}
                />
              ) : (
                /*
                  Une fois déplié, le poème reste touchable : on retire les
                  noms pour LIRE. Ce n'est pas un bouton, et c'est voulu : il en
                  contient. La commande accessible est « Coutures », dessous.
                */
                <div onClick={revele ? () => { jouer('clic'); setCoutures(c => !c) } : undefined} style={{ cursor: revele ? 'pointer' : undefined }}>
                  <PoemeDevoile
                    key={toutVoir ? 'entier' : 'fenetre'}
                    lignes={fenetre.map(v => v.texte)}
                    actif
                    pose={pose}
                    lance
                    onPliPose={() => vibrer('tick')}
                    onFini={() => { setRevele(true); marquerDeplie(hier.jour) }}
                    // Les noms viennent après le dernier vers : c'est la promesse
                    // du jeu, et ils se démontent quand on veut lire le poème nu.
                    apres={revele && coutures ? couture : undefined}
                    cadavre={cadavreDuPoeme(idJour(langue, hier.jour))}
                    couverture={<CouvertureDuPli titre={tr('Déplier', 'Unfold')} />}
                    papier={papierDeLAffiche(bg, encre)}
                    style={{ color: encre }}
                  />
                </div>
              )}
            </div>

            {revele && (
              <>
                <div className="gestes" style={{ marginTop: 10 }}>
                  <button type="button" className="geste" aria-pressed={coutures} onClick={() => { jouer('clic'); setCoutures(c => !c) }}>
                    {tr('Coutures', 'Seams')}
                  </button>
                  <button type="button" className="geste" onClick={partagerLePoeme} disabled={partage.enCours}>
                    {partage.libelle(tr('Partager', 'Share'))}
                  </button>
                </div>
                {partiel && (
                  <button
                    type="button" className="btn-second"
                    onClick={() => {
                      jouer('clic')
                      vue.current.touche = true
                      // La feuille s'ouvre davantage : on vient de le demander,
                      // le dépli est la réponse au geste.
                      setPose(false); setRevele(false); setToutVoir(true)
                    }}
                  >
                    {tr(`Lire le poème entier, ${hier.vers.length} vers`, `Read the whole poem, ${hier.vers.length} lines`)}
                  </button>
                )}
              </>
            )}
          </section>
        )}

        {/* ── L'ALMANACH ── un jour manqué reste ici, plié. */}
        {autresJours.length > 0 && (
          <nav aria-label={tr('Almanach des poèmes du jour', 'Almanac of daily poems')} style={{ display: serre ? 'none' : undefined, margin: '34px 0 12px' }}>
            <div className="double-filet sommaire">
              <h2 className="sommaire-titre">{tr('L’almanach', 'The almanac')}</h2>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {autresJours.map((j, i) => (
                  <li key={j.id} style={{ borderTop: i ? `1px solid ${encre}` : undefined }}>
                    <button
                      type="button"
                      onClick={() => void ouvrirJour(j)}
                      disabled={!!ouverture}
                      style={{ width: '100%', display: 'flex', alignItems: 'baseline', gap: 14, textAlign: 'left', background: 'none', border: 'none', padding: '9px 0 11px', minHeight: 44, color: 'inherit', cursor: ouverture ? 'wait' : 'pointer' }}
                    >
                      <span style={{ ...mono, fontSize: 17, flexShrink: 0, minWidth: '4.6em' }}>{dateAlmanach(j.jour)}</span>
                      <span style={{ ...phrase, fontSize: 21, lineHeight: 1.15 }}>
                        {j.amorce}{ouverture === j.jour && <span className="points-attente" aria-hidden />}
                      </span>
                    </button>
                    {/* Ni gardé ici, ni reçu : on le dit là où l'on a touché. */}
                    {echecJour === j.jour && (
                      <p {...zoneVivante} style={{ ...mono, fontSize: 17, margin: '0 0 10px' }}>
                        {horsLigne()
                          ? tr('Pas de réseau, et ce jour n’est pas gardé ici.', 'No network, and this day is not kept here.')
                          : tr('Le registre ne répond pas.', 'The register is not answering.')}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        )}

        {/* ── L'ACTION ── au bas de la page, comme partout. Posée dans sa
            section, elle flottait à mi-hauteur, le poème d'hier dessous. */}
        {etat && !aEcrit && !etat.scelle && (
          <>
            <div style={{ flex: serre ? '0 0 12px' : '1 0 18px' }} />
            <BarreAction style={serre ? { marginTop: 0 } : undefined}>
              <Action onClick={envoyer} disabled={envoi || !texte.trim()} note={envoi ? tr('on la pose', 'placing it') : tr('ma main', 'my hand')}>
                {tr('Donner', 'Give')}
              </Action>
            </BarreAction>
          </>
        )}
        {etat && aEcrit && etat.monVers && (
          <>
            <div style={{ flex: '1 0 24px' }} />
            <BarreAction>
              <Action onClick={() => { jouer('clic'); navigate('/config') }} note={tr('un cadavre écrit', 'a written cadavre')}>
                {tr('En attendant', 'Meanwhile')}
              </Action>
            </BarreAction>
          </>
        )}
      </div>
    </PageTransition>
  )
}
