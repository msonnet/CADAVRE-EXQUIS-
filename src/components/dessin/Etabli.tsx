import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { tr } from '../../i18n'
import type { OutilId } from '../../lib/trait/outils'
import type { useStudio } from '../../hooks/useStudio'
import Trousse from './Trousse'
import ReglagesOutil from './ReglagesOutil'
import Fleche from './Fleche'

/** La trousse, la rangée des gestes, et ce qui les sépare. */
export const HAUTEUR_ETABLI = 158

/**
 * L'établi : tout ce qui se tient sous la feuille. Le même au dessiné local et
 * au salon. Il est du papier du jour, la feuille est du papier qu'on a choisi :
 * on voit où l'on dessine.
 */
export default function Etabli({
  studio, conteneur, fond, papierClair, onCouleur, bouge, onBouge, defaire, refaire, peutDefaire, peutRefaire, son, action, occupe = false, onAction,
}: {
  studio: ReturnType<typeof useStudio>
  conteneur: React.RefObject<HTMLDivElement>
  fond: string
  papierClair: boolean
  onCouleur: () => void
  bouge: boolean
  onBouge: () => void
  defaire: () => void
  refaire: () => void
  peutDefaire: boolean
  peutRefaire: boolean
  son?: { coupe: boolean; basculer: () => void }
  action: string
  occupe?: boolean
  onAction: () => void
}) {
  const [regles, setRegles] = useState<OutilId | null>(null)
  const geste = (libelle: string, onClick: () => void, dessin: React.ReactNode, o: { actif?: boolean; presse?: boolean } = {}) => (
    <button
      type="button" onClick={onClick} aria-label={libelle} title={libelle}
      disabled={o.actif === false} aria-pressed={o.presse}
      style={{
        width: 44, height: 46, flexShrink: 0, padding: 0, border: 'none', cursor: o.actif === false ? 'default' : 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: o.actif === false ? 0.3 : 1,
        background: o.presse ? 'var(--reve-ink)' : 'none', color: o.presse ? 'var(--reve-bg)' : 'inherit',
      }}
    >
      {dessin}
    </button>
  )

  return (
    <div style={{
      flexShrink: 0, zIndex: 20, position: 'relative', minHeight: HAUTEUR_ETABLI,
      background: 'var(--reve-bg)', color: 'var(--reve-ink)', borderTop: '5px solid var(--reve-ink)',
      padding: '0 var(--marge)', display: 'flex', flexDirection: 'column',
    }}>
      {/* La trousse ; le second toucher sur l'instrument levé ouvre ses réglages. */}
      <div style={{ position: 'relative' }}>
        <AnimatePresence>
          {regles && (
            <ReglagesOutil
              key={regles} id={regles} reglage={studio.reglages[regles]}
              fond={fond} papierClair={papierClair}
              onChange={r => studio.changerReglage(regles, r)}
              onFermer={() => setRegles(null)}
            />
          )}
        </AnimatePresence>
        <Trousse
          outil={studio.outil} reglages={studio.reglages}
          onChoisir={id => { studio.setOutil(id); setRegles(null) }}
          onRegler={id => setRegles(o => (o === id ? null : id))}
          regle={!!studio.regle}
          onRegle={() => {
            const w = conteneur.current?.offsetWidth ?? 390, h = conteneur.current?.offsetHeight ?? 500
            studio.setRegle(studio.regle ? null : { cx: w / 2, cy: h * 0.55, angle: 0, longueur: Math.min(w * 1.25, 620), epaisseur: 64 })
          }}
          onCouleur={() => { setRegles(null); onCouleur() }}
        />
      </div>

      <div style={{ flex: 1, display: 'flex', alignItems: 'stretch', marginLeft: -12 }}>
        <div style={{ display: 'flex', alignItems: 'center', paddingBottom: 'var(--sa-bottom)' }}>
          {geste(tr('Annuler', 'Undo'), defaire, <Fleche sens="annuler" />, { actif: peutDefaire })}
          {geste(tr('Rétablir', 'Redo'), refaire, <Fleche sens="retablir" />, { actif: peutRefaire })}
          {geste(bouge ? tr('Retour au dessin', 'Back to drawing') : tr('Naviguer / zoomer', 'Pan / zoom'), onBouge, (
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M11 2v18M2 11h18M8 4.6 11 1.6l3 3M8 17.4l3 3 3-3M4.6 8l-3 3 3 3M17.4 8l3 3-3 3" />
            </svg>
          ), { presse: bouge })}
          {son && geste(son.coupe ? tr('Activer le son', 'Unmute sound') : tr('Couper le son', 'Mute sound'), son.basculer, (
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M2 8h4l5-4v14l-5-4H2z" fill="currentColor" />
              {son.coupe ? <path d="M14 8l6 6M20 8l-6 6" /> : <path d="M14 7.5q3 3.500 0 7M17 5q5.500 6 0 12" />}
            </svg>
          ))}
        </div>
        <button
          type="button" onClick={onAction} disabled={occupe}
          style={{
            flex: 1, minWidth: 0, margin: '0 calc(-1 * var(--marge)) 0 10px', padding: '2px 14px calc(6px + var(--sa-bottom))', textAlign: 'center',
            background: 'var(--reve-ink)', color: 'var(--reve-bg)', border: 'none', cursor: occupe ? 'wait' : 'pointer',
            fontFamily: "'Bodoni Moda', serif", fontWeight: 900, fontSize: 'min(38px, 9.6vw)', lineHeight: 1, letterSpacing: '-0.045em', whiteSpace: 'nowrap',
          }}
        >
          {action}
        </button>
      </div>
    </div>
  )
}
