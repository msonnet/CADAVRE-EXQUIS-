import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import { getStructure, reconstruirePoeme } from '../structures'
import { chargerPoemes, sauvegarderIllustration } from '../db'
import type { ConfigPartie, Poeme } from '../types'
import { useSound } from '../hooks/useSound'
import { genererIllustration } from '../api/illustration'
import { corrigerAccords } from '../api/corriger'
import { useReve, cadavreDuPoeme } from '../reve'
import RevealAssemblageTexte from '../components/RevealAssemblageTexte'
import PoemeDevoile from '../components/PoemeDevoile'
import { papierDeLAffiche } from '../lib/papier'
import TutorielCoach from '../components/TutorielCoach'
import { useTutoriel, TUTORIEL_TOTAL, T_FIN_REVEL, T_FIN_SUITE, T_BIBLIO } from '../hooks/useTutoriel'
import { vibrer } from '../utils/haptics'
import { Action, BarreAction, EnTete, mention } from '../components/Interface'
import { mono, phrase } from '../lib/typo'
import ImagePleinEcran from '../components/ImagePleinEcran'
import CouvertureDuPli from '../components/CouvertureDuPli'
import { tr, langueActuelle } from '../i18n'
import MurAbonnement from '../components/MurAbonnement'
import SoldeEncrier from '../components/SoldeEncrier'
import { attribution, cousuPar, libelleMorceaux } from '../lib/attribution'
import EtiquetteReserve from '../components/EtiquetteReserve'
import { zoneVivante } from '../lib/a11y'
import { ouvrirTable } from '../lib/lancerTable'
import { lignesDuFeuillet } from '../lib/plis'
import MainsDuVers from '../components/MainsDuVers'
import { usePartage } from '../hooks/usePartage'
import BoutonRecolte from '../components/BoutonRecolte'
import type { Refus } from '../lib/acces'

const STYLES = langueActuelle() === 'en' ? [
  { id: 'aquarelle',           label: 'Watercolor' },
  { id: 'fusain',              label: 'Charcoal' },
  { id: 'huile',               label: 'Oil painting' },
  { id: 'encre',               label: 'India ink' },
  { id: 'gravure',             label: 'Engraving' },
  { id: 'hyperrealisme',       label: 'Hyperrealism' },
  { id: 'collage_surrealiste', label: 'Surrealist collage' },
  { id: 'libre',               label: 'Free' },
] : [
  { id: 'aquarelle',           label: 'Aquarelle' },
  { id: 'fusain',              label: 'Fusain' },
  { id: 'huile',               label: "Peinture à l'huile" },
  { id: 'encre',               label: 'Encre de Chine' },
  { id: 'gravure',             label: 'Gravure' },
  { id: 'hyperrealisme',       label: 'Hyperréalisme' },
  { id: 'collage_surrealiste', label: 'Collages surréalistes' },
  { id: 'libre',               label: 'Libre' },
]

// Lu à l'appel, comme dans PoemeDevoile : le réglage peut changer en cours de route.
const mouvementReduit = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function FinDePartie() {
  const navigate = useNavigate()
  const location = useLocation()
  const seance = useReve()
  const [poeme, setPoeme] = useState<Poeme | null>(
    (location.state as { poeme?: Poeme } | null)?.poeme ?? null
  )
  // La table qui vient de jouer — absente après la Découverte et l'Atelier,
  // qui ne se rejouent pas « à la même table ».
  const table = (location.state as { table?: ConfigPartie } | null)?.table ?? null
  const aPlusieurs = !!table && table.joueursHumains > 1
  const [relance, setRelance] = useState(false)
  const [activeSection, setActiveSection] = useState<'recueil' | 'coutures' | 'image' | null>(null)
  // À plusieurs mains, les coutures se dévoilent une à une, au toucher et
  // dans l'ordre des cases — on devine avant de savoir. Elles s'ouvraient
  // d'un bloc : autour de la table, la question « qui a écrit ça ? » était
  // tranchée avant d'avoir été posée. Seul, il n'y a rien à deviner.
  const [devoilees, setDevoilees] = useState(0)
  const voiles = useRef<(HTMLElement | null)[]>([])
  const focusApres = useRef<number | null>(null)
  const [revealReady, setRevealReady] = useState(false)
  /*
    Trois instants, dans cet ordre, et la page n'en connaissait qu'un.

    Les délais de la page couraient depuis son MONTAGE, donc sous le rideau
    d'assemblage : quand il se levait, « SCELLER AU RECUEIL », PARTAGER et
    NOUVELLE PARTIE étaient déjà là, pleins, au-dessus d'une carte encore
    vide — l'invitation à quitter le poème arrivait avant lui. Et le titre
    du rideau, « Le cadavre se reconstitue… », traversait la carte en
    surimpression pendant son demi-seconde de sortie.

      — `rideauLeve` : le rideau est SORTI, pas seulement congédié. Le titre
        frappe et l'encre commence à cet instant, sur une page nette.
      — `poemeFini` : le dernier mot est posé (ou le joueur a touché pour
        abréger). Les actions montent alors, et pas avant.
      — `coachPret` : le guide s'ouvre un temps après, jamais pendant
        l'écriture. Toucher son bouton pendant l'encre posait tout le poème
        d'un coup, puisque PoemeDevoile écoute l'appui en capture.
  */
  const [rideauLeve, setRideauLeve] = useState(false)
  const [poemeFini, setPoemeFini] = useState(false)
  const [coachPret, setCoachPret] = useState(false)
  const titreRef = useRef<HTMLHeadingElement>(null)
  const [illustrationUrl, setIllustrationUrl] = useState<string | null>(null)
  const [styleChoisi, setStyleChoisi] = useState<string | null>(null)
  const [promptLibre, setPromptLibre] = useState('')
  const [generatingIllustration, setGeneratingIllustration] = useState(false)
  const [erreurIllustration, setErreurIllustration] = useState<string | null>(null)
  const [refus, setRefus] = useState<Refus | null>(null)
  // Le solde se relit à la RETOMBÉE de la génération, jamais au montage : un
  // chiffre affiché juste avant que l'image soit décomptée serait périmé
  // sous les yeux du joueur.
  const [soldeRelu, setSoldeRelu] = useState(0)
  const generationPrecedente = useRef(false)
  // Dernier style demandé — le mur le rejoue une fois l'abonnement ouvert
  const styleChoisiRef = useRef<string | null>(null)
  const [promptVisuel, setPromptVisuel] = useState<string | null>(null)
  const [promptVisible, setPromptVisible] = useState(false)
  const [texteCorrige, setTexteCorrige] = useState<string | null>(null)
  const correctionPromise = useRef<Promise<string> | null>(null)
  const [pleinEcran, setPleinEcran] = useState(false)
  const partage = usePartage({ libelleCopie: tr('Poème copié', 'Poem copied') })
  const { jouer } = useSound()

  // Le geste qui dévoile une couture rend le focus à la suivante ; sans
  // cela il tombait sur BODY, le bouton venant de disparaître.
  useEffect(() => {
    if (focusApres.current === null) return
    voiles.current[focusApres.current]?.focus()
    focusApres.current = null
  }, [devoilees])

  const encre = seance?.ambiance.ink ?? '#0f0805'
  const bg = seance?.ambiance.bg ?? '#f0e4cc'
  const { etape: tutEtape, actif: tutActif, avancer: tutAvancer, allerA: tutAllerA, terminer: tutTerminer } = useTutoriel()

  // La sortie du rideau prévient d'elle-même (`onExitComplete`). Le filet :
  // une animation suspendue — onglet en arrière-plan — ne doit pas garder
  // le poème sous clé.
  useEffect(() => {
    if (!revealReady || rideauLeve) return
    const t = setTimeout(() => setRideauLeve(true), 900)
    return () => clearTimeout(t)
  }, [revealReady, rideauLeve])

  // Le titre reçoit le focus au lever du rideau : le lecteur d'écran
  // annonce enfin que le poème est arrivé, et la lecture part de là.
  useEffect(() => {
    if (rideauLeve) titreRef.current?.focus({ preventScroll: true })
  }, [rideauLeve])

  useEffect(() => {
    if (!poemeFini) return
    const t = setTimeout(() => setCoachPret(true), 600)
    return () => clearTimeout(t)
  }, [poemeFini])

  const onPoemeFini = useCallback(() => setPoemeFini(true), [])

  useEffect(() => {
    if (!poeme) {
      chargerPoemes()
        .then(ps => { if (ps.length > 0) setPoeme(ps[0]) })
        .catch(console.error)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (poeme?.illustration) {
      setIllustrationUrl(poeme.illustration.url)
      setStyleChoisi(poeme.illustration.style)
    }
  }, [poeme?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!poeme) return
    let cancelled = false
    const structure = getStructure(poeme.structureId)
    const brut = reconstruirePoeme(poeme.cases, structure)
    setTexteCorrige(null)
    const blocs = poeme.cases.map((c, i) => ({
      texte: c.texte,
      type: structure.cases[i]?.type ?? 'libre',
    }))
    const p = corrigerAccords(brut, poeme.structureId, blocs)
    correctionPromise.current = p
    p.then(t => { if (!cancelled) setTexteCorrige(t) })
    return () => { cancelled = true }
  }, [poeme?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (generationPrecedente.current && !generatingIllustration) setSoldeRelu(v => v + 1)
    generationPrecedente.current = generatingIllustration
  }, [generatingIllustration])

  function choisirStyle(style: string) {
    if (!poeme || generatingIllustration) return
    styleChoisiRef.current = style
    setStyleChoisi(style)
    setErreurIllustration(null)
    setGeneratingIllustration(true)
    const structure = getStructure(poeme.structureId)
    const texte = reconstruirePoeme(poeme.cases, structure)
    const pl = promptLibre.trim() || undefined
    genererIllustration(texte, style, pl)
      .then(({ url, promptVisuel: pv, reason, refus: refuse }) => {
        // Encrier sec : on ouvre le mur au lieu d'une erreur sèche
        if (refuse) {
          setRefus(refuse)
          setStyleChoisi(null)
          setGeneratingIllustration(false)
          return
        }
        if (url) {
          setIllustrationUrl(url)
          if (pv) setPromptVisuel(pv)
          const illustration = { url, style, promptLibre: pl, promptUtilise: texte, dateGeneration: Date.now() }
          sauvegarderIllustration(poeme.id, illustration).catch(console.error)
          // On NE lève pas l'attente ici : c'est `onLoad` de l'image qui s'en
          // charge. Voir la note sur le drapeau, plus bas dans le rendu.
          // Sauf si le serveur rend exactement l'image déjà affichée —
          // `onLoad` ne se déclencherait pas et l'attente ne finirait jamais.
          if (url === illustrationUrl) setGeneratingIllustration(false)
          return
        } else {
          const msg = reason === 'not_configured'
            ? tr("Génération d'images non configurée (clé FAL_KEY manquante)", 'Image generation not configured (missing FAL_KEY)')
            : reason === 'timeout'
            ? tr('La génération a pris trop de temps. Réessaie', 'Generation took too long. Try again')
            : reason === 'contenu_refuse'
            ? tr('Cette image a été écartée par le filtre. Essaie un autre style', 'This image was held back by the filter. Try another style')
            : tr('Illustration indisponible. Réessaie dans un instant', 'Illustration unavailable. Try again in a moment')
          setErreurIllustration(msg)
          setStyleChoisi(null)
        }
        setGeneratingIllustration(false)
      })
      // Un `then` qui jette laisserait « EN COURS… » à vie : le repli est ici.
      .catch(() => {
        setErreurIllustration(tr(
          'Illustration indisponible. Réessaie dans un instant',
          'Illustration unavailable. Try again in a moment',
        ))
        setGeneratingIllustration(false)
      })
  }

  /**
   * Relancer après un échec.
   *
   * `styleChoisi` est remis à null quand la génération échoue — la relance
   * lisait donc null et ne faisait rien. Le style demandé survit dans la
   * référence, qui existait déjà pour rejouer la demande après l'abonnement.
   */
  function relancer() {
    const style = styleChoisi ?? styleChoisiRef.current
    if (style) choisirStyle(style)
  }

  /**
   * Une autre partie, à la même table.
   *
   * La soirée se joue par parties successives, et le geste qui la continuait
   * était un lien de 13 px vers des préparatifs remis à zéro. Les mêmes
   * mains, les mêmes prénoms, les mêmes règles — et la même porte que les
   * préparatifs : une table où une voix écrit se règle à son ouverture, le
   * raccourci ne contourne pas l'encrier.
   */
  async function memeTable() {
    if (!table || relance) return
    jouer('demarrage')
    setRelance(true)
    const refuse = await ouvrirTable(table)
    setRelance(false)
    if (refuse) { setRefus(refuse); return }
    navigate('/jeu')
  }

  /*
    Les deux gestes que le guide propose après le premier poème. Le guide
    reprend ensuite au recueil (`T_BIBLIO`) : celui qui rejoue tout de suite
    le retrouvera là, en y venant — le rendez-vous du poème du jour, à la
    toute fin, n'est pas perdu pour avoir choisi de rejouer.
  */
  function encoreUne() {
    tutAllerA(T_BIBLIO)
    if (table) { void memeTable(); return }
    navigate('/config')
  }

  function aPlusieursIci() {
    tutAllerA(T_BIBLIO)
    navigate('/config?mains=2')
  }

  if (!poeme) {
    return (
      <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
        <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
          <EnTete retour={tr('Accueil', 'Home')} onRetour={() => navigate('/')} />
          <p style={{ ...phrase, fontSize: 22, margin: '26px 0' }}>{tr('Aucun poème en cours.', 'No poem in progress.')}</p>
          <BarreAction>
            <Action onClick={() => navigate('/config')}>{tr('Écrire', 'Write')}</Action>
          </BarreAction>
        </div>
      </PageTransition>
    )
  }

  const structure = getStructure(poeme.structureId)
  const texte = reconstruirePoeme(poeme.cases, structure)
  // Une phrase se déplie un fragment par bande — un pli par main
  // (`lib/plis.ts`). Les vers, eux, sont déjà une main par ligne. Chaque
  // ligne sait de quelle case elle vient : c'est là que sa couture se pose.
  const feuillet = lignesDuFeuillet(poeme.structureId, poeme.cases.map(c => c.texte), texteCorrige)
  const lignes = feuillet.lignes
  const voixCount = poeme.cases.length
  const cadavre = cadavreDuPoeme(poeme.id)
  const couturesOuvertes = activeSection === 'coutures'

  /*
    Les coutures se posent SUR le poème, sous chaque vers — la forme que le
    poème du jour a trouvée. Elles ouvraient sous la carte une seconde liste
    qui recopiait chaque vers, avec sa fonction de structure (« X — toi »)
    et un bouton « ◇ GARDER » par ligne : un atelier de onze vers
    s'affichait deux fois de suite, et les noms arrivaient loin sous le pli.

    Elles se DÉMONTENT au lieu de se replier : un texte clippé reste lu par
    le lecteur d'écran et trouvé par la recherche de la page.
  */
  function couture(j: number): React.ReactNode {
    if (!couturesOuvertes || !poeme) return null
    const i = feuillet.cases[j]
    const c = poeme.cases[i]
    if (!c) return null
    const iaNum = c.voixSlot ?? poeme.cases.slice(0, i).filter(x => x.auteur === 'ia').length + 1
    // Voilée tant que la table ne l'a pas demandée ; seule la SUIVANTE se
    // touche, pour que l'ordre des cases tienne.
    const voilee = aPlusieurs && i >= devoilees
    const suivante = voilee && i === devoilees
    return (
      <motion.div
        data-couture
        initial={mouvementReduit() ? false : { opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.05 + Math.min(j, 12) * 0.05, duration: 0.25, ease: 'easeOut' }}
        style={{ margin: '4px 0 10px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px 10px', flexWrap: 'wrap' }}>
          {suivante ? (
            <button
              type="button"
              ref={el => { voiles.current[i] = el }}
              onClick={() => { focusApres.current = i + 1; setDevoilees(i + 1) }}
              aria-label={tr(`Dévoiler qui a écrit le morceau ${i + 1}`, `Reveal who wrote piece ${i + 1}`)}
              style={{ ...mono, fontSize: 19, lineHeight: 1, padding: '6px 11px 8px', border: 'none', background: 'var(--reve-ink)', color: 'var(--reve-bg)', cursor: 'pointer' }}
            >
              {tr('Qui ?', 'Who?')}
            </button>
          ) : voilee ? (
            <span aria-hidden="true" style={{ height: 3, width: 44, background: 'var(--reve-ink)', margin: '14px 0' }} />
          ) : (
            <span
              ref={el => { voiles.current[i] = el }}
              tabIndex={-1}
              style={{ ...mono, fontSize: 17, lineHeight: 1.15, outline: 'none' }}
            >
              {attribution(c, iaNum)}
            </span>
          )}
          {c.fallback && !voilee && <EtiquetteReserve voixNom={c.voixNom} />}
          <BoutonRecolte
            texte={c.texte}
            poemeId={poeme.id}
            poemeTitre={poeme.titre}
            datePoeme={poeme.dateCreation}
            signature={attribution(c, iaNum)}
            nbVoix={c.nbVoix}
            auteur={c.auteur}
          />
        </div>
        {c.mains?.length && !voilee ? <MainsDuVers mains={c.mains} /> : null}
      </motion.div>
    )
  }

  async function partager() {
    if (!poeme || partage.enCours) return
    const textePartage = texteCorrige ?? (correctionPromise.current ? await correctionPromise.current : texte)
    await partage.partager({
      type: 'poeme',
      titre: poeme.titre ?? '',
      texte: textePartage,
      imageDataUrl: illustrationUrl || undefined,
      bg, ink: encre,
      date: poeme.dateCreation,
      seed: poeme.id,
    })
  }

  const labelStyle = STYLES.find(s => s.id === styleChoisi)?.label

  return (
    <>
      {/* ── SÉQUENCE D'ASSEMBLAGE THÉÂTRALE ── */}
      <AnimatePresence onExitComplete={() => setRideauLeve(true)}>
        {!revealReady && poeme && (
          <RevealAssemblageTexte
            cadavre={cadavre}
            libelle={libelleMorceaux(poeme.structureId, voixCount)}
            jouerClimax={() => jouer('revelation')}
            onTermine={() => setRevealReady(true)}
          />
        )}
      </AnimatePresence>
      <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">

      {/* ── LE MUR ── */}
      <MurAbonnement
        visible={refus !== null}
        acte={refus?.acte ?? 'image_pro'}
        motif={refus?.motif ?? 'essai_epuise'}
        plafond={refus?.plafond}
        onFermer={() => setRefus(null)}
        onEncrierRempli={() => {
          const acte = refus?.acte
          setRefus(null)
          if (acte === 'partie_ia') { memeTable(); return }
          if (styleChoisiRef.current) choisirStyle(styleChoisiRef.current)
        }}
      />

      <ImagePleinEcran
        visible={pleinEcran} url={illustrationUrl} legende={labelStyle}
        alt={tr('Illustration du poème en plein écran', 'Poem illustration, full screen')}
        onFermer={() => setPleinEcran(false)}
      />

      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">

        <EnTete retour={tr('Accueil', 'Home')} onRetour={() => navigate('/')}>
          <span>{new Date(poeme.dateCreation).toLocaleDateString(tr('fr-FR', 'en-GB'), { day: 'numeric', month: 'long' })}</span>
        </EnTete>

        {/* Le titre est imprimé au dos de la feuille ; celui-ci est pour
            l'oreille. Il reçoit le focus quand le rideau est sorti. */}
        <h1 ref={titreRef} tabIndex={-1} className="sr-only">{tr('Le cadavre est exquis', 'The corpse is exquisite')}</h1>

        {/* ── LA FEUILLE ──
            Elle arrive fermée, on la déplie au doigt (`FeuillePliee`,
            maquette validée le 11 novembre) — et c'est l'affiche qu'on
            découvre, pli après pli. Muette : « définitivement le son ne me
            convient pas » (l'auteur, 11 novembre). */}
        <motion.article
          id="feuillet-fin"
          aria-label={tr('Le poème', 'The poem')}
          initial={false}
          animate={{ opacity: rideauLeve ? 1 : 0 }}
          transition={{ duration: 0.2 }}
          style={{ position: 'relative', margin: '0 calc(-1 * var(--marge))' }}
        >
          <PoemeDevoile
            lignes={lignes}
            actif={rideauLeve}
            onFini={onPoemeFini}
            onPliPose={() => vibrer('tick')}
            apres={couture}
            cadavre={cadavre}
            couverture={<CouvertureDuPli titre={tr('Le cadavre est exquis', 'The corpse is exquisite')} />}
            papier={papierDeLAffiche(bg, encre)}
            // Le pied est écrit sur le dernier volet : il arrive avec lui.
            pied={
              <p style={{ ...phrase, fontSize: 19, lineHeight: 1.3, margin: '10px 0 0' }}>
                {cousuPar(poeme.cases)}
              </p>
            }
            style={{ color: encre }}
          />

          {/* À plusieurs, les coutures se dévoilent une à une : la dernière
              dévoilée est dite au lecteur d'écran, et tout se lève d'un geste. */}
          {couturesOuvertes && aPlusieurs && (
            <>
              <p className="sr-only" {...zoneVivante}>
                {devoilees > 0 && devoilees <= poeme.cases.length
                  ? (() => {
                      const k = devoilees - 1
                      const ck = poeme.cases[k]
                      const n = ck.voixSlot ?? poeme.cases.slice(0, k).filter(x => x.auteur === 'ia').length + 1
                      return `${k + 1} — ${attribution(ck, n)}`
                    })()
                  : ''}
              </p>
              {devoilees < poeme.cases.length && (
                <button type="button" className="geste" onClick={() => setDevoilees(poeme.cases.length)} style={{ marginLeft: 'var(--marge)' }}>
                  {tr('Tout dévoiler', 'Reveal all')}
                </button>
              )}
            </>
          )}
        </motion.article>

        {/*
          Tout ce qui suit attend que le poème ait parlé — le dernier mot
          posé, ou l'appui qui abrège. Absent du document jusque-là, et non
          seulement transparent : un bouton invisible se presse quand même,
          et le lecteur d'écran l'annoncerait avant le poème.
        */}
        {poemeFini && (
        <motion.div
          className="flex flex-col flex-1"
          initial={mouvementReduit() ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
        >

        {/* ── L'IMAGE, quand elle existe ── collée d'un bord à l'autre. */}
        {illustrationUrl && (
          <div style={{ margin: '22px calc(-1 * var(--marge)) 0' }}>
            <button
              type="button"
              onClick={() => !generatingIllustration && setPleinEcran(true)}
              aria-label={tr("Voir l'illustration en plein écran", 'View the illustration full screen')}
              style={{ display: 'block', background: 'none', border: 'none', padding: 0, cursor: generatingIllustration ? 'default' : 'zoom-in', width: '100%' }}
            >
              {/*
                C'est l'image qui lève l'attente, pas la promesse réseau : quand
                la normalisation échoue (CORS, canvas indisponible) on affiche
                l'URL distante brute, l'image se charge après coup, et sans
                `onLoad` l'attente se lèverait sur un cadre vide.
              */}
              <img
                src={illustrationUrl}
                alt={tr('Illustration du poème', 'Poem illustration')}
                onLoad={() => setGeneratingIllustration(false)}
                onError={() => {
                  setGeneratingIllustration(false)
                  setErreurIllustration(tr(
                    "L'illustration ne s'est pas chargée. Réessaie",
                    'The illustration failed to load. Try again',
                  ))
                }}
                style={{ display: 'block', width: '100%', opacity: generatingIllustration ? 0.3 : 1 }}
              />
            </button>
            {!generatingIllustration && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px var(--marge) 0', minHeight: 44 }}>
                <span style={mention}>{labelStyle}</span>
                {promptVisuel && (
                  <button type="button" className="geste" aria-expanded={promptVisible} onClick={() => setPromptVisible(v => !v)} style={{ fontSize: 16 }}>
                    {promptVisible ? tr('Masquer la consigne', 'Hide the prompt') : tr('Lire la consigne', 'Read the prompt')}
                  </button>
                )}
              </div>
            )}
            {promptVisuel && promptVisible && !generatingIllustration && (
              <p style={{ ...phrase, padding: '0 var(--marge)', margin: '2px 0 0' }}>{promptVisuel}</p>
            )}
          </div>
        )}

        {/* ── L'ATTENTE ── le fondu de sortie est court : l'étiquette restait
            un demi-tour de seconde au-dessus de l'image finie. */}
        <AnimatePresence>
          {generatingIllustration && (
            <motion.p
              key="attente"
              role="status"
              aria-live="polite"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ opacity: { duration: 0.18 } }}
              style={{ ...phrase, fontSize: 24, margin: '22px 0 0' }}
            >
              <span className="sr-only">{tr("Génération de l'illustration en cours", 'Generating the illustration')}. </span>
              {labelStyle}, {tr('en cours', 'in progress')}<span className="points-attente" aria-hidden />
            </motion.p>
          )}
        </AnimatePresence>

        {/* ── LES GESTES ──
            Un seul `activeSection` gouverne coutures et image : elles sont
            exclusives. `aria-controls` dit ce que chacune ouvre — les
            coutures vivent dans la feuille, c'est elle qu'il désigne. */}
        <div className="gestes" style={{ marginTop: 'auto', paddingTop: 18 }}>
          <button type="button" className="geste" onClick={partager} disabled={partage.enCours}>
            {partage.libelle(tr('Partager', 'Share'))}
          </button>
          <button
            type="button" className="geste"
            onClick={() => setActiveSection(s => s === 'coutures' ? null : 'coutures')}
            aria-expanded={couturesOuvertes}
            aria-controls="feuillet-fin"
          >
            {tr('Coutures', 'Seams')}
          </button>
          <button
            type="button" className="geste"
            onClick={() => setActiveSection(s => s === 'image' ? null : 'image')}
            aria-expanded={activeSection === 'image'}
            aria-controls="panneau-image"
          >
            {tr('Illustrer', 'Illustrate')}
          </button>
          {/* À plusieurs, rejouer est l'action de la page : c'est la relance
              que la table attend. Le poème est au recueil depuis son dernier
              mot ; le lien y mène. */}
          {aPlusieurs ? (
            <button type="button" className="geste" onClick={() => navigate('/bibliotheque')}>
              {tr('Recueil', 'Collection')}
            </button>
          ) : (
            <button type="button" className="geste" onClick={() => (table ? memeTable() : navigate('/config'))} disabled={relance}>
              {tr('Rejouer', 'Replay')}
            </button>
          )}
        </div>

        {/* ── LE PANNEAU DE L'IMAGE ── */}
        {activeSection === 'image' && (
          <motion.div
            id="panneau-image"
            initial={mouvementReduit() ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18 }}
            style={{ margin: '6px 0 22px' }}
          >
            {/* Le solde se lit avant de choisir : le joueur apprenait la
                limite au refus, ce qui fait passer un modèle annoncé pour
                un piège. */}
            <SoldeEncrier acte="image_pro" encre={encre} relire={soldeRelu} style={{ marginBottom: 6 }} />

            <input
              type="text"
              value={promptLibre}
              onChange={e => setPromptLibre(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && promptLibre.trim()) choisirStyle(styleChoisi || 'libre') }}
              aria-label={tr('Une direction pour l’image, facultative', 'A direction for the image, optional')}
              placeholder={tr('Sombre et organique…', 'Dark and organic…')}
              className="champ-net"
            />
            {promptLibre.trim() && (
              <button type="button" className="btn-primaire w-full" onClick={() => choisirStyle(styleChoisi || 'libre')} style={{ marginTop: 10 }}>
                {tr('Illustrer avec cette direction', 'Illustrate with this direction')}
              </button>
            )}

            {erreurIllustration && (
              <p role="alert" style={{ ...phrase, margin: '14px 0 0' }}>{erreurIllustration}</p>
            )}

            {!generatingIllustration && (
              <>
                {/* Relancer — après une image, mais aussi après un échec. */}
                {(illustrationUrl || erreurIllustration) && (
                  <button type="button" className="btn-second" onClick={relancer} style={{ marginTop: 14, borderTopWidth: 0 }}>
                    {tr('Relancer', 'Retry')}
                  </button>
                )}
                <div className="choix-grille" style={{ marginTop: 14 }}>
                  {STYLES.map(s => (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={styleChoisi === s.id && !!illustrationUrl}
                      onClick={() => choisirStyle(s.id)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </motion.div>
        )}

        {/* Une autre table, par les préparatifs : ils se souviennent de la dernière. */}
        {table && (
          <button type="button" className="btn-second" onClick={() => navigate('/config')}>
            {tr('Changer de table', 'Change the table')}
          </button>
        )}

        </motion.div>
        )}
        {poemeFini && (
        <BarreAction monte>
          {aPlusieurs ? (
            <Action onClick={memeTable} disabled={relance} note={tr('à la même table', 'at the same table')}>
              {tr('Rejouer', 'Replay')}
            </Action>
          ) : (
            <Action
              onClick={() => {
                // Le guide reprend au recueil, quel que soit le panneau ouvert.
                if (tutActif && tutEtape >= T_FIN_REVEL && tutEtape < T_BIBLIO) tutAllerA(T_BIBLIO)
                navigate('/bibliotheque')
              }}
              note={tr('au recueil', 'in the collection')}
            >
              {tr('Garder', 'Keep')}
            </Action>
          )}
        </BarreAction>
        )}

      </div>

      {/* ── TUTORIEL COACHES ── */}
      <TutorielCoach
        visible={tutActif && tutEtape === T_FIN_REVEL && coachPret}
        etape={T_FIN_REVEL} total={TUTORIEL_TOTAL}
        titre={tr('La révélation', 'The revelation')}
        corps={tr("Trois morceaux écrits sans se voir : voilà le poème que personne n'a décidé.", 'Three pieces written blind: a poem no one decided.')}
        onCompris={tutAvancer}
        onPasser={tutTerminer}
      />
      {/*
        La suite : rejouer, et d'abord à plusieurs. C'était la visite de
        l'IMAGE, du PARTAGE et du RECUEIL — trois panneaux qui faisaient
        visiter des fonctions déjà sous les yeux, et jamais ne proposaient
        de rejouer ni la soirée sur un même téléphone. Le recueil reste au
        bout du lien discret, pour poursuivre le guide.
      */}
      <TutorielCoach
        visible={tutActif && tutEtape === T_FIN_SUITE && coachPret}
        etape={T_FIN_SUITE} total={TUTORIEL_TOTAL}
        titre={tr('La suite', 'What next')}
        corps={tr(
          'Une autre, tout de suite. Ou ce soir, à plusieurs sur ce téléphone : chacun écrit sa bande sans voir celle du voisin.',
          'Another one, right away. Or tonight, with friends on this phone: each writes a strip without seeing the next one.',
        )}
        gestes={[
          { libelle: tr('Encore une', 'One more'), onClick: encoreUne },
          { libelle: tr('À plusieurs, sur ce téléphone', 'With friends, on this phone'), onClick: aPlusieursIci },
        ]}
        onCompris={() => { tutAvancer(); navigate('/bibliotheque') }}
        labelCompris={tr('Voir mon recueil', 'See my collection')}
        onPasser={tutTerminer}
      />

    </PageTransition>
    </>
  )
}
