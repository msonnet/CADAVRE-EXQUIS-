import { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import PageTransition from '../components/PageTransition'
import { chargerPoemes, chargerDessins, chargerRecolte, restaurerRecueil, marquerPublie, marquerDessinPublie } from '../db'
import { useReve, gravure } from '../reve'
import TutorielCoach from '../components/TutorielCoach'
import { useTutoriel, TUTORIEL_TOTAL, T_BIBLIO } from '../hooks/useTutoriel'
import type { Poeme, DessinCadavre } from '../types'
import { useSound } from '../hooks/useSound'
import { Action, BarreAction, EnTete, Titre } from '../components/Interface'
import { mono, phrase, rubrique } from '../lib/typo'
import LigneSommaire from '../components/LigneSommaire'
import { getStructure, reconstruirePoeme } from '../structures'
import { libelleMains } from '../lib/attribution'
import { mainsDuPoeme } from '../lib/versRecueil'
import { registreDesVoix } from '../lib/registreVoix'
import { composerTexte, composerSauvegarde, lireSauvegarde, nomDeFichier } from '../lib/recueil'
import { tr } from '../i18n'
import { emporterFichier } from '../lib/emporter'
import { lireEchos, lireReleve, ecrireReleve, releveDe } from '../lib/echos'
import { libelleEchos, nouvelles, phraseCourrier, type Echos } from '../lib/galerie'
import FeuilletVoyageur from '../components/FeuilletVoyageur'
import { VOYAGE, part, lisse, confierVoyage, reprendreRetour, type Relais } from '../lib/voyage'

const mouvementReduit = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const NOMS_STRUCTURES: Record<string, string> = {
  'phrase-simple':    tr('Phrase courte', 'Short sentence'),
  'phrase-etoffee':   tr('Phrase étoffée', 'Full sentence'),
  'vers-libre':       tr('Vers libre', 'Free verse'),
  'atelier':          tr("L'Atelier", 'The Workshop'),
}

/** L'année ne se dit que si elle n'est plus la nôtre. */
function formatDate(ts: number): string {
  const d = new Date(ts)
  return d.toLocaleDateString(tr('fr-FR', 'en-GB'), {
    day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}),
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
      `${n.poemes} poème${n.poemes > 1 ? 's' : ''} remis.`,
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

  const encre = seance?.ambiance.ink ?? '#0f0805'
  const bg = seance?.ambiance.bg ?? '#f0e4cc'
  const [chercher, setChercher] = useState(false)

  // ── Le voyage du feuillet (`lib/voyage.ts`) ──
  // La ligne touchée devient papier et se soulève, le reste du recueil
  // s'efface autour d'elle ; puis la page du poème reprend le mouvement.
  const [voyage, setVoyage] = useState<(Relais & { retrait?: number }) | null>(null)
  const contenuRef = useRef<HTMLDivElement>(null)
  // Le retour : la page du poème a joué la feuille qui redevient feuillet ;
  // ici, le recueil réapparaît autour et le feuillet se repose sur sa ligne,
  // le recueil défilé là où on l'avait laissé.
  const [retour, setRetour] = useState(() => reprendreRetour())
  const defileARendre = useRef(retour?.defile ?? null)
  useLayoutEffect(() => {
    if (defileARendre.current != null && poemes.length) { window.scrollTo(0, defileARendre.current); defileARendre.current = null }
  }, [poemes])
  const fuiteDuRecueil = (t: number) => {
    const f = lisse(part(t, VOYAGE.fuite)), el = contenuRef.current
    if (el) { el.style.opacity = String(1 - f); el.style.transform = `translateY(${(6 * f).toFixed(2)}px)` }
  }
  const metaDe = (poeme: Poeme) => {
    const mains = mainsDuPoeme(poeme)
    return [
      poeme.origine === 'jour'
        ? tr('Poème du jour', 'Poem of the day')
        : poeme.origine === 'carnet'
        ? tr('Recueilli par toi', 'Gathered by you')
        : NOMS_STRUCTURES[poeme.structureId] ?? poeme.structureId,
      ...(mains !== null && mains > 1 ? [libelleMains(mains)] : []),
      formatDate(poeme.dateCreation),
    ].join(', ')
  }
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

  /** Ce que la galerie en a dit, sous la carte d'un feuillet publié — ou rien. */
  function ligneEchos(lien: { id?: string } | undefined) {
    const e = lien?.id ? echos[lien.id] : undefined
    const l = e ? libelleEchos(e) : ''
    if (!l) return null
    return <p data-echos style={{ ...mono, fontSize: 15, lineHeight: 1.15, margin: '3px 0 0' }}>{l}</p>
  }

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">

      {voyage && (
        <FeuilletVoyageur
          {...voyage}
          jusqua={VOYAGE.relais}
          papier={bg}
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
          papier={bg}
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

        <EnTete retour={tr('Accueil', 'Home')} onRetour={() => navigate('/')}>
          {!chargement && poemes.length > 0 && (
            <button
              type="button" className="entete-retour" style={{ paddingInline: '12px 0' }}
              aria-expanded={chercher}
              onClick={() => { setChercher(v => !v); setRecherche('') }}
            >
              {chercher ? tr('Tout voir', 'Show all') : tr('Chercher', 'Search')}
            </button>
          )}
        </EnTete>

        {/* ── LE TITRE ── et le dodo, coupé par le bord : il n'existe plus que gravé. */}
        <div style={{ position: 'relative' }}>
          <img
            src={gravure('tete-dodo')} alt="" aria-hidden
            style={{ position: 'absolute', right: 'min(-60px, -25vw)', top: 6, width: 'min(226px, 56vw)', maxWidth: 'none', transform: 'scaleX(-1)', pointerEvents: 'none' }}
          />
          <Titre max={74} part={0.86} style={{ position: 'relative' }}>{tr('Mes poèmes', 'My poems')}</Titre>
        </div>

        {/* ── LE COURRIER ── une bande, et seulement s'il y a du nouveau. */}
        {!chargement && courrier && (
          <button
            type="button"
            onClick={() => { jouer('clic'); navigate(courrier.vers) }}
            data-courrier
            className="feuille"
            style={{ position: 'relative', margin: '22px calc(-1 * var(--marge)) 0', padding: '10px var(--marge) 13px' }}
          >
            <span style={{ ...mono, display: 'block', fontSize: 16 }}>{tr('Le courrier', 'Letters')}</span>
            <span style={{ ...phrase, display: 'block', fontSize: 18, lineHeight: 1.25 }}>{courrier.phrase}</span>
          </button>
        )}

        {/* ── LE CARNET ET LE REGISTRE ── chacun n'existe que s'il contient
            quelque chose : un carnet vide n'est pas une invitation, c'est un
            reproche, et le registre n'est pas une collection à remplir. */}
        {!chargement && (nRecolte > 0 || nVoix > 0) && (
          <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', marginTop: 12 }}>
            {nRecolte > 0 && (
              <button type="button" className="geste" onClick={() => { jouer('clic'); navigate('/recolte') }}>
                {tr(`Carnet : ${nRecolte} vers gardé${nRecolte > 1 ? 's' : ''}`, `Notebook: ${nRecolte} line${nRecolte > 1 ? 's' : ''} kept`)}
              </button>
            )}
            {nVoix > 0 && (
              <button type="button" className="geste" onClick={() => { jouer('clic'); navigate('/voix') }}>
                {tr(`Registre : ${nVoix} voix`, `Register: ${nVoix} voice${nVoix > 1 ? 's' : ''}`)}
              </button>
            )}
          </div>
        )}

        {/* ── CHERCHER ── */}
        {chercher && (
          <input
            type="search" autoFocus
            value={recherche}
            onChange={e => setRecherche(e.target.value)}
            placeholder={tr('Un mot du poème…', 'A word from the poem…')}
            aria-label={tr('Rechercher dans le recueil', 'Search the collection')}
            className="champ-net" style={{ position: 'relative', margin: '14px 0 6px' }}
          />
        )}

        {/* ── CHARGEMENT ── */}
        {chargement && <p style={{ ...phrase, margin: '40px 0' }}>{tr('On ouvre le recueil', 'Opening the collection')}<span className="points-attente" aria-hidden /></p>}

        {/* ── VIDE ── */}
        {!chargement && !aQuelqueChose && (
          <p style={{ ...phrase, fontSize: 24, lineHeight: 1.25, margin: '34px 0 0', maxWidth: '11em' }}>
            {tr("Aucun poème pour l'instant. Le premier s'écrit en deux minutes.", 'No poems yet. The first one takes two minutes to write.')}
          </p>
        )}

        {/* ── LE SOMMAIRE ── */}
        {!chargement && poemes.length > 0 && (() => {
          const termes = normaliser(recherche).split(/\s+/).filter(Boolean)
          const poemesFiltres = termes.length
            ? poemes.filter(p => {
                const hay = normaliser([p.titre ?? '', ...p.cases.map(c => c.texte), NOMS_STRUCTURES[p.structureId] ?? ''].join(' '))
                return termes.every(t => hay.includes(t))
              })
            : poemes

          return (
            <div className="double-filet sommaire" style={{ marginTop: nRecolte || nVoix || chercher ? 14 : 30 }}>
              <h2 className="sommaire-titre">{tr('Sommaire', 'Contents')}</h2>
              {termes.length > 0 && (
                <p role="status" style={{ ...mono, fontSize: 16, textAlign: 'center', margin: '0 0 4px' }}>
                  {poemesFiltres.length === 0
                    ? tr('Aucun poème trouvé.', 'No poem found.')
                    : `${poemesFiltres.length} ${tr('résultat', 'result')}${poemesFiltres.length !== 1 ? 's' : ''}`}
                </p>
              )}
              {poemesFiltres.map((poeme, i) => (
                <div
                  key={poeme.id}
                  data-carte
                  className="sommaire-ligne"
                  style={{ opacity: voyage?.id === poeme.id || retour?.id === poeme.id ? 0 : 1 }}
                >
                  <button
                    type="button"
                    onClick={e => { jouer('clic'); if (tutActif && tutEtape === T_BIBLIO) tutAvancer(); ouvrirPoeme(poeme, e.currentTarget) }}
                    className={tutActif && tutEtape === T_BIBLIO && i === 0 ? 'tut-cible' : undefined}
                  >
                    <LigneSommaire titre={poeme.titre || premierVers(poeme) || tr('Sans titre', 'Untitled')} meta={metaDe(poeme)} />
                    {ligneEchos(poeme.publication)}
                  </button>
                  <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'flex-end', gap: 8, flexShrink: 0 }}>
                    {/* L'illustration, si elle existe : une case vide vaudrait moins que rien. */}
                    {poeme.illustration?.url ? (
                      <img src={poeme.illustration.url} alt="" style={{ width: 48, height: 64, objectFit: 'cover' }} />
                    ) : <span />}
                    {/* Les coutures sont la meilleure page du jeu : un geste
                        d'ici, et non deux. Un bouton à part : un bouton dans un
                        bouton n'est pas du HTML valide. */}
                    <button
                      type="button"
                      onClick={() => { jouer('clic'); navigate(`/bibliotheque/${poeme.id}?coutures`) }}
                      aria-label={tr('Ouvrir les coutures de ce poème', 'Open this poem’s seams')}
                      style={{ ...mono, fontSize: 15, lineHeight: 1, padding: '3px 7px 5px', border: '2px solid', background: 'none', color: 'inherit', cursor: 'pointer' }}
                    >
                      {tr('Coutures', 'Seams')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        })()}

        {/* ── LES DESSINS ── */}
        {!chargement && dessins.length > 0 && !recherche && (
          <section style={{ marginTop: 34 }}>
            <h2 style={{ ...rubrique, fontSize: 38, margin: '0 0 12px' }}>{tr('Mes dessins', 'My drawings')}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '18px 12px' }}>
              {dessins.map(dessin => (
                <button
                  key={dessin.id}
                  type="button"
                  onClick={() => { jouer('clic'); navigate(`/bibliotheque/dessin/${dessin.id}`) }}
                  style={{ display: 'block', textAlign: 'left', padding: 0, background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}
                >
                  <img src={dessin.imageDataUrl} alt="" loading="lazy" style={{ display: 'block', width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', objectPosition: 'top', background: '#f3eee1' }} />
                  <span style={{ ...phrase, display: 'block', fontSize: 17, lineHeight: 1.2, margin: '7px 0 2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {dessin.titre ?? (dessin.texteVision ? dessin.texteVision.split('\n')[0] : tr('Sans titre', 'Untitled'))}
                  </span>
                  <span style={{ ...mono, display: 'block', fontSize: 15, lineHeight: 1.15 }}>
                    {dessin.nbBandes} {tr('bandes', 'bands')}, {formatDate(dessin.dateCreation)}
                  </span>
                  {ligneEchos(dessin.publication)}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* ── L'EMPORTER ──
            Les poèmes ne quittent jamais l'appareil. La phrase le dit, parce
            qu'un joueur qui change de téléphone doit l'avoir su AVANT. Et le
            bloc est TOUJOURS là : « Remettre » disparaissait exactement quand
            on en a besoin, après avoir tout perdu. */}
        {!chargement && (
          <section style={{ margin: '36px 0 20px' }}>
            <h2 style={{ ...rubrique, margin: '0 0 8px' }}>{aQuelqueChose ? tr("L'emporter", 'Take it with you') : tr('Le remettre', 'Put it back')}</h2>
            <p style={{ ...phrase, margin: 0 }}>
              {aQuelqueChose
                ? tr(
                    'Ce recueil ne vit que sur cet appareil. Vider ton navigateur, changer de téléphone ou réinstaller le jeu l’efface.',
                    'This collection lives only on this device. Clearing your browser, changing phone or reinstalling the game erases it.',
                  )
                : tr(
                    'Si tu as emporté un recueil depuis un autre appareil, remets-le ici.',
                    'If you took a collection from another device, put it back here.',
                  )}
            </p>
            <div className="gestes" style={{ marginTop: 8 }}>
              {aQuelqueChose && <button type="button" className="geste" onClick={emporterLisible}>{tr('À lire', 'Readable')}</button>}
              {aQuelqueChose && <button type="button" className="geste" onClick={emporterSauvegarde}>{tr('Sauvegarde', 'Backup')}</button>}
              <button type="button" className="geste" onClick={() => fichierRef.current?.click()}>{tr('Remettre', 'Restore')}</button>
            </div>
            <input
              ref={fichierRef}
              type="file"
              accept="application/json,.json"
              aria-label={tr('Choisir une sauvegarde', 'Choose a backup')}
              style={{ display: 'none' }}
              onChange={e => { const f = e.target.files?.[0]; if (f) restaurer(f); e.target.value = '' }}
            />
            {restauration && <p role="status" aria-live="polite" style={{ ...phrase, margin: '8px 0 0' }}>{restauration}</p>}
          </section>
        )}

        <BarreAction>
          <Action onClick={() => navigate('/config')} note={tr('un nouveau cadavre', 'a new corpse')}>{tr('Écrire', 'Write')}</Action>
        </BarreAction>
      </div>
      <TutorielCoach
        visible={tutActif && tutEtape === T_BIBLIO}
        etape={T_BIBLIO} total={TUTORIEL_TOTAL}
        titre={tr('Ton recueil', 'Your collection')}
        corps={tr("Tes poèmes vivent ici. Ouvre celui que tu viens d'écrire.", 'Your poems live here. Open the one you just wrote.')}
        cible={tr('Tape sur ton poème', 'Tap your poem')}
        onCompris={tutAvancer}
        labelCompris={tr('Plus tard', 'Later')}
        onPasser={tutTerminer}
      />
    </PageTransition>
  )
}
