import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import PageTransition from '../components/PageTransition'
import { gravure } from '../reve'
import { supabase } from '../lib/supabase'
import { useSound } from '../hooks/useSound'
import { useAuth } from '../hooks/useAuth'
import { useReactionsGalerie } from '../hooks/useReactionsGalerie'
import { Action, BarreAction, EnTete, Titre } from '../components/Interface'
import PleinePage from '../components/PleinePage'
import ImagePleinEcran from '../components/ImagePleinEcran'
import { mono, phrase, rubrique } from '../lib/typo'
import { corpsDuTitre } from '../lib/titre'
import { api } from '../lib/apiBase'
import { tr, langueActuelle } from '../i18n'
import { chargerPoemes, chargerDessins } from '../db'
import EntreeGalerie, { Planches } from '../components/EntreeGalerie'
import {
  type Publication, type TypePublication,
  languePublication, correspond, retenusDeLaSemaine,
} from '../lib/galerie'
import { almanach, type ChaineScellee } from '../lib/jour'

const PAGE_SIZE = 20
const COLONNES = 'id, type, titre, payload, image_url, author_pseudo, author_avatar, author_id, created_at, views_count'

type GalleryType = TypePublication
type GalleryItem = Publication

const REPORT_REASONS = [
  { id: 'inappropriate', label: tr('Contenu inapproprié', 'Inappropriate content') },
  { id: 'spam', label: tr('Spam', 'Spam') },
  { id: 'offensive', label: tr('Contenu offensant', 'Offensive content') },
  { id: 'other', label: tr('Autre', 'Other') },
] as const

// ── Auteurs masqués (App Store guideline 1.2 : bloquer un utilisateur abusif) ──
// Liste locale à l'appareil ; réinitialisable depuis Réglages.
export const MASQUES_KEY = 'auteurs-masques'

export function cleAuteur(item: { author_id?: string | null; author_pseudo: string }): string {
  return item.author_id ?? `p:${item.author_pseudo}`
}

function lireMasques(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(MASQUES_KEY) ?? '[]')) }
  catch { return new Set() }
}

/** « 28 SEPT. » — le jour UTC d'une chaîne scellée, comme l'almanach l'écrit. */
function dateNumero(jour: string): string {
  const d = new Date(`${jour}T12:00:00Z`)
  return d.toLocaleDateString(tr('fr-FR', 'en-GB'), { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

export default function Galerie() {
  const navigate = useNavigate()
  const { jouer } = useSound()
  const { user } = useAuth()

  const [onglet, setOnglet] = useState<GalleryType>('poeme')
  const [recherche, setRecherche] = useState('')
  const [items, setItems] = useState<GalleryItem[]>([])
  const [chargement, setChargement] = useState(true)
  const [chargementPlus, setChargementPlus] = useState(false)
  const [pageOffset, setPageOffset] = useState(0)
  const [encore, setEncore] = useState(true)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const { reactions, mine, charger: chargerReactions, basculer: toggleReaction } = useReactionsGalerie()
  const seenViews = useRef<Set<string>>(new Set())
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null)
  const [reportingId, setReportingId] = useState<string | null>(null)
  const [reportReason, setReportReason] = useState('')
  const [reportDetails, setReportDetails] = useState('')
  const [reportSending, setReportSending] = useState(false)
  const [reportDone, setReportDone] = useState(false)
  const [reportError, setReportError] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [masques, setMasques] = useState<Set<string>>(lireMasques)
  const [retenus, setRetenus] = useState<GalleryItem[]>([])
  const [numeros, setNumeros] = useState<ChaineScellee[]>([])
  // Les publications de ce téléphone : les rouvrir ne compte pas une
  // lecture. Un auteur qui relit son poème dix fois se serait annoncé dix
  // lecteurs — et c'est exactement le chiffre qu'on lui montre désormais.
  const siennes = useRef<Set<string>>(new Set())
  useEffect(() => {
    Promise.all([chargerPoemes(), chargerDessins()])
      .then(([p, d]) => {
        for (const x of [...p, ...d]) if (x.publication?.id) siennes.current.add(x.publication.id)
      })
      .catch(() => { /* stockage illisible : on compte, comme avant */ })
  }, [])

  const masquerAuteur = useCallback((item: GalleryItem) => {
    setMasques(prev => {
      const next = new Set(prev)
      next.add(cleAuteur(item))
      try { localStorage.setItem(MASQUES_KEY, JSON.stringify([...next])) } catch { /* plein */ }
      return next
    })
    setExpanded(null)
  }, [])

  const incrementView = useCallback(async (item: GalleryItem) => {
    const galleryId = item.id
    if (seenViews.current.has(galleryId)) return
    seenViews.current.add(galleryId)
    if (siennes.current.has(galleryId) || (user && item.author_id === user.id)) return
    try {
      const { error } = await supabase.rpc('increment_gallery_view', { g_id: galleryId })
      if (error) {
        console.error('[Galerie] Erreur incrément vue', error)
        return
      }
      const plusUn = (it: GalleryItem) => it.id === galleryId ? { ...it, views_count: (it.views_count ?? 0) + 1 } : it
      setItems(prev => prev.map(plusUn))
      setRetenus(prev => prev.map(plusUn))
    } catch (e) {
      console.error('[Galerie] Exception incrément vue', e)
    }
  }, [user])

  // La clé d'ouverture distingue le sommaire de la liste : une publication
  // retenue cette semaine figure aux deux endroits, et ne doit s'ouvrir
  // qu'à celui qu'on a touché.
  const handleExpand = useCallback((cle: string, item: GalleryItem) => {
    const next = expanded === cle ? null : cle
    setExpanded(next)
    if (next) incrementView(item)
  }, [expanded, incrementView])

  const envoyerSignalement = useCallback(async () => {
    if (!reportingId || !reportReason) return
    setReportSending(true)
    setReportError(false)
    try {
      const res = await fetch(api('/api/report'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gallery_id: reportingId,
          reason: reportReason,
          details: reportDetails || undefined,
          reporter_id: user?.id ?? null,
        }),
      })
      if (res.ok) {
        setReportDone(true)
        setTimeout(() => {
          setReportingId(null)
          setReportDone(false)
          setReportReason('')
          setReportDetails('')
        }, 2000)
      } else {
        setReportError(true)
      }
    } catch {
      setReportError(true)
    } finally {
      setReportSending(false)
    }
  }, [reportingId, reportReason, reportDetails, user])

  const supprimerItem = useCallback(async (id: string) => {
    setDeletingId(id)
    try {
      const { error } = await supabase.from('gallery').delete().eq('id', id)
      // Retirée aussi du sommaire de la semaine : elle y restait jusqu'au
      // rechargement, sous les yeux de l'auteur qui venait de la supprimer.
      if (!error) {
        setItems(prev => prev.filter(it => it.id !== id))
        setRetenus(prev => prev.filter(it => it.id !== id))
      }
    } catch { /* ignore */ } finally {
      setDeletingId(null)
    }
  }, [])

  const chargerItems = useCallback(async (type: GalleryType, offset: number, reset: boolean) => {
    if (reset) {
      setChargement(true)
      setItems([])
      setEncore(true)
    } else {
      setChargementPlus(true)
    }
    setErreur(null)

    try {
      // Le filtre de langue est côté client (langue portée par le payload) :
      // on avance dans les pages jusqu'à trouver des publications dans la
      // langue active, ou épuiser la table.
      let curseur = offset
      let fini = false
      let nouveaux: GalleryItem[] = []
      for (let tour = 0; tour < 5 && nouveaux.length === 0 && !fini; tour++) {
        const { data, error } = await supabase
          .from('gallery')
          .select(COLONNES)
          .eq('type', type)
          .order('created_at', { ascending: false })
          .range(curseur, curseur + PAGE_SIZE * 2 - 1)

        if (error) {
          console.error('[Galerie] Erreur de chargement', error)
          setErreur(tr('Impossible de charger la galerie.', 'Could not load the gallery.'))
          setChargement(false)
          setChargementPlus(false)
          return
        }

        const bruts = (data ?? []) as GalleryItem[]
        curseur += bruts.length
        fini = bruts.length < PAGE_SIZE * 2
        nouveaux = bruts.filter(it => languePublication(it) === langueActuelle())
      }

      setItems(prev => reset ? nouveaux : [...prev, ...nouveaux])
      setEncore(!fini)
      setPageOffset(curseur)
      setChargement(false)
      setChargementPlus(false)

      if (nouveaux.length > 0) {
        chargerReactions(nouveaux.map(n => n.id))
      }
    } catch (e) {
      console.error('[Galerie] Exception chargement', e)
      setErreur(tr('Impossible de charger la galerie.', 'Could not load the gallery.'))
      setChargement(false)
      setChargementPlus(false)
    }
  }, [chargerReactions])

  useEffect(() => {
    setExpanded(null)
    setRecherche('')
    chargerItems(onglet, 0, true)
  }, [onglet, chargerItems])

  // ── La semaine des lecteurs ──
  //
  // La seule découverte possible était le fil chronologique : un poème
  // publié lundi était enfoui jeudi, quels qu'aient été ses lecteurs. Trois
  // publications retenues par les réactions des sept derniers jours, en
  // tête des poèmes. Deux requêtes ; une panne n'affiche rien, et la liste
  // reste ce qu'elle était.
  useEffect(() => {
    if (onglet !== 'poeme') { setRetenus([]); return }
    let annule = false
    ;(async () => {
      try {
        const maintenant = Date.now()
        const { data, error } = await supabase
          .from('gallery_reactions')
          .select('gallery_id, emoji, reactor_key, created_at')
          .gte('created_at', new Date(maintenant - 7 * 86_400_000).toISOString())
          .limit(2000)
        if (error || !data?.length) return
        // On en prend plus que trois : la langue et le type ne se filtrent
        // qu'une fois les publications lues.
        const ids = retenusDeLaSemaine(data as { gallery_id: string; emoji: string; reactor_key: string; created_at: string }[], maintenant, 12)
        if (!ids.length) return
        const { data: rows, error: e2 } = await supabase.from('gallery').select(COLONNES).in('id', ids)
        if (e2 || !rows || annule) return
        const parId = new Map((rows as GalleryItem[]).map(r => [r.id, r]))
        const choisis = ids
          .map(id => parId.get(id))
          .filter((r): r is GalleryItem => !!r && r.type === 'poeme' && languePublication(r) === langueActuelle())
          .slice(0, 3)
        setRetenus(choisis)
        chargerReactions(choisis.map(r => r.id))
      } catch { /* le sommaire se tait */ }
    })()
    return () => { annule = true }
  }, [onglet, chargerReactions])

  // ── Les numéros du poème du jour ──
  //
  // Le second titre du sommaire. La galerie ne menait au rendez-vous que
  // par un lien d'en-tête, vers la journée en cours : les poèmes scellés,
  // les seuls de tout le jeu écrits par une foule, n'y figuraient nulle
  // part. Les trois derniers, dans la langue active — `almanach` filtre
  // déjà — et rien de plus que leur date et leur amorce : un nombre de vers
  // ou de mains ferait un palmarès. Une panne rend une liste vide, donc
  // rien.
  useEffect(() => {
    if (onglet !== 'poeme') { setNumeros([]); return }
    let annule = false
    almanach(3).then(a => { if (!annule) setNumeros(a) })
    return () => { annule = true }
  }, [onglet])

  // ── Les actions de modération, dans l'état déplié seulement ──
  function actionsDe(item: GalleryItem): React.ReactNode {
    if (user && item.author_id === user.id) {
      return (
        <button
          type="button" className="geste"
          onClick={() => {
            if (deletingId === item.id) return
            if (confirm(tr('Supprimer cette publication ?', 'Delete this publication?'))) supprimerItem(item.id)
          }}
        >
          {deletingId === item.id ? '…' : tr('Supprimer', 'Delete')}
        </button>
      )
    }
    return (
      <>
        <button
          type="button" className="geste"
          onClick={() => {
            setReportingId(item.id)
            setReportReason('')
            setReportDetails('')
          }}
        >
          {tr('Signaler', 'Report')}
        </button>
        <button
          type="button" className="geste"
          onClick={() => {
            if (confirm(tr(`Masquer toutes les publications de « ${item.author_pseudo} » ? (réversible dans Réglages)`, `Hide all publications from “${item.author_pseudo}”? (reversible in Settings)`))) {
              masquerAuteur(item)
            }
          }}
          aria-label={tr(`Masquer les publications de ${item.author_pseudo}`, `Hide publications from ${item.author_pseudo}`)}
        >
          {tr("Masquer l'auteur", 'Hide author')}
        </button>
      </>
    )
  }

  function propsEntree(item: GalleryItem, cle: string, domId: string) {
    return {
      item,
      ouvert: expanded === cle,
      onBasculer: () => handleExpand(cle, item),
      reactions: reactions[item.id] ?? {},
      mine: mine[item.id] ?? new Set<string>(),
      onReagir: (c: Parameters<typeof toggleReaction>[1]) => toggleReaction(item.id, c),
      onAgrandir: (src: string) => setLightboxSrc(src),
      actions: actionsDe(item),
      domId,
    }
  }

  function entree(item: GalleryItem, cle: string, domId: string) {
    return <EntreeGalerie key={cle} {...propsEntree(item, cle, domId)} />
  }

  const chargerPlus = () => {
    if (chargementPlus || !encore) return
    chargerItems(onglet, pageOffset, false)
  }

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">

      {/* ── LE SIGNALEMENT ── */}
      <PleinePage
        visible={!!reportingId}
        titre={tr('Signaler ce contenu', 'Report this content')}
        fermer={reportDone ? tr('Fermer', 'Close') : tr('Annuler', 'Cancel')}
        onFermer={() => { if (!reportSending) { setReportingId(null); setReportReason(''); setReportDetails(''); setReportError(false) } }}
      >
        <Titre niveau={2}>{tr('Signaler', 'Report')}</Titre>
        {reportDone ? (
          <p role="status" style={{ ...phrase, fontSize: 24, margin: '22px 0 0' }}>{tr('Signalement envoyé. Merci.', 'Report sent. Thank you.')}</p>
        ) : (
          <>
            <p style={{ ...phrase, margin: '18px 0 14px' }}>{tr('Qu’est-ce qui ne va pas dans cette publication ?', 'What is wrong with this publication?')}</p>
            <div className="choix-grille">
              {REPORT_REASONS.map(r => (
                <button key={r.id} type="button" aria-pressed={reportReason === r.id} onClick={() => setReportReason(r.id)}>{r.label}</button>
              ))}
            </div>
            <textarea
              value={reportDetails}
              onChange={e => setReportDetails(e.target.value)}
              placeholder={tr('Détails (facultatif)…', 'Details (optional)…')}
              aria-label={tr('Détails (facultatif)', 'Details (optional)')}
              maxLength={500}
              rows={3}
              className="champ-net"
              style={{ resize: 'none', margin: '16px 0 0' }}
            />
            {reportError && (
              <p role="alert" style={{ ...phrase, margin: '14px 0 0' }}>
                {tr("L'envoi a échoué. Vérifie ta connexion et réessaie.", 'Sending failed. Check your connection and try again.')}
              </p>
            )}
            <BarreAction>
              <Action onClick={envoyerSignalement} disabled={!reportReason || reportSending} note={reportSending ? tr('en cours…', 'in progress…') : tr('à la rédaction', 'to the editors')}>
                {tr('Envoyer', 'Send')}
              </Action>
            </BarreAction>
          </>
        )}
      </PleinePage>

      <ImagePleinEcran visible={!!lightboxSrc} url={lightboxSrc} alt={tr('Image de la publication', 'Image from the publication')} onFermer={() => setLightboxSrc(null)} />

      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">

        <EnTete retour={tr('Accueil', 'Home')} onRetour={() => navigate('/')}>
          <button type="button" className="entete-retour" style={{ paddingInline: '12px 0' }} onClick={() => { jouer('clic'); navigate('/poeme-du-jour') }}>
            {tr('Poème du jour', 'Poem of the day')}
          </button>
        </EnTete>

        {/* ── LE TITRE ── et le poisson, coupé par le bord. */}
        <Titre style={{ fontSize: corpsDuTitre(tr('La galerie', 'The gallery'), 74, { ligne: true }) }}>{tr('La galerie', 'The gallery')}</Titre>
        <div style={{ position: 'relative', height: 'min(132px, 34vw)', overflow: 'hidden', margin: '6px calc(-1 * var(--marge)) 0' }}>
          <img
            src={gravure('tete-poisson')} alt="" aria-hidden
            style={{ position: 'absolute', right: 'min(-34px, -9vw)', top: 0, width: 'min(222px, 56vw)', maxWidth: 'none', transform: 'scaleX(-1)' }}
          />
          <p style={{ ...phrase, position: 'absolute', left: 'var(--marge)', bottom: 14, margin: 0, maxWidth: '9.5em' }}>
            {tr('Les cadavres des autres joueurs.', 'The other players’ corpses.')}
          </p>
        </div>

        <div className="choix" role="group" aria-label={tr('Ce que montre la galerie', 'What the gallery shows')} style={{ position: 'relative', background: 'var(--reve-bg)' }}>
          {(['poeme', 'dessin'] as const).map(t => (
            <button
              key={t} type="button" aria-pressed={onglet === t}
              className={onglet === t ? 'choix-option choix-retenue' : 'choix-option'}
              onClick={() => { jouer('clic'); setOnglet(t) }}
            >
              {t === 'poeme' ? tr('Poèmes', 'Poems') : tr('Dessins', 'Drawings')}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={recherche}
          onChange={e => setRecherche(e.target.value)}
          placeholder={tr('Un vers, un titre, un nom…', 'A line, a title, a name…')}
          aria-label={tr('Rechercher un vers, un titre ou un auteur', 'Search a line, a title or an author')}
          enterKeyHint="search"
          className="champ-net"
          style={{ margin: '10px 0 22px' }}
        />

        {chargement && <p style={{ ...phrase, margin: '20px 0' }}>{tr('On ouvre la galerie', 'Opening the gallery')}<span className="points-attente" aria-hidden /></p>}

        {!chargement && erreur && <p role="alert" style={{ ...phrase, fontSize: 21, margin: '20px 0' }}>{erreur}</p>}

        {/* ── VIDE ── */}
        {!chargement && !erreur && items.length === 0 && (
          <>
            <p style={{ ...phrase, fontSize: 24, lineHeight: 1.25, margin: '14px 0 0' }}>
              {tr("Aucune création partagée pour l'instant.", 'No shared creations yet.')}{' '}
              {onglet === 'poeme'
                ? tr('Compose un poème, puis publie-le depuis ton recueil.', 'Write a poem, then publish it from your collection.')
                : tr('Dessine un cadavre, puis publie-le depuis ton recueil.', 'Draw a corpse, then publish it from your collection.')}
            </p>
            <BarreAction>
              <Action
                onClick={() => { jouer('clic'); navigate(onglet === 'poeme' ? '/config' : '/config-dessin') }}
                note={tr('un nouveau cadavre', 'a new corpse')}
              >
                {onglet === 'poeme' ? tr('Écrire', 'Write') : tr('Dessiner', 'Draw')}
              </Action>
            </BarreAction>
          </>
        )}

        {/* ── LA SEMAINE DES LECTEURS ── */}
        {!chargement && !erreur && onglet === 'poeme' && !recherche.trim() && (() => {
          const visibles = retenus.filter(it => !masques.has(cleAuteur(it)))
          if (!visibles.length) return null
          return (
            <section aria-labelledby="titre-semaine" style={{ marginBottom: 30 }}>
              <h2 id="titre-semaine" style={{ ...rubrique, margin: '0 0 10px' }}>
                {tr('La semaine des lecteurs', "The readers' week")}
              </h2>
              {visibles.map(item => entree(item, `s:${item.id}`, `semaine-${item.id}`))}
            </section>
          )
        })()}

        {/* ── LES NUMÉROS DU POÈME DU JOUR ── */}
        {!chargement && !erreur && onglet === 'poeme' && !recherche.trim() && numeros.length > 0 && (
          <nav aria-label={tr('Numéros du poème du jour', 'Past issues of the poem of the day')} style={{ marginBottom: 30 }}>
            <h2 style={{ ...rubrique, margin: '0 0 10px' }}>{tr('Les poèmes du jour', 'Poems of the day')}</h2>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {numeros.map(n => (
                <li key={n.id} className="ligne-galerie" style={{ padding: 0 }}>
                  <Link
                    to={`/poeme-du-jour?jour=${n.jour}`}
                    onClick={() => jouer('clic')}
                    style={{ display: 'flex', alignItems: 'baseline', gap: 14, minHeight: 44, padding: '10px 0 12px', color: 'inherit', textDecoration: 'none' }}
                  >
                    <span style={{ ...phrase, fontSize: 19, lineHeight: 1.2, minWidth: 0, overflowWrap: 'anywhere' }}>{n.amorce}</span>
                    <span style={{ ...mono, fontSize: 15, marginLeft: 'auto', flexShrink: 0 }}>{dateNumero(n.jour)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {/* ── LA LISTE ── */}
        {!chargement && !erreur && items.length > 0 && (() => {
          const visibles = items.filter(it => !masques.has(cleAuteur(it)))
          const itemsFiltres = recherche.trim()
            ? visibles.filter(it => correspond(it, recherche))
            : visibles
          if (itemsFiltres.length === 0) {
            return <p role="status" style={{ ...phrase, margin: '6px 0 24px' }}>{tr(`Aucun résultat pour « ${recherche} ».`, `No results for “${recherche}”.`)}</p>
          }
          if (onglet === 'dessin') {
            // La planche : deux colonnes, chaque dessin à sa hauteur
            // entière, et les détails sous la rangée (`Planches`).
            return <Planches items={itemsFiltres} propsDe={item => propsEntree(item, item.id, `pub-${item.id}`)} />
          }
          return (
            <section aria-label={tr('Publications', 'Publications')}>
              {recherche.trim() === '' && (numeros.length > 0 || retenus.some(r => !masques.has(cleAuteur(r)))) && (
                <h2 style={{ ...rubrique, margin: '0 0 10px' }}>{tr('Au fil des jours', 'Day by day')}</h2>
              )}
              {itemsFiltres.map(item => entree(item, item.id, `pub-${item.id}`))}
            </section>
          )
        })()}

        {!chargement && !erreur && items.length > 0 && encore && (
          <button type="button" className="btn-primaire" onClick={chargerPlus} disabled={chargementPlus} style={{ width: '100%', margin: '22px 0 12px' }}>
            {chargementPlus ? <>{tr('On cherche la suite', 'Fetching more')}<span className="points-attente" aria-hidden /></> : tr('La suite', 'More')}
          </button>
        )}
        {!chargement && !erreur && items.length > 0 && !encore && (
          <p style={{ ...mono, fontSize: 17, textAlign: 'center', margin: '20px 0 8px' }}>{tr('Fin', 'The end')}</p>
        )}
      </div>
    </PageTransition>
  )
}
