import type { CSSProperties, ReactNode } from 'react'
import { gravure, type Morceau } from '../reve'
import type { Visibilite } from '../types'
import { tr } from '../i18n'
import { mono } from '../lib/typo'

/**
 * La feuille du jeu — les pièces du feuillet fermé et du feuillet en cours.
 *
 * Une feuille blanche collée sur l'affiche, sans ombre ni coin rond : elle se
 * reconnaît à sa couleur et à ses PLIS. Chaque morceau écrit laisse au-dessus
 * de la case une bande rabattue ; au quatrième tour il y en a trois, et la
 * feuille s'est épaissie sous les yeux. Leur nombre est exact : une feuille
 * qui montre deux plis après trois tours se dénoncerait comme un décor.
 */

export const SURFACE_PAPIER: CSSProperties = {
  backgroundColor: 'var(--feuille)',
  backgroundImage: 'var(--feuille-grain)',
  boxShadow: 'var(--feuille-ombre)',
}

/**
 * La pliure : un creux et une arête, un pixel chacun. Deux traits plutôt
 * qu'un, parce qu'un seul trait noir disparaît sur les papiers de nuit.
 * `Depli`, `FeuillePliee` et `Rabat` la posent.
 */
export const PLIURE = 'linear-gradient(to bottom, rgba(0,0,0,0.26) 0 1px, rgba(255,255,255,0.34) 1px 2px)'
/** Ce qu'il reste de la pliure une fois le volet à plat. */
export const PLIURE_RESTE = 0.4

/** La hauteur d'une bande rabattue : trente pixels, moins quand elles sont onze. */
export const hauteurDuPli = (n: number) => Math.min(30, Math.max(9, Math.round(96 / Math.max(1, n))))
/** Clavier ouvert : autant de plis, tassés dans une trentaine de pixels. */
const hauteurSerree = (n: number) => Math.min(14, Math.max(3, Math.round(30 / Math.max(1, n))))

/** Les bandes déjà rabattues : une par morceau écrit, chacune sur sa pliure. */
export function Plis({ n, serre = false }: { n: number; serre?: boolean }) {
  if (n <= 0) return null
  const h = serre ? hauteurSerree(n) : hauteurDuPli(n)
  return (
    <div aria-hidden data-tranches={n} style={{ position: 'relative', height: n * h, overflow: 'hidden' }}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="pli" style={{ top: (i + 1) * h - 1, height: Math.min(26, h * 1.4), marginTop: -Math.min(26, h * 1.4) / 2 }} />
      ))}
    </div>
  )
}

/**
 * Un feuillet fermé : ses plis, et ce qu'on écrit sur sa face. On ne l'ouvre
 * pas — c'est celui qu'on se passe.
 */
export function FaceFermee({ tranches, children, style }: {
  tranches: number
  accent?: string
  encre?: string
  children?: ReactNode
  style?: CSSProperties
}) {
  return (
    <div data-feuillet-ferme={tranches} style={{ ...SURFACE_PAPIER, ...style }}>
      <Plis n={tranches} />
      <div style={{ padding: '20px 16px 22px' }}>{children}</div>
    </div>
  )
}

/**
 * Le feuillet en cours, d'un bord à l'autre de la page : les bandes
 * rabattues, ce que la dernière laisse dépasser, et la case où l'on écrit.
 */
export function Feuillet({ plis, levre, serre = false, children, style }: {
  plis: number
  /** Clavier ouvert : les plis se tassent, leur nombre reste exact. À pleine
      hauteur, ils poussaient « Plier » sous la barre du clavier. */
  serre?: boolean
  encre?: string
  levre?: ReactNode
  children: ReactNode
  style?: CSSProperties
}) {
  return (
    <div data-feuillet={plis} style={{ position: 'relative', ...SURFACE_PAPIER, ...style }}>
      <Plis n={plis} serre={serre} />
      {plis > 0 && levre && (
        <div data-levre style={{ position: 'relative', padding: serre ? '7px 16px 8px' : '10px 16px 14px' }}>
          {levre}
          <div aria-hidden className="pli" style={{ top: '100%' }} />
        </div>
      )}
      {children}
    </div>
  )
}

/** La case ouverte. */
export function Bande({ children, style }: {
  encre?: string
  accent?: string
  sousUnPli?: boolean
  children: ReactNode
  style?: CSSProperties
}) {
  return <div style={{ position: 'relative', padding: '18px 16px 16px', ...style }}>{children}</div>
}

/**
 * Le cadavre autour de la feuille : la tête dépasse en haut, les jambes en
 * bas — la feuille est le corps qu'on est en train d'écrire. Elles se
 * retirent quand le clavier prend la place.
 */
export function TeteDuFeuillet({ tete, cachee = false }: { tete: Morceau; cachee?: boolean }) {
  return (
    <div aria-hidden style={{ position: 'relative', height: cachee ? 14 : 'clamp(44px, 14dvh, 118px)', overflow: 'hidden', transition: 'height 0.2s ease' }}>
      {!cachee && (
        <img
          src={gravure(tete.id)} alt="" draggable={false}
          style={{ position: 'absolute', left: '50%', top: 12, width: Math.round(tete.large * 0.9), transform: 'translateX(-50%)', maxWidth: 'none' }}
        />
      )}
    </div>
  )
}

export function JambesDuFeuillet({ jambes }: { jambes: Morceau }) {
  return (
    <div aria-hidden style={{ position: 'relative', flex: '1 1 0', minHeight: 14, overflow: 'hidden' }}>
      <img
        src={gravure(jambes.id)} alt="" draggable={false}
        style={{ position: 'absolute', left: '50%', top: -34, width: Math.round(jambes.large * 0.88), transform: 'translateX(-50%)', maxWidth: 'none' }}
      />
    </div>
  )
}

/** La lèvre du pli : ce qui en dépasse, et le mot pour le dire. Clavier ouvert, sur une ligne. */
export function LevreDuPli({ texte, visibilite, id, serre }: { texte: string; visibilite: Visibilite; id: string; serre: boolean }) {
  const legende = tr('Il dépasse du pli', 'Showing under the fold')
  if (serre) {
    return (
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
        <span style={{ ...mono, fontSize: 15.5, flexShrink: 0 }}>{legende}</span>
        <span id={id} data-echo style={{ fontFamily: "'Bodoni Moda', serif", fontWeight: 900, fontSize: 22, lineHeight: 1.1, letterSpacing: '-0.03em', overflowWrap: 'anywhere' }}>{texte}</span>
      </div>
    )
  }
  return (
    <>
      <div style={{ ...mono, fontSize: 15.5, marginBottom: 5 }}>{legende}</div>
      <EchoDuPli id={id} texte={texte} visibilite={visibilite} />
    </>
  )
}

/**
 * Ce que le pli laisse voir, composé en grand : c'est la seule trace des
 * autres mains. Un mot seul prend toute la bande ; une case entière descend
 * d'un cran.
 */
export function EchoDuPli({ texte, visibilite, id }: {
  texte: string
  visibilite: Visibilite
  accent?: string
  id?: string
}) {
  const mot = visibilite === 'dernier-mot'
  return (
    <div
      id={id}
      data-echo
      style={{
        fontFamily: "'Bodoni Moda', serif", fontWeight: 900,
        fontSize: mot ? 'clamp(2.1rem, 10.4vw, 2.9rem)' : 'clamp(1.4rem, 6.4vw, 1.8rem)',
        lineHeight: mot ? 0.95 : 1.05,
        letterSpacing: '-0.035em',
        overflowWrap: 'anywhere',
        textWrap: 'balance',
      }}
    >
      {texte}
    </div>
  )
}
