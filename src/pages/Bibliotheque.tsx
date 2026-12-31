import React, { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import { chargerPoemes, chargerDessins, chargerRecolte, restaurerRecueil, marquerPublie, marquerDessinPublie } from '../db'
import { Decor, useReve } from '../reve'
import TutorielCoach from '../components/TutorielCoach'
import { useTutoriel, TUTORIEL_TOTAL, T_BIBLIO } from '../hooks/useTutoriel'
import type { Poeme, DessinCadavre } from '../types'
import { useSound } from '../hooks/useSound'
import { EnTete } from '../components/Interface'
import { mono, rubrique } from '../lib/typo'
import { getStructure, reconstruirePoeme } from '../structures'
import { libelleMorceaux, libelleMains } from '../lib/attribution'
import { mainsDuPoeme } from '../lib/versRecueil'
import { registreDesVoix } from '../lib/registreVoix'
import { composerTexte, composerSauvegarde, lireSauvegarde, nomDeFichier } from '../lib/recueil'
import { tr } from '../i18n'
import { emporterFichier } from '../lib/emporter'
import { lireEchos, lireReleve, ecrireReleve, releveDe } from '../lib/echos'
import { libelleEchos, nouvelles, phraseCourrier, type Echos } from '../lib/galerie'
import FeuilletVoyageur from '../components/FeuilletVoyageur'
import { VOYAGE, part, lisse, confierVoyage, reprendreRetour, type Relais } from '../lib/voyage'
import { papierDeLaFeuille, grainDuPapier } from '../lib/papier'

const mouvementReduit = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const NOMS_STRUCTURES: Record<string, string> = {
  'phrase-simple':    'Phrase courte',
  'phrase-etoffee':   'Phrase étoffée',
  'vers-libre':       'Vers libre',
  'atelier':          "L'Atelier",
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString(tr('fr-FR', 'en-GB'), {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

/**
 * Le premier VERS du poème, et non son premier fragment.
 *
 * La carte affichait `cases[0].texte` : sur une phrase étoffée, cela donnait
 * « le vernis » là où le poème dit « le vernis craquelé avale une lampe
 * sourde ». L'audit le relève, et c'est la faute la plus coûteuse de cet
 * écran — un recueil où l'on ne reconnaît pas ses propres poèmes n'est pas
 * un recueil.
 */
function premierVers(poeme: Poeme): string {
  const entier = reconstruirePoeme(poeme.cases, getStructure(poeme.structureId))
  const ligne = entier.split('\n').find(l => l.trim()) ?? ''
  return ligne.trim()
}

function normaliser(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

export default function Bibliotheque() {
  const [poemes, setPoemes] = useState<Poeme[]>([])
  const [dessins, setDessins] = useState<DessinCadavre[]>([])
  const [chargement, setChargement] = useState(true)
  const [recherche, setRecherche] = useState('')

  // ── Emporter le recueil ──
  //
  // Les poèmes ne quittent JAMAIS l'appareil : `sauvegarderPoeme` écrit dans
  // Dexie et rien ne les envoie ailleurs. Vider les données du navigateur,
  // changer de téléphone ou réinstaller la PWA les efface tous, et il
  // n'existe nulle part une seule copie. C'est le défaut le plus grave du
  // produit, et il ne se voit pas.
  const [restauration, setRestauration] = useState<string | null>(null)
  const fichierRef = useRef<HTMLInputElement>(null)
  const aQuelqueChose = poemes.length > 0 || dessins.length > 0

  // En natif, un lien `download` ne produit rien : la sauvegarde passe par
  // la feuille de partage du système (Fichiers, Drive, AirDrop…).
  function emporter(ext: 'txt' | 'json', contenu: string) {
    const blob = new Blob([contenu], { type: ext === 'txt' ? 'text/plain;charset=utf-8' : 'application/json' })
    return emporterFichier({ nom: nomDeFichier(ext), blob, titre: tr('Le recueil', 'The collection') })
  }

  async function emporterLisible() {
    await emporter('txt', composerTexte(await chargerPoemes(), await chargerRecolte()))
  }

  async function emporterSauvegarde() {
    await emporter('json', composerSauvegarde(await chargerPoemes(), await chargerRecolte()))
  }

  async function restaurer(f: File) {
    const lu = lireSauvegarde(await f.text())
    if (!lu.ok) { setRestauration(lu.raison); return }
    const n = await restaurerRecueil(lu.data.poemes, lu.data.recolte)
    setRestauration(tr(
      `${n.poemes} poème${n.poemes > 1 ? 's' : ''} remis${n.poemes > 1 ? '' : ''}.`,
      `${n.poemes} poem${n.poemes > 1 ? 's' : ''} restored.`,
    ))
    setPoemes(await chargerPoemes())
  }

  const navigate = useNavigate()
  const seance = useReve()
  const { jouer } = useSound()
  const [nRecolte, setNRecolte] = useState(0)
  // Combien de voix ont écrit dans le recueil : relu des poèmes déjà
  // chargés, aucune lecture de plus.
  const nVoix = useMemo(() => registreDesVoix(poemes).size, [poemes])

  const c = seance?.colorSchema
  const accent = c?.hex ?? '#b22c20'
  const encre = c?.encre ?? '#0f0805'
  const btnText = seance?.ambiance.buttonText ?? '#0f0805'
  const colorLabel = c?.name ?? ''
  const bg = c?.bg ?? '#f0e4cc'
  // Le papier du feuillet qui voyage : celui de la feuille, sur la table de l'ambiance.
  const feuille = papierDeLaFeuille(seance?.ambiance.bg ?? bg, encre)

  // ── Le voyage du feuillet (`lib/voyage.ts`) ──
  // La ligne touchée devient papier et se soulève, le reste du recueil
  // s'efface autour d'elle ; puis la page du poème reprend le mouvement.
  const [voyage, setVoyage] = useState<(Relais & { retrait?: number }) | null>(null)
  const contenuRef = useRef<HTMLDivElement>(null)
  // Le retour : la page du poème a joué la feuille qui redevient feuillet ;
  // ici, le recueil réapparaît autour et le feuillet se repose sur sa ligne,
  // le recueil défilé là où on l'avait laissé.
  const [retour, setRetour] = useState(() => reprendreRetour())
  const revenu = useRef(retour?.id ?? null)
  const defileARendre = useRef(retour?.defile ?? null)
  useLayoutEffect(() => {
    if (defileARendre.current != null && poemes.length) { window.scrollTo(0, defileARendre.current); defileARendre.current = null }
  }, [poemes])
  const fuiteDuRecueil = (t: number) => {
    const f = lisse(part(t, VOYAGE.fuite)), el = contenuRef.current
    if (el) { el.style.opacity = String(1 - f); el.style.transform = `translateY(${(6 * f).toFixed(2)}px)` }
  }
  const metaDe = (poeme: Poeme) => [
    poeme.origine === 'jour'
      ? tr('Poème du jour', 'Poem of the day')
      : poeme.origine === 'carnet'
      ? tr('Recueilli par toi', 'Gathered by you')
      : NOMS_STRUCTURES[poeme.structureId] ?? poeme.structureId,
    libelleMorceaux(poeme.structureId, poeme.cases.length),
    ...(mainsDuPoeme(poeme) !== null ? [libelleMains(mainsDuPoeme(poeme)!)] : []),
    formatDate(poeme.dateCreation),
  ].join(' · ')
  const ouvrirPoeme = (poeme: Poeme, bouton: HTMLElement) => {
    const carte = bouton.closest('[data-carte]') as HTMLElement | null
    if (voyage) return
    if (!carte || mouvementReduit()) { navigate(`/bibliotheque/${poeme.id}`); return }
    const r = carte.getBoundingClientRect(), b = bouton.getBoundingClientRect()
    setVoyage({
      id: poeme.id,
      de: { x: r.left, y: r.top, w: r.width, h: r.height },
      retrait: b.left - r.left,
      defile: window.scrollY,
      titre: poeme.titre || premierVers(poeme) || tr('Sans titre', 'Untitled'),
      meta: metaDe(poeme),
      depart: performance.now(),
    })
  }
  const { etape: tutEtape, actif: tutActif, avancer: tutAvancer, terminer: tutTerminer } = useTutoriel()

  useEffect(() => {
    Promise.all([chargerPoemes(), chargerDessins(), chargerRecolte()])
      .then(([p, d, r]) => { setPoemes(p); setDessins(d); setNRecolte(r.length); lireLeCourrier(p, d) })
      .catch(console.error)
      .finally(() => setChargement(false))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Le courrier ──
  //
  // Les lectures et les réactions de la galerie ne remontaient jamais
  // jusqu'à l'auteur : le feuillet ignorait même qu'il avait été publié. Une
  // seule lecture du registre pour tous les feuillets publiés ; chaque carte
  // porte ce que sa publication a reçu, et une ligne en tête dit ce qui est
  // NOUVEAU depuis le dernier passage — un compteur qui affiche toujours
  // « 14 » ne dit pas qu'on vient d'être lu.
  const [echos, setEchos] = useState<Record<string, Echos>>({})
  const [courrier, setCourrier] = useState<{ phrase: string; vers: string } | null>(null)
  const courrierLu = useRef(false)

  function lireLeCourrier(ps: Poeme[], ds: DessinCadavre[]) {
    if (courrierLu.current) return
    courrierLu.current = true
    const ids = [...ps, ...ds].map(x => x.publication?.id).filter((x): x is string => !!x)
    if (!ids.length) return
    lireEchos(ids).then(r => {
      // Registre muet : on se tait, plutôt que d'afficher un chiffre qu'on
      // n'a pas reçu.
      if (!r) return
      setEchos(r.echos)
      // Retirées de la galerie — par leur auteur ou par la modération : le
      // feuillet s'en détache, et son bouton PUBLIER revient.
      for (const p of ps) if (p.publication?.id && r.absents.has(p.publication.id)) marquerPublie(p.id, null).catch(() => {})
      for (const d of ds) if (d.publication?.id && r.absents.has(d.publication.id)) marquerDessinPublie(d.id, null).catch(() => {})
      const avant = lireReleve()
      const maintenant = releveDe(r.echos)
      const n = nouvelles(avant, maintenant)
      ecrireReleve(maintenant)
      if (!n.length) return
      const poeme = ps.find(p => p.publication?.id === n[0].id)
      const dessin = ds.find(d => d.publication?.id === n[0].id)
      const tete = poeme
        ? (poeme.titre || premierVers(poeme))
        : (dessin?.titre || dessin?.texteVision?.split('\n')[0] || tr('ton dessin', 'your drawing'))
      setCourrier({
        phrase: phraseCourrier(tete, n[0], !!avant?.[n[0].id], n.length - 1),
        vers: poeme ? `/bibliotheque/${poeme.id}` : `/bibliotheque/dessin/${dessin?.id ?? ''}`,
      })
    })
  }

  /** « ☾ 3 · 12 LECTURES » sous la carte d'un feuillet publié — ou rien. */
  function ligneEchos(lien: { id?: string } | undefined) {
    const e = lien?.id ? echos[lien.id] : undefined
    const l = e ? libelleEchos(e) : ''
    if (!l) return null
    return <p data-echos style={{ ...mono, fontSize: 13, letterSpacing: '0.01em', color: encre, opacity: 0.6, marginTop: 2 }}>{l}</p>
  }

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
      <Decor variant="biblio" />

      {voyage && (
        <FeuilletVoyageur
          {...voyage}
          jusqua={VOYAGE.relais}
          papier={feuille.couleur}
          grain={grainDuPapier(feuille.sombre)}
          sombre={feuille.sombre}
          encre={encre}
          onInstant={fuiteDuRecueil}
          onFin={() => { confierVoyage(voyage); navigate(`/bibliotheque/${voyage.id}`) }}
        />
      )}
      {retour && (
        <FeuilletVoyageur
          {...retour}
          sens={-1}
          jusqua={0}
          papier={feuille.couleur}
          grain={grainDuPapier(feuille.sombre)}
          sombre={feuille.sombre}
          encre={encre}
          onInstant={fuiteDuRecueil}
          onFin={() => {
            const el = contenuRef.current
            if (el) { el.style.opacity = ''; el.style.transform = '' }
            setRetour(null)
          }}
        />
      )}

      <div ref={contenuRef} style={{ position: 'relative', zIndex: 10, ...(retour ? { opacity: 0 } : {}) }} className="flex flex-col flex-1">

        {/* ── HEADER ── */}
        <EnTete retour={tr('Accueil', 'Home')} onRetour={() => navigate('/')} />


        {/* ── TITRE ── */}
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div
            className="titre-page mb-1"style={{ color: encre }}
          >
            {tr('Mes', 'My')} <span style={{ color: accent }}>{tr('poèmes', 'poems')}</span>
          </div>
          {!chargement && (poemes.length > 0 || dessins.length > 0) && (
            <div style={{ ...mono, fontSize: 15, color: 'var(--reve-ink-soft)', marginBottom: 18 }}>
              {/*
                Le second compte est retiré, et pas par paresse : il
                additionnait les cases de tous les poèmes, or une case
                d'atelier est un VERS entier et une case de cadavre écrit un
                fragment. Aucun mot n'est vrai pour les deux — « 17 VOIX »
                l'était encore moins. Le compte des poèmes suffit ; le détail
                est sur chaque carte, juste en dessous.
              */}
              {poemes.length > 0 && `${poemes.length} ${tr('poème', 'poem')}${poemes.length > 1 ? 's' : ''}`}
              {poemes.length > 0 && dessins.length > 0 && '  ·  '}
              {dessins.length > 0 && `${dessins.length} dessin${dessins.length > 1 ? 's' : ''}`}
            </div>
          )}
        </motion.div>

        {/* ── LE CARNET ET LE REGISTRE ──
            Deux feuillets côte à côte. Chacun n'existe que s'il contient
            quelque chose : un carnet vide n'est pas une invitation, c'est un
            reproche, et le registre n'est pas une collection à remplir. */}
        {!chargement && (nRecolte > 0 || nVoix > 0) && (
          <div style={{ display: 'grid', gridTemplateColumns: nRecolte > 0 && nVoix > 0 ? '1fr 1fr' : '1fr', gap: 12, marginBottom: 18 }}>
            {nRecolte > 0 && (
              <button onClick={() => { jouer('clic'); navigate('/recolte') }} className="feuille" style={{ padding: '14px 14px 13px', minHeight: 78 }}>
                <span style={{ display: 'block', fontFamily: "'Playfair Display', serif", fontWeight: 600, fontSize: 18, lineHeight: 1.2 }}>{tr('Le carnet', 'The notebook')}</span>
                <span style={{ ...mono, display: 'block', fontSize: 14, color: 'var(--reve-ink-soft)', marginTop: 4 }}>
                  {nRecolte} {tr('vers gardé', 'line kept')}{nRecolte > 1 ? 's' : ''}
                </span>
              </button>
            )}
            {nVoix > 0 && (
              <button onClick={() => { jouer('clic'); navigate('/voix') }} className="feuille" style={{ padding: '14px 14px 13px', minHeight: 78 }}>
                <span style={{ display: 'block', fontFamily: "'Playfair Display', serif", fontWeight: 600, fontSize: 18, lineHeight: 1.2 }}>{tr('Le registre des voix', 'The register of voices')}</span>
                <span style={{ ...mono, display: 'block', fontSize: 14, color: 'var(--reve-ink-soft)', marginTop: 4 }}>
                  {nVoix === 1 ? tr('une voix', 'one voice') : tr(`${nVoix} voix`, `${nVoix} voices`)}
                </span>
              </button>
            )}
          </div>
        )}

        {/* ── LE COURRIER ── une ligne, et seulement s'il y a du nouveau. */}
        {!chargement && courrier && (
          <button
            onClick={() => { jouer('clic'); navigate(courrier.vers) }}
            data-courrier
            style={{
              display: 'block', width: '100%', textAlign: 'left', minHeight: 44,
              background: 'none', border: 'none', borderLeft: `2px solid ${accent}55`,
              padding: '6px 0 6px 12px', marginBottom: 14, cursor: 'pointer',
            }}
          >
            <span style={{ ...mono, display: 'block', fontSize: 13, letterSpacing: '0.01em', color: accent, fontWeight: 700, marginBottom: 2 }}>
              {tr('Le courrier', 'Letters')}
            </span>
            <span style={{ fontFamily: "'Playfair Display', serif", fontSize: 16, lineHeight: 1.45, color: encre, opacity: 0.85 }}>
              {courrier.phrase}
            </span>
          </button>
        )}

        {/* ── RECHERCHE ── */}
        {!chargement && poemes.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <input
              type="search"
              value={recherche}
              onChange={e => setRecherche(e.target.value)}
              placeholder={tr('Rechercher…', 'Search…')}
              aria-label={tr('Rechercher dans le recueil', 'Search the collection')}
              className="champ-net"
            />
          </div>
        )}

        {/* ── CHARGEMENT ── */}
        {chargement && (
          <div className="flex justify-center py-16">
            <motion.span
              style={{ fontSize: 20, color: accent }}
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >✦</motion.span>
          </div>
        )}

        {/* ── VIDE ── */}
        {!chargement && poemes.length === 0 && dessins.length === 0 && (
          <motion.div
            className="flex flex-col flex-1 items-center justify-center gap-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
          >
            <p style={{
              fontFamily: "'Playfair Display', serif", fontSize: 17, color: encre, opacity: 0.75, textAlign: 'center',
            }}>
              {tr("Aucun poème pour l'instant.", 'No poems yet.')}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
              <button
                onClick={() => navigate('/config')}
                className="btn-primaire w-full"
              >
                {tr('Cadavre Écrit', 'Written Cadavre')} →
              </button>
              <button
                onClick={() => navigate('/config-dessin')}
                className="btn-second"
              >
                {tr('Cadavre Dessiné', 'Drawn Cadavre')} →
              </button>
            </div>
          </motion.div>
        )}

        {/* ── LISTE ── */}
        {!chargement && poemes.length > 0 && (() => {
          const termes = normaliser(recherche).split(/\s+/).filter(Boolean)
          const poemesFiltres = termes.length
            ? poemes.filter(p => {
                const hay = normaliser([p.titre ?? '', ...p.cases.map(c => c.texte), NOMS_STRUCTURES[p.structureId] ?? ''].join(' '))
                return termes.every(t => hay.includes(t))
              })
            : poemes

          return (
            <AnimatePresence>
              <div>
                {termes.length > 0 && (
                  <p style={{ ...mono, fontSize: 15, color: encre, opacity: 0.75, marginBottom: 8 }}>
                    {poemesFiltres.length} {tr('résultat', 'result')}{poemesFiltres.length !== 1 ? 's' : ''}
                  </p>
                )}
                {poemesFiltres.length === 0 && (
                  <p style={{
                    fontFamily: "'Playfair Display', serif", fontSize: 17, color: encre, opacity: 0.75,
                    textAlign: 'center', padding: '40px 0',
                  }}>
                    {tr('Aucun poème trouvé.', 'No poem found.')}
                  </p>
                )}
                {poemesFiltres.map((poeme, i) => (
                  <motion.div
                    key={poeme.id}
                    data-carte
                    className="ligne-liste"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: voyage?.id === poeme.id || retour?.id === poeme.id ? 0 : 1, y: 0 }}
                    // La ligne du feuillet reparaît d'un coup, sous lui : un fondu la faisait clignoter.
                    transition={voyage?.id === poeme.id || revenu.current === poeme.id ? { duration: 0 } : { delay: i * 0.04 }}
                    style={{
                      display: 'flex', alignItems: 'stretch', gap: 14,
                    }}
                  >
                    {/*
                      La vignette n'apparaît que si l'illustration existe : une
                      case grise en attente vaudrait moins que rien. Elle est
                      décorative — le nom du poème est juste à côté — donc
                      `alt` vide plutôt qu'une description inventée.
                    */}
                    {poeme.illustration?.url && (
                      <img
                        src={poeme.illustration.url}
                        alt=""
                        style={{
                          width: 54, height: 72, objectFit: 'cover', flexShrink: 0,
                          marginTop: 15, marginBottom: 15,
                          border: `0.5px solid ${accent}30`, filter: 'contrast(0.97)',
                        }}
                      />
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <button
                        onClick={e => { jouer('clic'); if (tutActif && tutEtape === T_BIBLIO) tutAvancer(); ouvrirPoeme(poeme, e.currentTarget) }}
                        className={tutActif && tutEtape === T_BIBLIO && i === 0 ? 'tut-cible' : undefined}
                        style={{
                          ['--tut-ring' as string]: accent, ['--tut-glow' as string]: `${accent}8c`,
                          display: 'block', width: '100%', textAlign: 'left',
                          padding: '13px 0 2px', background: 'transparent',
                          border: 'none', cursor: 'pointer',
                        }}
                      >
                        <p style={{
                          fontFamily: "'Playfair Display', serif", color: encre, fontSize: 17,
                          lineHeight: 1.35, marginBottom: 4,
                          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                        } as React.CSSProperties}>
                          {poeme.titre || premierVers(poeme) || tr('Sans titre', 'Untitled')}
                        </p>
                        <p style={{ ...mono, fontSize: 15, color: encre, opacity: 0.75 }}>
                          {metaDe(poeme)}
                        </p>
                        {ligneEchos(poeme.publication)}
                      </button>
                      {/*
                        Les coutures sont la meilleure page du produit, et il
                        fallait deux gestes pour y arriver. Un bouton à part et
                        non imbriqué : un bouton dans un bouton n'est pas du
                        HTML valide, et le clavier n'y arrive jamais.
                      */}
                      <button
                        onClick={() => { jouer('clic'); navigate(`/bibliotheque/${poeme.id}?coutures`) }}
                        aria-label={tr('Ouvrir les coutures de ce poème', 'Open this poem’s seams')}
                        style={{
                          ...mono, fontSize: 14,
                          color: accent, fontWeight: 600, background: 'none', border: 'none',
                          cursor: 'pointer', padding: '6px 24px 15px 0',
                        }}
                      >
                        {tr('Coutures', 'Seams')}
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </AnimatePresence>
          )
        })()}

        {/* ── DESSINS ── */}
        {!chargement && dessins.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            style={{ marginTop: 16 }}
          >
            <div style={{ ...rubrique, color: encre, marginBottom: 12, marginTop: 8 }}>
              {tr('Cadavres dessinés', 'Drawn cadavres')}
            </div>
            {dessins.map((dessin, i) => (
              <motion.button
                key={dessin.id}
                onClick={() => { jouer('clic'); navigate(`/bibliotheque/dessin/${dessin.id}`) }}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className="ligne-liste"
                style={{
                  display: 'flex', alignItems: 'center', gap: 14,
                  paddingBlock: 13, width: 'calc(100% + 24px)', textAlign: 'left',
                  background: 'transparent', border: 'none', cursor: 'pointer',
                }}
              >
                {/* Miniature */}
                <div style={{ width: 44, height: 56, flexShrink: 0, border: `0.5px solid ${encre}20`, overflow: 'hidden', background: '#fff' }}>
                  <img
                    src={dessin.imageDataUrl}
                    alt=""
                    style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }}
                  />
                </div>
                {/* Infos */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontFamily: "'Playfair Display', serif", color: encre, fontSize: 17, lineHeight: 1.3, marginBottom: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {dessin.titre ?? (dessin.texteVision ? dessin.texteVision.split('\n')[0].slice(0, 40) : tr('Sans titre', 'Untitled'))}
                  </p>
                  <p style={{ ...mono, fontSize: 15, color: encre, opacity: 0.75 }}>
                    {dessin.nbBandes} {tr('bandes', 'bands')} · {formatDate(dessin.dateCreation)}
                  </p>
                  {ligneEchos(dessin.publication)}
                  {dessin.texteVision && (
                    <p style={{ fontFamily: "'Playfair Display', serif", fontSize: 17, color: encre, opacity: 0.85, marginTop: 3, lineHeight: 1.4 }}>
                      {dessin.texteVision.split('\n')[0]}
                    </p>
                  )}
                </div>
              </motion.button>
            ))}
          </motion.div>
        )}

        {/* ── CTA ── */}
        {!chargement && (poemes.length > 0 || dessins.length > 0) && (
          <motion.div
            style={{ marginTop: 24, marginBottom: 12 }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            <button
              onClick={() => navigate('/config')}
              className="btn-primaire w-full"
            >
              {tr('Nouvelle partie', 'New game')}
            </button>
          </motion.div>
        )}


        {/* ── EMPORTER LE RECUEIL ──
            Les poèmes ne quittent jamais l'appareil. La phrase le dit, parce
            qu'un joueur qui change de téléphone doit l'avoir su AVANT. */}
        {/*
          Le bloc est TOUJOURS rendu, et c'est le test qui l'a imposé : il
          était d'abord conditionné à une bibliothèque non vide, si bien que
          le bouton REMETTRE disparaissait exactement quand on en a besoin —
          après avoir tout perdu. Seuls les deux boutons d'export dépendent
          d'avoir quelque chose à emporter.
        */}
        {!chargement && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
            style={{ marginTop: 28, paddingTop: 16, borderTop: `0.5px solid ${encre}18` }}
          >
            <p style={{ fontFamily: "'Playfair Display', serif", fontSize: 15, color: encre, opacity: 0.6, lineHeight: 1.5, marginBottom: 12 }}>
              {aQuelqueChose
                ? tr(
                    'Ce recueil ne vit que sur cet appareil. Vider ton navigateur, changer de téléphone ou réinstaller le jeu l’efface. Emporte-le.',
                    'This collection lives only on this device. Clearing your browser, changing phone or reinstalling the game erases it. Take it with you.',
                  )
                : tr(
                    'Si tu as emporté un recueil depuis un autre appareil, remets-le ici.',
                    'If you took a collection from another device, put it back here.',
                  )}
            </p>
            <div className="grid grid-cols-3" style={{ gap: 0 }}>
              <button onClick={emporterLisible} disabled={!aQuelqueChose} style={{ ...mono, fontSize: 14, letterSpacing: '0.01em', color: encre, opacity: 0.8, background: 'none', border: 'none', cursor: 'pointer', padding: '12px 0', minHeight: 44 }}>
                {tr('À lire', 'Readable')}
              </button>
              <button onClick={emporterSauvegarde} disabled={!aQuelqueChose} style={{ ...mono, fontSize: 14, letterSpacing: '0.01em', color: encre, opacity: aQuelqueChose ? 0.8 : 0.3, background: 'none', border: 'none', borderLeft: `0.5px solid ${encre}1f`, borderRight: `0.5px solid ${encre}1f`, cursor: aQuelqueChose ? 'pointer' : 'default', padding: '12px 0', minHeight: 44 }}>
                {tr('Sauvegarde', 'Backup')}
              </button>
              <button onClick={() => fichierRef.current?.click()} style={{ ...mono, fontSize: 14, letterSpacing: '0.01em', color: accent, opacity: 0.85, background: 'none', border: 'none', cursor: 'pointer', padding: '12px 0', minHeight: 44 }}>
                {tr('Remettre', 'Restore')}
              </button>
            </div>
            <input
              ref={fichierRef}
              type="file"
              accept="application/json,.json"
              aria-label={tr('Choisir une sauvegarde', 'Choose a backup')}
              style={{ display: 'none' }}
              onChange={e => { const f = e.target.files?.[0]; if (f) restaurer(f); e.target.value = '' }}
            />
            {restauration && (
              <p role="status" aria-live="polite" style={{ ...mono, fontSize: 14, color: accent, opacity: 0.9, textAlign: 'center', marginTop: 4 }}>
                {restauration}
              </p>
            )}
          </motion.div>
        )}

      </div>
      <TutorielCoach
        visible={tutActif && tutEtape === T_BIBLIO}
        etape={T_BIBLIO} total={TUTORIEL_TOTAL}
        titre={tr('Ton recueil', 'Your collection')}
        corps={tr("Tes poèmes vivent ici. Ouvre celui que tu viens d'écrire.", 'Your poems live here. Open the one you just wrote.')}
        cible={tr('Tape sur ton poème', 'Tap your poem')}
        onCompris={tutAvancer}
        labelCompris={tr('Plus tard →', 'Later →')}
        onPasser={tutTerminer}
        accent={accent} encre={encre} bg={bg}
      />
    </PageTransition>
  )
}
