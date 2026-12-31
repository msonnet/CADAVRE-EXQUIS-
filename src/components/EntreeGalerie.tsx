import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import PoemeDevoile from './PoemeDevoile'
import FeuilletVoyageur from './FeuilletVoyageur'
import { useReve, cadavreDuPoeme } from '../reve'
import { VOYAGE, part, lisse, courbeGlisse, type Relais } from '../lib/voyage'
import { papierDeLAffiche } from '../lib/papier'
import { lignesDuFeuillet } from '../lib/plis'
import { incipitDe } from '../lib/composition'
import MainsDuVers from './MainsDuVers'
import BoutonRecolte from './BoutonRecolte'
import { fonctionDeCase } from '../lib/reliure'
import { mono, phrase } from '../lib/typo'
import { tr } from '../i18n'
import { toRomain } from '../lib/attribution'
import {
  REACTIONS, type CleReaction, type PoemePublie, type Publication,
  lirePoemePublie, lireDessinPublie, versPublies, tetePublication,
  dateSignature, estAnonyme, attributionPubliee, aDesCoutures, libelleEchos,
} from '../lib/galerie'

/**
 * Une entrée du sommaire de la galerie — et une planche, pour les dessins.
 *
 * ── Ce qui était faux ─────────────────────────────────────────────────────
 *
 * Chaque publication était une boîte à filet, un « + » carré dans le coin,
 * quatre pastilles d'emoji et un œil : la grammaire d'un fil de réseau
 * social, sous un jeu qui se présente comme une revue. Et le poème y était
 * en morceaux (voir `lib/galerie.ts`).
 *
 * Une entrée est maintenant ce qu'elle serait au sommaire d'une revue :
 * le titre — ou, faute de titre, l'incipit — en Bodoni, la signature
 * dessous, un filet pour séparer. Toucher le
 * titre ouvre le poème ENTIER, recousu comme au recueil, avec ses débords
 * en retrait : un vers trop long pour l'écran se replie sous lui-même et
 * ne se confond pas avec le vers suivant.
 *
 * Le titre est le seul bouton de l'entrée. La signature est un lien vers
 * l'auteur, les réactions sont des boutons : rien n'est imbriqué, un bouton
 * dans un bouton n'est pas du HTML valide et le clavier n'y entre jamais.
 */

interface Commun {
  item: Publication
  ouvert: boolean
  onBasculer: () => void
  /** Réactions reçues, par clé — et celles que ce lecteur a posées. */
  reactions: Record<string, number>
  mine: Set<string>
  onReagir: (cle: CleReaction) => void
  onAgrandir: (src: string) => void
  /** Signaler, masquer, supprimer — dans l'état déplié seulement. */
  actions?: React.ReactNode
  /** Sur la page de l'auteur, son nom ne mène nulle part de plus. */
  sansLienAuteur?: boolean
  domId: string
}

/** Un trait plein sous le nom : c'est un lien, dans le corps d'une phrase. */
const lienNom: React.CSSProperties = { color: 'inherit', textDecoration: 'underline', textDecorationThickness: 1, textUnderlineOffset: 3 }

function NomAuteur({ item, sansLien }: { item: Publication; sansLien?: boolean }) {
  const nom = item.author_pseudo
  // Les anonymes n'ont pas de page : `/u/Anonyme` rassemblait sous un même
  // nom tous ceux qui avaient publié sans compte.
  if (sansLien || estAnonyme(item.author_pseudo)) return <>{nom}</>
  return (
    <Link to={`/u/${encodeURIComponent(item.author_pseudo)}`} className="lien-signature" style={lienNom}>
      {nom}
    </Link>
  )
}

/** Les quatre réactions : un mot à prendre, comme un petit papier. */
export function RangeeReactions({ item, reactions, mine, onReagir }: Pick<Commun, 'item' | 'reactions' | 'mine' | 'onReagir'>) {
  return (
    <div role="group" aria-label={tr('Réagir', 'React')} className="choix-grille" style={{ marginTop: 16 }}>
      {REACTIONS.map(r => {
        const n = reactions[r.cle] ?? 0
        return (
          <button
            key={r.cle}
            type="button"
            onClick={() => onReagir(r.cle)}
            aria-pressed={mine.has(r.cle)}
            aria-label={`${r.libelle()}${n > 0 ? ` — ${n}` : ''}`}
            data-reaction={r.cle}
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <span>{r.libelle()}</span>
            {n > 0 && <span aria-hidden>{n}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** Signaler, masquer, supprimer : des mots sur une ligne. */
function Actions({ children }: { children: React.ReactNode }) {
  return <div className="gestes" style={{ marginTop: 8 }}>{children}</div>
}

/** La ligne de signature : « Mireille, 29 septembre », et ce qu'il a reçu. */
function Signature({ item, echos, sansLien }: { item: Publication; echos: string; sansLien?: boolean }) {
  return (
    <div style={{ ...mono, fontSize: 15, lineHeight: 1.3, marginTop: 5 }}>
      <NomAuteur item={item} sansLien={sansLien} />, {dateSignature(item.created_at)}
      {/* Une ligne à part, toujours : à droite quand elle tenait, dessous
          quand elle ne tenait pas, elle changeait de place d'une entrée à
          l'autre et le sommaire perdait sa colonne. */}
      {echos && <div data-echos>{echos}</div>}
    </div>
  )
}

const teteStyle: React.CSSProperties = { fontFamily: "'Bodoni Texte', serif", fontWeight: 700, fontSize: 21, lineHeight: 1.14, letterSpacing: '-0.01em' }
const deuxLignes = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', paddingBottom: '0.14em', marginBottom: '-0.14em' } as React.CSSProperties

const mouvementReduit = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * Sous un vers publié : la main qui l'a écrit, et de quoi l'emporter.
 *
 * Le carnet ne récoltait que ses propres coutures : la galerie, où se lisent
 * les vers qu'on n'a pas écrits, n'en laissait emporter aucun. La signature
 * est celle que la ligne imprime — le nom de l'auteur, jamais « toi ».
 */
function CoutureDeLaLigne({ item, poeme, cases: i }: { item: Publication; poeme: PoemePublie; cases: number }) {
  const cas = poeme.cases[i]
  if (!cas) return null
  const { texte, voix } = attributionPubliee(cas, item.author_pseudo)
  const main = [fonctionDeCase(cas)?.trim(), texte, ...voix].filter(Boolean).join(' · ')
  return (
    <div data-couture style={{ margin: '4px 0 8px' }}>
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 10px' }}>
        <span style={{ ...mono, fontSize: 17, lineHeight: 1.15 }}>{main}</span>
        {cas.texte?.trim() && (
          <BoutonRecolte
            texte={cas.texte.trim()}
            poemeTitre={tetePublication(item)}
            datePoeme={Date.parse(item.created_at) || undefined}
            signature={[texte, ...voix].join(' · ')}
            nbVoix={cas.nbVoix}
            auteur={cas.auteur}
          />
        )}
      </div>
      {cas.mains?.length ? <MainsDuVers mains={cas.mains} main={item.author_pseudo} /> : null}
    </div>
  )
}

export default function EntreeGalerie(props: Commun) {
  const { item, ouvert, onBasculer, reactions, actions, sansLienAuteur, domId, onAgrandir } = props
  const [coutures, setCoutures] = useState(false)
  const poeme = lirePoemePublie(item.payload)
  const tete = tetePublication(item)
  const vers = poeme ? versPublies(poeme) : []
  const echos = libelleEchos({ lectures: item.views_count ?? 0, reactions })

  // ── Le poème sur SA feuille, déjà dépliée (11 novembre) ──
  // Comme au recueil et à la fin de partie : une bande par main, le papier
  // de l'ambiance, sa gravure. Sans titre, la tête ouverte se réduit à
  // l'incipit : la feuille porte le poème, il n'est pas écrit deux fois.
  const seance = useReve()
  const encre = seance?.ambiance.ink ?? '#0f0805'
  const fond = seance?.ambiance.bg ?? '#f0e4cc'
  const pieces = poeme ? lignesDuFeuillet(poeme.structureId, poeme.cases.map(c => c.texte ?? '')) : { lignes: [], cases: [] }
  const lignes = pieces.lignes
  const aUnTitre = !!(item.titre?.trim() || poeme?.titre?.trim())
  const teteAffichee = ouvert && !aUnTitre && vers.length ? incipitDe(vers.join('\n')) : tete

  // ── Le voyage, sur place (`lib/voyage.ts`) ──
  // La ligne touchée devient papier et se soulève, puis glisse sous le titre
  // et grandit jusqu'à la feuille ; la place s'ouvre avec elle, ce qui suit
  // arrive après. Refermer refait le chemin à l'envers, plus vite.
  const [voyage, setVoyage] = useState<Relais | null>(null)
  const [posee, setPosee] = useState(true)
  const teteRef = useRef<HTMLDivElement>(null)
  const zoneRef = useRef<HTMLDivElement>(null)
  const feuilleRef = useRef<HTMLDivElement>(null)
  const suiteRef = useRef<HTMLDivElement>(null)
  const basculer = () => {
    if (voyage) return
    const el = teteRef.current
    if (!poeme || !lignes.length || !el || mouvementReduit()) { onBasculer(); return }
    const r = el.getBoundingClientRect()
    const v: Relais = { id: item.id, de: { x: r.left, y: r.top, w: r.width, h: r.height }, titre: tete, meta: '', depart: performance.now() }
    if (ouvert) { setVoyage({ ...v, sens: -1 }); return }
    setPosee(false)
    setVoyage({ ...v, sens: 1 })
    onBasculer()
  }
  // Refermée d'ailleurs (une autre entrée s'ouvre) : le voyage s'arrête là.
  useEffect(() => {
    if (!ouvert && voyage?.sens === 1) { setVoyage(null); setPosee(true); if (teteRef.current) teteRef.current.style.opacity = '' }
  }, [ouvert]) // eslint-disable-line react-hooks/exhaustive-deps
  const regler = (t: number) => {
    const z = zoneRef.current, s = suiteRef.current, h = teteRef.current
    if (z) z.style.height = `${(z.scrollHeight * courbeGlisse(part(t, VOYAGE.glisse))).toFixed(1)}px`
    if (s) s.style.opacity = String(lisse(part(t, [VOYAGE.arrivee, VOYAGE.fin])))
    if (h) h.style.opacity = String(lisse(part(t, VOYAGE.ligne)))
    setPosee(t >= VOYAGE.arrivee)
  }
  const nettoyer = () => {
    for (const el of [zoneRef.current, suiteRef.current, teteRef.current]) if (el) { el.style.height = ''; el.style.opacity = '' }
  }

  return (
    <article className="ligne-galerie">
      {voyage && (
        <FeuilletVoyageur
          {...voyage}
          jusqua={voyage.sens === -1 ? 0 : VOYAGE.fin}
          ligne={
            <div style={{ color: encre }}>
              <span style={{ ...teteStyle, ...deuxLignes }}>{tete}</span>
              <Signature item={item} echos={echos} sansLien />
            </div>
          }
          papier={fond}
          encre={encre}
          vers={() => {
            const r = feuilleRef.current?.getBoundingClientRect()
            return r && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null
          }}
          feuille={() => feuilleRef.current}
          onInstant={regler}
          onFin={() => {
            if (voyage.sens === -1) { if (teteRef.current) teteRef.current.style.opacity = ''; onBasculer() }
            else nettoyer()
            setPosee(true); setVoyage(null)
          }}
        />
      )}
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        {/* La vignette, comme sur la carte du recueil : décorative, le titre
            est juste à côté. Ouvert, l'illustration passe en pleine largeur. */}
        {item.image_url && !ouvert && (
          <img
            src={item.image_url} alt="" loading="lazy"
            style={{ width: 54, height: 72, objectFit: 'cover', flexShrink: 0 }}
          />
        )}
        <div ref={teteRef} style={{ flex: 1, minWidth: 0 }}>
          <button
            onClick={basculer}
            aria-expanded={ouvert}
            aria-controls={domId}
            style={{
              display: 'block', width: '100%', textAlign: 'left', padding: 0,
              background: 'none', border: 'none', cursor: 'pointer', color: 'inherit',
            }}
          >
            <span style={{ ...teteStyle, ...(ouvert ? { display: 'block' } : deuxLignes) }}>{teteAffichee}</span>
          </button>
          <Signature item={item} echos={echos} sansLien={sansLienAuteur} />
        </div>
      </div>

      {ouvert && (
        <div
          ref={zoneRef}
          id={domId}
          style={{ marginTop: 12, ...(voyage ? { overflow: 'hidden', ...(voyage.sens === 1 ? { height: 0 } : {}) } : {}) }}
        >
          {/* Le poème entier, sur sa feuille. `relative` : positionné et
              placé après la signature, il passe au-dessus de la zone d'appui
              du lien auteur qui descend jusqu'ici quand l'entrée n'a pas
              encore d'échos — toucher le premier vers ne doit mener nulle
              part. */}
          {lignes.length > 0 && (
            <div ref={feuilleRef} style={{ position: 'relative', margin: '0 calc(-1 * var(--marge))', visibility: posee ? undefined : 'hidden' }}>
              <PoemeDevoile
                lignes={lignes}
                actif
                pose
                cadavre={cadavreDuPoeme(item.id)}
                apres={coutures && poeme ? (j => <CoutureDeLaLigne item={item} poeme={poeme} cases={pieces.cases[j]} />) : undefined}
                papier={papierDeLAffiche(fond, encre)}
                style={{ color: encre }}
              />
            </div>
          )}
          <div ref={suiteRef} style={voyage?.sens === 1 ? { opacity: 0 } : undefined}>

          {item.image_url && (
            <button
              onClick={() => onAgrandir(item.image_url!)}
              aria-label={tr("Agrandir l'illustration", 'Enlarge the illustration')}
              style={{ display: 'block', width: 'calc(100% + 2 * var(--marge))', margin: '16px calc(-1 * var(--marge)) 0', padding: 0, background: 'none', border: 'none', cursor: 'zoom-in' }}
            >
              <img src={item.image_url} alt="" loading="lazy" style={{ width: '100%', height: 'auto', display: 'block' }} />
            </button>
          )}

          {poeme && aDesCoutures(poeme) && (
            <button type="button" className="geste" onClick={() => setCoutures(c => !c)} aria-expanded={coutures} aria-controls={domId} style={{ marginTop: 6 }}>
              {tr('Coutures', 'Seams')}
            </button>
          )}

          <RangeeReactions {...props} />
          {actions && <Actions>{actions}</Actions>}
          </div>
        </div>
      )}
    </article>
  )
}

/**
 * Une planche du cahier de dessins — « Pl. III, Mireille ».
 *
 * Les dessins étaient des vignettes de 120 px de haut, centrées dans un
 * cadre blanc pleine largeur : un dessin vertical de trois mains n'en
 * montrait que la tête. Ils se rangent maintenant deux par deux, à leur
 * hauteur entière.
 *
 * Ouverte, la planche ne bouge PAS. Premier jet : elle passait en pleine
 * largeur, et `row dense` remplissait le trou — toucher PL. II la faisait
 * quitter sa case, PL. III remontait à sa place, et le dessin réapparaissait
 * dessous à 860 px de haut, la légende et ⚑ ⊘ loin sous le pli. On touchait
 * une image et une autre venait sous le doigt. Les détails s'ouvrent donc
 * sous la RANGÉE, en pleine largeur, et l'agrandissement passe par la
 * visionneuse — l'ordre du document est celui de l'écran.
 */
export function PlancheGalerie(props: Commun & { numero: number }) {
  const { item, ouvert, onBasculer, sansLienAuteur, domId, numero } = props
  const d = lireDessinPublie(item.payload)
  const src = item.image_url ?? d?.imageDataUrl ?? null
  const tete = tetePublication(item)
  const pl = `Pl. ${toRomain(numero)}`
  // La planche ouverte se marque par un filet épais : ses détails sont
  // sous la rangée, il faut savoir de laquelle des deux ils parlent.
  const cadre: React.CSSProperties = ouvert ? { outline: '5px solid var(--reve-ink)', outlineOffset: -5 } : {}
  return (
    <figure data-planche={numero} style={{ margin: 0, minWidth: 0 }}>
      <button
        onClick={onBasculer}
        aria-expanded={ouvert}
        aria-controls={domId}
        aria-label={`${pl} — ${tete}`}
        style={{ display: 'block', width: '100%', padding: 0, background: 'none', border: 'none', cursor: 'pointer' }}
      >
        {src
          ? <img src={src} alt="" loading="lazy" style={{ width: '100%', height: 'auto', display: 'block', background: '#f3eee1', ...cadre }} />
          : <span style={{ display: 'block', aspectRatio: '3 / 4', border: '2px solid', ...cadre }} />}
      </button>
      <figcaption style={{ ...mono, fontSize: 15, lineHeight: 1.2, marginTop: 6 }}>
        {pl}, <NomAuteur item={item} sansLien={sansLienAuteur} />
      </figcaption>
    </figure>
  )
}

/** Ce qu'une planche ouverte dit d'elle, sous sa rangée. */
function DetailsPlanche(props: Commun & { numero: number }) {
  const { item, reactions, actions, sansLienAuteur, domId, onAgrandir, numero } = props
  const d = lireDessinPublie(item.payload)
  const src = item.image_url ?? d?.imageDataUrl ?? null
  const echos = libelleEchos({ lectures: item.views_count ?? 0, reactions })
  return (
    // `relative`, comme le poème ouvert : la zone d'appui du nom, dans la
    // légende juste au-dessus, descend jusqu'ici et ne doit rien y prendre.
    <div id={domId} data-details-planche={numero} style={{ position: 'relative', gridColumn: '1 / -1', minWidth: 0, padding: '10px 0 16px', borderBlock: '2px solid', marginTop: -4 }}>
      <div style={{ ...mono, fontSize: 18 }}>Pl. {toRomain(numero)}</div>
      {d?.texteVision && (
        <p style={{ ...phrase, whiteSpace: 'pre-wrap', margin: '4px 0 0' }}>
          {d.texteVision}
        </p>
      )}
      <Signature item={item} echos={echos} sansLien={sansLienAuteur} />
      {src && (
        <button
          type="button" className="geste"
          onClick={() => onAgrandir(src)}
        >
          {tr('Agrandir', 'Enlarge')}
        </button>
      )}
      <RangeeReactions {...props} />
      {actions && <Actions>{actions}</Actions>}
    </div>
  )
}

/**
 * La planche entière : deux colonnes, et les détails de la planche ouverte
 * insérés APRÈS sa rangée. Sans `dense`, rien ne se réordonne : une planche
 * garde sa case, qu'elle soit ouverte ou non.
 */
export function Planches({ items, propsDe }: { items: Publication[]; propsDe: (item: Publication) => Commun }) {
  const enfants: React.ReactNode[] = []
  let ouverte: { p: Commun; numero: number } | null = null
  items.forEach((item, i) => {
    const p = propsDe(item)
    enfants.push(<PlancheGalerie key={item.id} numero={i + 1} {...p} />)
    if (p.ouvert) ouverte = { p, numero: i + 1 }
    const finDeRangee = i % 2 === 1 || i === items.length - 1
    if (finDeRangee && ouverte) {
      const o: { p: Commun; numero: number } = ouverte
      enfants.push(<DetailsPlanche key={`details-${o.p.item.id}`} numero={o.numero} {...o.p} />)
      ouverte = null
    }
  })
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '18px 12px', alignItems: 'start' }}>
      {enfants}
    </div>
  )
}
