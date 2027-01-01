import React, { useLayoutEffect, useRef } from 'react'
import { motion, AnimatePresence, useIsPresent } from 'framer-motion'
import { mono, phrase } from '../lib/typo'
import { corpsDuTitre } from '../lib/titre'
import { tr } from '../i18n'

export interface TutorielCoachProps {
  visible: boolean
  etape: number
  total: number
  titre: string
  corps: React.ReactNode
  /** L'action attendue dans la page (le vrai bouton porte `.tut-cible`). */
  cible?: string
  /** Avance manuelle. Seule : l'aplat du panneau. Avec une cible ou des gestes : un lien. */
  onCompris?: () => void
  labelCompris?: string
  onPasser: () => void
  position?: 'bottom' | 'top'
  /** Des gestes qui mènent ailleurs, en aplat sous le corps. */
  gestes?: { libelle: string; onClick: () => void }[]
}

const lien: React.CSSProperties = {
  ...mono, fontSize: 16.5, lineHeight: 1.1, color: 'inherit', background: 'none', border: 'none',
  padding: '8px 0', minHeight: 44, cursor: 'pointer', textAlign: 'left',
}
const aplat: React.CSSProperties = {
  ...mono, display: 'block', width: '100%', minHeight: 54, padding: '7px 14px 10px', fontSize: 22, lineHeight: 1.1,
  textAlign: 'left', border: 'none', cursor: 'pointer', background: 'var(--reve-ink)', color: 'var(--reve-bg)',
}

/** Les papillons posés au bas de l'écran, du plus ancien au plus récent. */
const poses = new Set<HTMLElement>()

/** `--coach` vaut la hauteur du papillon le plus récent, et rien sans papillon. */
function accorder() {
  const r = document.documentElement.style
  const dernier = [...poses].pop()
  if (dernier) r.setProperty('--coach', `${dernier.offsetHeight}px`)
  else r.removeProperty('--coach')
}

/**
 * Un papillon collé au bord de l'affiche.
 *
 * Au bas de l'écran, il écrit sa hauteur dans `--coach` : l'action de la page
 * (`.barre-action`) se pose juste au-dessus de lui.
 *
 * La place se rend dès qu'il commence à partir, et quoi qu'il arrive à la
 * page. Elle se rendait par un `ref` vidé, que React appelle AVANT d'ôter
 * l'élément : le papillon se retrouvait lui-même dans la page, et sa hauteur
 * restait. Guide fermé, « Commencer » flottait au milieu de tous les écrans
 * jusqu'au rechargement (relevé par l'auteur sur son iPhone, 1er janvier).
 */
function Papillon({ enHaut, style, children, ...reste }: {
  enHaut: boolean
  style: React.CSSProperties
  children: React.ReactNode
} & Pick<React.AriaAttributes, 'aria-label'>) {
  const ref = useRef<HTMLDivElement>(null)
  const present = useIsPresent()
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || enHaut || !present) return
    poses.add(el)
    accorder()
    // Une phrase plus longue, une police qui arrive, le téléphone qu'on tourne.
    const taille = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(accorder)
    taille?.observe(el)
    return () => { taille?.disconnect(); poses.delete(el); accorder() }
  }, [enHaut, present])

  return (
    <motion.div
      ref={ref} role="dialog" aria-live="polite" className="papillon" style={style} {...reste}
      initial={{ y: enHaut ? '-100%' : '100%' }}
      animate={{ y: 0 }}
      exit={{ y: enHaut ? '-100%' : '100%' }}
      transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  )
}

/** Le guide, étape par étape. */
export default function TutorielCoach({
  visible, etape, total, titre, corps, cible, onCompris, labelCompris, onPasser, position = 'bottom', gestes,
}: TutorielCoachProps) {
  const enHaut = position === 'top'
  return (
    <AnimatePresence>
      {visible && (
        <Papillon
          key={etape}
          enHaut={enHaut}
          aria-label={`${tr('Guide tutoriel étape', 'Tutorial step')} ${etape + 1} / ${total}`}
          style={enHaut
            ? { top: 0, borderBottomWidth: 5, paddingTop: 'max(12px, var(--sa-top))', paddingBottom: 14 }
            : { bottom: 0, borderTopWidth: 5, paddingTop: 8, paddingBottom: 'max(14px, var(--sa-bottom))' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ ...mono, fontSize: 15.5 }}>{tr(`Guide, ${etape + 1} sur ${total}`, `Guide, ${etape + 1} of ${total}`)}</span>
            <button type="button" onClick={onPasser} style={{ ...lien, fontSize: 15.5, paddingLeft: 16 }}>{tr('Passer', 'Skip')}</button>
          </div>
          <div className="titre-page" style={{ fontSize: corpsDuTitre(titre, 32), lineHeight: 0.92, margin: '0 0 7px -0.03em' }}>{titre}</div>
          <div style={{ ...phrase, fontSize: 17, lineHeight: 1.3 }}>{corps}</div>
          {cible && <div style={{ ...mono, fontSize: 19, lineHeight: 1.1, marginTop: 10 }}>{cible}</div>}
          {gestes && gestes.length > 0 && (
            <div style={{ display: 'grid', gap: 6, marginTop: 13 }}>
              {gestes.map((g, i) => (
                <button key={g.libelle} type="button" onClick={g.onClick} style={i === 0 ? aplat : { ...aplat, background: 'transparent', color: 'inherit', boxShadow: 'inset 0 0 0 2px var(--reve-ink)' }}>
                  {g.libelle}
                </button>
              ))}
            </div>
          )}
          {onCompris && (
            <button type="button" onClick={onCompris} style={cible || gestes?.length ? { ...lien, marginTop: 4 } : { ...aplat, marginTop: 13 }}>
              {labelCompris ?? tr('Compris', 'Got it')}
            </button>
          )}
        </Papillon>
      )}
    </AnimatePresence>
  )
}

/**
 * Le dernier écran du guide — et le passage de relais.
 *
 * Il se refermait seul en 2,6 s. C'était bien tant qu'il ne disait qu'« au
 * revoir » ; il porte maintenant la seule chose qu'on veut qu'un joueur
 * retienne : il existe un rendez-vous chaque jour, et on peut y ajouter sa
 * main. Il attend donc un geste.
 */
export function TutorielFete({ visible, onJour, onFermer }: {
  visible: boolean
  /** Mène au poème du jour. */
  onJour: () => void
  onFermer: () => void
}) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-live="polite"
          className="papillon"
          style={{ bottom: 0, borderTopWidth: 5, paddingTop: 18, paddingBottom: 'max(12px, var(--sa-bottom))' }}
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <div className="titre-page" style={{ fontSize: corpsDuTitre(tr('Tu sais jouer', 'You know the game'), 46), margin: '0 0 10px -0.03em' }}>
            {tr('Tu sais jouer', 'You know the game')}
          </div>
          <p style={{ ...phrase, fontSize: 18, lineHeight: 1.3, margin: '0 0 14px' }}>
            {tr(
              'Il reste une chose : chaque jour, un poème s’écrit à plusieurs mains. Tu peux y mettre la tienne.',
              'One thing remains: each day, a poem is written by many hands. You can add yours.',
            )}
          </p>
          <button type="button" onClick={onJour} style={aplat}>{tr('Le poème du jour', 'The poem of the day')}</button>
          <button type="button" onClick={onFermer} style={lien}>{tr('Plus tard', 'Later')}</button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
