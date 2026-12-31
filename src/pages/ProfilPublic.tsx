import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import PageTransition from '../components/PageTransition'
import { supabase } from '../lib/supabase'
import { EnTete, Titre } from '../components/Interface'
import ImagePleinEcran from '../components/ImagePleinEcran'
import { phrase, rubrique } from '../lib/typo'
import { tr } from '../i18n'
import { useAuth } from '../hooks/useAuth'
import { useReactionsGalerie } from '../hooks/useReactionsGalerie'
import EntreeGalerie, { Planches } from '../components/EntreeGalerie'
import { type Publication, estAnonyme, motifExact, memePseudo } from '../lib/galerie'

/**
 * La page d'un auteur — `/u/:pseudo`.
 *
 * Elle répétait les fautes de la galerie (cases jointes par « · », une par
 * ligne, emoji en couleur) et les répète donc plus : elle compose ses
 * entrées avec les mêmes pièces que la galerie, poèmes au sommaire et
 * dessins en planche.
 *
 * Deux défauts propres à la page, corrigés ici :
 * - `/u/Anonyme` rassemblait tous ceux qui avaient publié sans compte sous
 *   un même nom. Un anonyme n'a pas de page : c'est ce qu'anonyme veut dire.
 * - le pseudo partait tel quel dans un `ilike`, où `%` et `_` sont des
 *   jokers : « M_reille » ouvrait la page de Mireille. `*` aussi, que
 *   PostgREST change en `%` : d'où le tri par `memePseudo` au retour.
 */
export default function ProfilPublic() {
  const navigate = useNavigate()
  const params = useParams<{ pseudo: string }>()
  const pseudoParam = params.pseudo ?? ''
  const { user } = useAuth()

  const anonyme = estAnonyme(pseudoParam)
  const [items, setItems] = useState<Publication[]>([])
  const [chargement, setChargement] = useState(!anonyme)
  const [erreur, setErreur] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null)
  const { reactions, mine, charger: chargerReactions, basculer } = useReactionsGalerie('[ProfilPublic]')
  const seenViews = useRef<Set<string>>(new Set())

  const incrementView = useCallback(async (item: Publication) => {
    if (seenViews.current.has(item.id)) return
    seenViews.current.add(item.id)
    // Sa propre page relue ne se compte pas comme une lecture.
    if (user && item.author_id === user.id) return
    try {
      const { error } = await supabase.rpc('increment_gallery_view', { g_id: item.id })
      if (error) { console.error('[ProfilPublic] Erreur incrément vue', error); return }
      setItems(prev => prev.map(it => it.id === item.id ? { ...it, views_count: (it.views_count ?? 0) + 1 } : it))
    } catch (e) {
      console.error('[ProfilPublic] Exception incrément vue', e)
    }
  }, [user])

  const handleExpand = useCallback((item: Publication) => {
    const next = expanded === item.id ? null : item.id
    setExpanded(next)
    if (next) incrementView(item)
  }, [expanded, incrementView])

  useEffect(() => {
    if (anonyme) { setChargement(false); return }
    let annule = false
    async function charger() {
      setChargement(true)
      setErreur(null)
      try {
        const { data, error } = await supabase
          .from('gallery')
          .select('id, type, titre, payload, image_url, author_pseudo, author_avatar, author_id, created_at, views_count')
          .ilike('author_pseudo', motifExact(pseudoParam))
          .order('created_at', { ascending: false })

        if (annule) return
        if (error) {
          console.error('[ProfilPublic] Erreur de chargement', error)
          setErreur(tr('Impossible de charger ce profil.', 'Could not load this profile.'))
          setChargement(false)
          return
        }
        // Le motif ramène large (`*` y devient `_`, un caractère quelconque) ;
        // l'égalité trie. Sans elle, l'auteur « M* » verrait sa page
        // rassembler Mo, Mu et Ma.
        const rows = ((data ?? []) as Publication[]).filter(r => memePseudo(r.author_pseudo, pseudoParam))
        setItems(rows)
        setChargement(false)
        if (rows.length > 0) chargerReactions(rows.map(r => r.id))
      } catch (e) {
        if (annule) return
        console.error('[ProfilPublic] Exception chargement', e)
        setErreur(tr('Impossible de charger ce profil.', 'Could not load this profile.'))
        setChargement(false)
      }
    }
    charger()
    return () => { annule = true }
  }, [pseudoParam, anonyme, chargerReactions])

  const titreAffichePseudo = items[0]?.author_pseudo ?? pseudoParam
  const poemes = items.filter(it => it.type === 'poeme')
  const dessins = items.filter(it => it.type === 'dessin')

  function props(item: Publication) {
    return {
      item,
      ouvert: expanded === item.id,
      onBasculer: () => handleExpand(item),
      reactions: reactions[item.id] ?? {},
      mine: mine[item.id] ?? new Set<string>(),
      onReagir: (c: Parameters<typeof basculer>[1]) => basculer(item.id, c),
      onAgrandir: (src: string) => setLightboxSrc(src),
      sansLienAuteur: true,
      domId: `pub-${item.id}`,
    }
  }

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">

      <ImagePleinEcran visible={!!lightboxSrc} url={lightboxSrc} alt={tr('Image de la publication', 'Image from the publication')} onFermer={() => setLightboxSrc(null)} />

      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
        <EnTete retour={tr('Galerie', 'Gallery')} onRetour={() => navigate('/galerie')} />

        <Titre style={{ overflowWrap: 'anywhere' }}>{titreAffichePseudo}</Titre>
        <p style={{ ...phrase, margin: '14px 0 22px' }}>
          {!chargement && !erreur && items.length === 0
            ? anonyme
              ? tr('Les anonymes n’ont pas de page : c’est ce qu’anonyme veut dire.', 'Anonymous authors have no page: that is what anonymous means.')
              : tr('Aucune œuvre publiée sous ce nom.', 'No works published under this name.')
            : tr('Œuvres publiées', 'Published works')}
          {chargement && <span className="points-attente" aria-hidden />}
        </p>

        {!chargement && erreur && <p role="alert" style={{ ...phrase, fontSize: 21, margin: '0 0 20px' }}>{erreur}</p>}

        {/* ── POÈMES — au sommaire ── */}
        {!chargement && !erreur && poemes.length > 0 && (
          <section aria-label={tr('Poèmes', 'Poems')}>
            {poemes.map(item => <EntreeGalerie key={item.id} {...props(item)} />)}
          </section>
        )}

        {/* ── DESSINS — en planche ── */}
        {!chargement && !erreur && dessins.length > 0 && (
          <section aria-labelledby="titre-planches" style={{ marginTop: poemes.length ? 28 : 0 }}>
            <h2 id="titre-planches" style={{ ...rubrique, margin: '0 0 12px' }}>{tr('Planches', 'Plates')}</h2>
            <Planches items={dessins} propsDe={props} />
          </section>
        )}

        {!chargement && items.length === 0 && (
          <button type="button" className="btn-second" style={{ marginTop: 'auto' }} onClick={() => navigate('/galerie')}>
            {tr('Retour à la galerie', 'Back to the gallery')}
          </button>
        )}
      </div>
    </PageTransition>
  )
}
