import React, { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import { getStructure, reconstruirePoeme } from '../structures'
import { attribution, attributionEnMorceaux, cousuPar } from '../lib/attribution'
import EtiquetteReserve from '../components/EtiquetteReserve'
import MainsDuVers from '../components/MainsDuVers'
import LienVoix from '../components/LienVoix'
import BoutonRecolte from '../components/BoutonRecolte'
import { fonctionDeCase } from '../lib/reliure'
import MentionPublication from '../components/MentionPublication'
import { chargerPoeme, supprimerPoeme, mettreAJourTitre, marquerPublie } from '../db'
import { corrigerAccords } from '../api/corriger'
import type { Poeme } from '../types'
import { useSound } from '../hooks/useSound'
import { useReve, cadavreDuPoeme } from '../reve'
import { partagerVideoStory, partagerStory, exporterPDF } from '../utils/partager'
import { estNatif } from '../lib/emporter'
import { useAuth } from '../hooks/useAuth'
import { publierPoeme, PublicationRefusee } from '../lib/publier'
import TutorielCoach, { TutorielFete } from '../components/TutorielCoach'
import { useTutoriel, TUTORIEL_TOTAL, T_DETAIL } from '../hooks/useTutoriel'
import { Action, BarreAction, EnTete, Titre, mention } from '../components/Interface'
import ImagePleinEcran from '../components/ImagePleinEcran'
import { mono, phrase } from '../lib/typo'
import { tr, langueActuelle } from '../i18n'
import { lignesDuFeuillet } from '../lib/plis'
import { incipitDe } from '../lib/composition'
import PoemeDevoile from '../components/PoemeDevoile'
import FeuilletVoyageur from '../components/FeuilletVoyageur'
import { VOYAGE, part, lisse, reprendreVoyage, confierVoyage, type Relais } from '../lib/voyage'
import { papierDeLAffiche } from '../lib/papier'

// Lu à l'appel, comme dans PoemeDevoile : le réglage peut changer en cours de route.
const mouvementReduit = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const MEDIUMS: Record<string, string> = {
  aquarelle: tr('Aquarelle', 'Watercolor'), fusain: tr('Fusain', 'Charcoal'), huile: tr("Peinture à l'huile", 'Oil painting'),
  encre: tr('Encre de Chine', 'India ink'), gravure: tr('Gravure', 'Engraving'), hyperrealisme: tr('Hyperréalisme', 'Hyperrealism'),
  libre: tr('Libre', 'Free'), collage_surrealiste: tr('Collages surréalistes', 'Surrealist collage'),
}

export default function PoemeDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const seance = useReve()
  const [poeme, setPoeme] = useState<Poeme | null>(null)
  const [chargement, setChargement] = useState(true)
  // Les coutures s'ouvrent d'emblée quand on est venu les chercher —
  // « ⟡ COUTURES » depuis la carte du recueil pose `?coutures`. Un paramètre
  // d'URL et non un état de navigation : il survit au rechargement et se
  // partage, alors qu'un `state` disparaît dès qu'on recharge la page.
  const [casesVisibles, setCasesVisibles] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('coutures'),
  )
  const [texteCorrige, setTexteCorrige] = useState<string | null>(null)
  const [editionTitre, setEditionTitre] = useState(false)
  const [titreDraft, setTitreDraft] = useState('')
  const [confirmSuppression, setConfirmSuppression] = useState(false)
  const [pleinEcran, setPleinEcran] = useState(false)
  const [partageEnCours, setPartageEnCours] = useState(false)
  const [partageOk, setPartageOk] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [published, setPublished] = useState(false)
  const [publishError, setPublishError] = useState<false | 'erreur' | 'refus'>(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const { jouer } = useSound()
  const { profile } = useAuth()

  const encre = seance?.ambiance.ink ?? '#0f0805'
  const fond = seance?.ambiance.bg ?? '#f0e4cc'
  const { etape: tutEtape, actif: tutActif, fete: tutFete, avancer: tutAvancer, terminer: tutTerminer } = useTutoriel()

  // ── Le voyage du feuillet (`lib/voyage.ts`) ──
  // Venu du recueil, le feuillet touché glisse jusqu'ici et grandit jusqu'à
  // la feuille ; l'en-tête arrive, puis les actions. Sinon, rien de neuf.
  const [voyage] = useState(() => (id ? reprendreVoyage(id) : null))
  const [enVoyage, setEnVoyage] = useState(!!voyage)
  const [posee, setPosee] = useState(!voyage)
  const enteteRef = useRef<HTMLDivElement>(null)
  const feuilleRef = useRef<HTMLDivElement>(null)
  const suiteRef = useRef<HTMLDivElement>(null)
  const barreRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (voyage) window.scrollTo(0, 0) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // L'en-tête, la feuille et les actions, à l'instant t du voyage — à l'aller
  // comme au retour.
  const regler = (t: number) => {
    const a = lisse(part(t, VOYAGE.entete)), b = lisse(part(t, [VOYAGE.arrivee, VOYAGE.fin]))
    const e = enteteRef.current, s = suiteRef.current, barre = barreRef.current
    if (e) { e.style.opacity = String(a); e.style.transform = `translateY(${(-6 * (1 - a)).toFixed(2)}px)` }
    if (s) { s.style.opacity = String(b); s.style.transform = `translateY(${(8 * (1 - b)).toFixed(2)}px)` }
    if (barre) barre.style.opacity = String(b)
    setPosee(t >= VOYAGE.arrivee)
  }
  const proprietesVoyage = {
    papier: fond, encre,
    vers: () => {
      const r = feuilleRef.current?.getBoundingClientRect()
      return r && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null
    },
    feuille: () => feuilleRef.current,
    onInstant: regler,
  }
  // « ← MES POÈMES » : venu du recueil par le voyage, on refait le chemin à
  // l'envers, plus vite ; le recueil joue la fin. Sinon, comme avant.
  const [retour, setRetour] = useState<Relais | null>(null)
  const revenir = () => {
    if (!voyage || enVoyage || retour || mouvementReduit()) { navigate('/bibliotheque'); return }
    setRetour({ ...voyage, titre: poeme?.titre || voyage.titre, sens: -1, depart: performance.now() })
  }
  const voyageur = voyage && enVoyage ? (
    <FeuilletVoyageur
      {...voyage}
      {...proprietesVoyage}
      jusqua={VOYAGE.fin}
      onFin={() => {
        for (const el of [enteteRef.current, suiteRef.current, barreRef.current]) if (el) { el.style.opacity = ''; el.style.transform = '' }
        setPosee(true); setEnVoyage(false)
      }}
    />
  ) : retour ? (
    <FeuilletVoyageur
      {...retour}
      {...proprietesVoyage}
      sens={-1}
      jusqua={VOYAGE.relais}
      onFin={() => { confierVoyage(retour); navigate('/bibliotheque') }}
    />
  ) : null

  useEffect(() => {
    // Un feuillet déjà publié a déjà fait ce que l'étape demande : le guide
    // ne doit pas désigner un bouton qui n'est plus là.
    if (tutActif && tutEtape === T_DETAIL && (published || poeme?.publication)) tutAvancer()
  }, [published, !!poeme?.publication]) // eslint-disable-line react-hooks/exhaustive-deps

  // La célébration attend désormais un geste : elle porte le rendez-vous
  // quotidien, et un message qui s'efface avant d'être lu n'est pas un
  // message. Voir `TutorielFete`.

  useEffect(() => {
    if (!id) return
    chargerPoeme(id)
      .then(p => { if (p) { setPoeme(p); setTitreDraft(p.titre ?? '') } })
      .catch(console.error)
      .finally(() => setChargement(false))
  }, [id])

  useEffect(() => {
    if (!poeme) return
    let cancelled = false
    setTexteCorrige(null)
    const structure = getStructure(poeme.structureId)
    const brut = reconstruirePoeme(poeme.cases, structure)
    const blocs = poeme.cases.map((c, i) => ({
      texte: c.texte,
      type: structure.cases[i]?.type ?? 'libre',
    }))
    corrigerAccords(brut, poeme.structureId, blocs).then(t => { if (!cancelled) setTexteCorrige(t) })
    return () => { cancelled = true }
  }, [poeme?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (editionTitre) inputRef.current?.focus()
  }, [editionTitre])

  async function sauvegarderTitre() {
    if (!poeme || !id) return
    const titre = titreDraft.trim() || null
    await mettreAJourTitre(id, titre)
    setPoeme(p => p ? { ...p, titre } : p)
    setEditionTitre(false)
  }

  async function supprimer() {
    if (!id) return
    await supprimerPoeme(id)
    navigate('/bibliotheque', { replace: true })
  }

  async function publierDansGalerie() {
    if (!poeme || publishing) return
    setPublishing(true)
    setPublishError(false)
    try {
      // Le lien est GARDÉ dans le feuillet : le bouton redevenait actif deux
      // secondes après « ✓ PUBLIÉ », et le même poème pouvait partir trois
      // fois en galerie. C'est aussi par ce lien que les lectures remontent.
      const lien = await publierPoeme(poeme, profile)
      await marquerPublie(poeme.id, lien).catch(() => { /* stockage refusé : la mention tient jusqu'à la sortie */ })
      setPoeme(p => p ? { ...p, publication: lien } : p)
      jouer('soumettre')
      setPublished(true)
    } catch (e) {
      console.error('publish error', e)
      const refus = e instanceof PublicationRefusee
      setPublishError(refus ? 'refus' : 'erreur')
      setTimeout(() => setPublishError(false), refus ? 4000 : 2000)
    } finally {
      setPublishing(false)
    }
  }

  async function partager() {
    if (!poeme || partageEnCours) return
    setPartageEnCours(true)
    const struct = getStructure(poeme.structureId)
    const textePoeme = texteCorrige ?? reconstruirePoeme(poeme.cases, struct)
    const opts = {
      type: 'poeme' as const,
      titre: poeme.titre ?? '',
      texte: textePoeme,
      imageDataUrl: poeme.illustration?.url || undefined,
      bg: fond, ink: encre,
      date: poeme.dateCreation,
      seed: poeme.id,
    }
    try {
      const ok = await partagerVideoStory(opts)
      const issue = ok ? ok : await partagerStory(opts)
      if (issue === 'annule') return // feuille fermée par l'utilisateur : ni repli ni « ✓ »
      setPartageOk(true)
      setTimeout(() => setPartageOk(false), 2200)
    } catch (e) {
      console.error('partage échoué', e)
    } finally {
      setPartageEnCours(false)
    }
  }

  async function exporterPoemePDF() {
    if (!poeme || pdfBusy) return
    setPdfBusy(true)
    try {
      const struct = getStructure(poeme.structureId)
      const textePoeme = texteCorrige ?? reconstruirePoeme(poeme.cases, struct)
      const titre = poeme.titre ?? 'Cadavre Exquis'
      await exporterPDF({
        type: 'poeme',
        titre,
        texte: textePoeme,
        imageDataUrl: poeme.illustration?.url ?? undefined,
        bg: fond, ink: encre,
        date: poeme.dateCreation,
      })
    } catch (e) {
      console.error('pdf export failed', e)
    } finally {
      setPdfBusy(false)
    }
  }

  function imprimerPoeme() {
    if (!poeme) return
    // Dans l'application installée, une fenêtre `blob:` ne s'ouvre pas et
    // `window.print` n'existe pas. Le PDF, lui, part dans la feuille de
    // partage du système — qui propose « Imprimer » sur iOS comme sur Android.
    if (estNatif()) { void exporterPoemePDF(); return }
    const titre = poeme.titre ?? 'Cadavre Exquis'
    const struct = getStructure(poeme.structureId)
    const texte = texteCorrige ?? reconstruirePoeme(poeme.cases, struct)
    const date = new Date(poeme.dateCreation).toLocaleDateString(tr('fr-FR', 'en-GB'), { year: 'numeric', month: 'long', day: 'numeric' })
    const versHtml = texte.split('\n')
      .map(l => `<p class="vers">${l.trim() ? l.replace(/&/g, '&amp;').replace(/</g, '&lt;') : '&nbsp;'}</p>`)
      .join('')
    const illustrationHtml = poeme.illustration?.url ? `
    <div class="illus">
      <img src="${poeme.illustration.url}" alt="Illustration" onerror="this.parentElement.style.display='none'">
      <p class="medium">${MEDIUMS[poeme.illustration.style] ?? poeme.illustration.style}</p>
    </div>` : ''
    const police = (f: string) => `url(${window.location.origin}/fonts/${f}.woff2) format('woff2')`
    const html = `<!DOCTYPE html><html lang="${langueActuelle()}"><head><meta charset="UTF-8"><title>${titre.replace(/</g,'&lt;')}</title>
<style>@font-face{font-family:'Bodoni Moda';font-weight:400 900;src:${police('bodoni-moda-normal-latin')}}@font-face{font-family:'League Gothic';src:${police('league-gothic-normal-latin')}}
*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Bodoni Moda',Georgia,serif;color:#0b0a08;padding:44px 40px;max-width:640px;margin:0 auto}.label{font:17px 'League Gothic',sans-serif;display:flex;justify-content:space-between;border-bottom:5px solid;padding-bottom:8px;margin-bottom:26px}h1{font-size:54px;font-weight:900;line-height:.9;letter-spacing:-.045em;margin-bottom:24px}.vers{font-size:30px;font-weight:700;line-height:1.12;letter-spacing:-.02em;margin-bottom:12px;padding-left:.7em;text-indent:-.7em}.illus{margin:30px 0 0}.illus img{max-width:100%;max-height:120mm}.medium{font:14px 'League Gothic',sans-serif;margin-top:6px}@media print{body{padding:14mm 12mm}}</style>
</head><body><p class="label"><span>Cadavre Exquis</span><span>${date}</span></p>${poeme.titre ? `<h1>${titre.replace(/</g,'&lt;')}</h1>` : ''}${versHtml}${illustrationHtml}<script>window.onload=function(){setTimeout(function(){window.print()},400)}<\/script></body></html>`
    const blob = new Blob([html], { type: 'text/html' })
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank')
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }

  if (chargement || !poeme) {
    return (
      <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
        {voyageur}
        {!chargement && (
          <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
            <EnTete retour={tr('Mes poèmes', 'My poems')} onRetour={() => navigate('/bibliotheque')} />
            <Titre>{tr('Poème introuvable', 'Poem not found')}</Titre>
          </div>
        )}
      </PageTransition>
    )
  }

  const structure = getStructure(poeme.structureId)
  const texte = reconstruirePoeme(poeme.cases, structure)
  const texteAffiche = texteCorrige ?? texte
  /*
    Les coutures se posent SOUS chaque vers, dans le poème même — elles en
    recopiaient une seconde liste sous les boutons, si bien que le poème
    s'affichait deux fois. Ouvertes, elles déplient la phrase en ses bandes
    (`lignesDuFeuillet`) : une couture est la marque d'une main, on la voit
    sur la bande qu'elle a écrite. Fermées, le recueil garde la phrase d'un
    seul tenant.
  */
  const feuillet = casesVisibles
    ? lignesDuFeuillet(poeme.structureId, poeme.cases.map(c => c.texte), texteCorrige)
    : null
  // La feuille porte le poème en ses bandes, une par main, comme à la fin de
  // partie ; les coutures s'y posent sous chaque vers quand on les ouvre.
  const lignes = lignesDuFeuillet(poeme.structureId, poeme.cases.map(c => c.texte), texteCorrige).lignes
  // Un poème sans titre se nomme par son premier vers, comme dans toute
  // table des matières de poésie — et non « Sans titre » en gris fantôme.
  // Une phrase d'un seul tenant n'en garde que le début (`incipitDe`).
  const incipit = incipitDe(texteAffiche)

  // La couture de la case i, posée sous sa ligne j — la forme du poème du
  // jour : la main, et de quoi garder le vers au carnet.
  function couture(i: number, j: number): React.ReactNode {
    const cas = poeme?.cases[i]
    if (!cas || !poeme) return null
    return (
      <motion.div
        data-couture
        // Sous mouvement réduit, les coutures se posent sans cascade.
        initial={mouvementReduit() ? false : { opacity: 0, y: -2 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.06 + Math.min(j, 12) * 0.05, duration: 0.35, ease: 'easeOut' }}
        style={{ margin: '2px 0 8px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ ...mono, fontSize: 17, lineHeight: 1.15, display: 'flex', alignItems: 'center', gap: '0 6px', flexWrap: 'wrap', minHeight: 44, minWidth: 0 }}>
            {/* Un feuillet relié au carnet dit d'où vient chaque vers. */}
            {poeme.origine === 'carnet' && fonctionDeCase(cas) && <span>{fonctionDeCase(cas)} ·</span>}
            <span>
              {/* Chaque nom de voix mène à sa fiche du registre : c'est ici
                  qu'on rencontre le vers aimé, c'est d'ici qu'on doit pouvoir
                  retrouver qui l'a écrit. */}
              {(() => {
                const { texte, voix } = attributionEnMorceaux(cas)
                return <>{texte}{voix.map((v, k) => <React.Fragment key={k}> · <LienVoix nom={v} /></React.Fragment>)}</>
              })()}
            </span>
            {cas.fallback && <EtiquetteReserve voixNom={cas.voixNom} />}
          </div>
          {/* Un feuillet relié ne propose pas de garder ses vers : ils
              viennent du carnet et y sont encore. */}
          {poeme.origine !== 'carnet' && (
            <BoutonRecolte
              texte={cas.texte}
              poemeId={poeme.id}
              poemeTitre={poeme.titre}
              datePoeme={poeme.dateCreation}
              signature={attribution(cas)}
              nbVoix={cas.nbVoix}
              auteur={cas.auteur}
            />
          )}
        </div>
        {cas.mains?.length ? <MainsDuVers mains={cas.mains} liens /> : null}
      </motion.div>
    )
  }
  const illustrationLabel = poeme.illustration ? (MEDIUMS[poeme.illustration.style] ?? poeme.illustration.style) : null

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
      {voyageur}

      <ImagePleinEcran
        visible={pleinEcran} url={poeme.illustration?.url} legende={illustrationLabel}
        alt={tr('Illustration du poème', 'Poem illustration')}
        onFermer={() => setPleinEcran(false)}
      />

      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
        <div ref={enteteRef} className="flex flex-col" style={enVoyage ? { opacity: 0 } : undefined}>
          <EnTete retour={tr('Mes poèmes', 'My poems')} onRetour={revenir} libelle={tr('Retour à mes poèmes', 'Back to my poems')}>
            <span>{new Date(poeme.dateCreation).toLocaleDateString(tr('fr-FR', 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          </EnTete>

          {/* ── LE TITRE ── un vrai titre (`h1`), que le rotor de VoiceOver
              trouve. Sans titre, le poème se nomme par son premier vers —
              pour l'oreille seulement : à l'œil, il est juste dessous. */}
          {editionTitre ? (
            <form
              onSubmit={e => { e.preventDefault(); sauvegarderTitre() }}
              style={{ marginTop: 16 }}
            >
              <input
                ref={inputRef}
                className="champ-carnet"
                value={titreDraft}
                onChange={e => setTitreDraft(e.target.value)}
                onKeyDown={e => { if (e.key === 'Escape') setEditionTitre(false) }}
                placeholder={tr('Titre du poème…', 'Poem title…')}
                aria-label={tr('Titre du poème', 'Poem title')}
              />
              <div className="gestes" style={{ marginBottom: 6 }}>
                <button type="submit" className="geste" aria-label={tr('Valider le titre', 'Confirm title')}>{tr('Valider', 'Confirm')}</button>
                <button type="button" className="geste" onClick={() => { setTitreDraft(poeme.titre ?? ''); setEditionTitre(false) }} aria-label={tr("Annuler l'édition du titre", 'Cancel title editing')}>{tr('Annuler', 'Cancel')}</button>
              </div>
            </form>
          ) : poeme.titre ? (
            <Titre max={62}>{poeme.titre}</Titre>
          ) : (
            <h1 className="sr-only">{incipit || tr('Sans titre', 'Untitled')}</h1>
          )}
        </div>

        {/* ── LE POÈME ── la même affiche qu'à la fin de la partie, déjà
            dépliée (plan « moderne », point 3 : maquette retenue le
            11 novembre). */}
        <div
          ref={feuilleRef}
          id="poeme-detail"
          style={{ margin: `${poeme.titre && !editionTitre ? 12 : 0}px calc(-1 * var(--marge)) 0`, visibility: posee ? undefined : 'hidden' }}
        >
          <PoemeDevoile
            lignes={lignes}
            actif
            pose
            apres={feuillet ? (j => couture(feuillet.cases[j], j)) : undefined}
            cadavre={cadavreDuPoeme(poeme.id)}
            pied={<p style={{ ...phrase, fontSize: 19, lineHeight: 1.3, margin: '10px 0 0' }}>{poeme.origine === 'carnet' ? tr('Recueilli par toi dans le carnet.', 'Gathered by you in the notebook.') : cousuPar(poeme.cases)}</p>}
            papier={papierDeLAffiche(fond, encre)}
            style={{ color: encre }}
          />
        </div>

        <div ref={suiteRef} className="flex flex-col flex-1" style={enVoyage ? { opacity: 0 } : undefined}>

        {/* ── L'ILLUSTRATION ── collée d'un bord à l'autre. */}
        {poeme.illustration?.url && (
          <div style={{ margin: '20px calc(-1 * var(--marge)) 0' }}>
            <button
              type="button"
              onClick={() => setPleinEcran(true)}
              aria-label={tr("Voir l'illustration en plein écran", 'View the illustration full screen')}
              style={{ display: 'block', width: '100%', background: 'none', border: 'none', cursor: 'zoom-in', padding: 0 }}
            >
              <img src={poeme.illustration.url} alt={tr('Illustration du poème', 'Poem illustration')} style={{ display: 'block', width: '100%' }} />
            </button>
            {illustrationLabel && <p style={{ ...mention, margin: '8px var(--marge) 0' }}>{illustrationLabel}</p>}
          </div>
        )}

        <div className="gestes" style={{ paddingTop: 16 }}>
          <button type="button" className="geste" onClick={partager} disabled={partageEnCours} aria-label={tr('Partager le poème en vidéo', 'Share the poem as a video')}>
            {partageEnCours ? tr('En cours…', 'Working…') : partageOk ? tr('Partagé', 'Shared') : tr('Partager', 'Share')}
          </button>
          <button
            type="button" className="geste"
            onClick={() => setCasesVisibles(v => !v)}
            aria-expanded={casesVisibles}
            aria-controls="poeme-detail"
          >
            {tr('Coutures', 'Seams')}
          </button>
          <button type="button" className="geste" onClick={imprimerPoeme} aria-label={tr('Imprimer le poème', 'Print the poem')}>{tr('Imprimer', 'Print')}</button>
          <button type="button" className="geste" onClick={exporterPoemePDF} disabled={pdfBusy} aria-label={tr('Exporter ce poème en PDF', 'Export this poem as a PDF')}>
            {pdfBusy ? tr('Export…', 'Exporting…') : 'PDF'}
          </button>
        </div>

        <button type="button" className="btn-second" onClick={() => { setEditionTitre(true); window.scrollTo({ top: 0 }) }}
          aria-label={poeme.titre
            ? tr(`Renommer, titre actuel : ${poeme.titre}`, `Rename, current title: ${poeme.titre}`)
            : tr('Donner un titre à ce poème', 'Give this poem a title')}>
          {poeme.titre ? tr('Renommer', 'Rename') : tr('Donner un titre', 'Give it a title')}
        </button>
        {!confirmSuppression ? (
          <button type="button" className="btn-second" onClick={() => setConfirmSuppression(true)} aria-label={tr('Supprimer ce poème', 'Delete this poem')}>
            {tr('Supprimer', 'Delete')}
          </button>
        ) : (
          <div role="alertdialog" aria-label={tr('Supprimer définitivement ?', 'Delete forever?')} className="btn-second" style={{ cursor: 'default' }}>
            <span>{tr('Supprimer définitivement ?', 'Delete forever?')}</span>
            <span style={{ display: 'flex', gap: 26 }}>
              <button type="button" className="geste" autoFocus onClick={supprimer} aria-label={tr('Confirmer la suppression', 'Confirm deletion')}>{tr('Oui', 'Yes')}</button>
              <button type="button" className="geste" onClick={() => setConfirmSuppression(false)} aria-label={tr('Annuler la suppression', 'Cancel deletion')}>{tr('Non', 'No')}</button>
            </span>
          </div>
        )}
        {poeme.publication && (
          <div style={{ padding: '12px 0 20px', borderTop: '2px solid' }}>
            <MentionPublication
              lien={poeme.publication}
              onRetiree={() => {
                marquerPublie(poeme.id, null).catch(() => {})
                setPoeme(p => p ? { ...p, publication: undefined } : p)
              }}
            />
          </div>
        )}
        </div>

        <BarreAction ref={barreRef} style={enVoyage ? { opacity: 0 } : undefined}>
          {poeme.publication ? (
            <Action onClick={() => navigate('/config')} note={tr('un nouveau cadavre', 'a new corpse')}>{tr('Écrire', 'Write')}</Action>
          ) : (
            <Action
              onClick={publierDansGalerie}
              disabled={publishing}
              aria-label={tr('Publier ce poème dans la galerie', 'Publish this poem to the gallery')}
              className={tutActif && tutEtape === T_DETAIL ? 'tut-cible' : undefined}
              note={publishError === 'refus'
                ? tr('refusé par le filtre de la galerie', 'held back by the gallery filter')
                : publishError
                  ? tr('l’envoi a échoué, réessaie', 'sending failed, try again')
                  : publishing ? tr('en cours…', 'in progress…') : tr('dans la galerie', 'to the gallery')}
            >
              {tr('Publier', 'Publish')}
            </Action>
          )}
        </BarreAction>
      </div>
      <TutorielCoach
        visible={tutActif && tutEtape === T_DETAIL}
        etape={T_DETAIL} total={TUTORIEL_TOTAL}
        titre={tr('Publie-le, si tu veux', 'Publish it, if you like')}
        corps={tr('La galerie rassemble les poèmes de tous les joueurs. Le tien peut en être.', 'The gallery gathers poems from every player. Yours can join them.')}
        cible={tr('Publier', 'Publish')}
        onCompris={tutAvancer}
        labelCompris={tr('Terminer le guide', 'Finish the guide')}
        onPasser={tutTerminer}
      />
      <TutorielFete
        visible={tutFete}
        onJour={() => { tutTerminer(); navigate('/poeme-du-jour') }}
        onFermer={tutTerminer}
      />
    </PageTransition>
  )
}
