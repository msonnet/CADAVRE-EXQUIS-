import { useEffect, useRef, useState } from 'react'
import { tr, langueActuelle } from '../../i18n'
import { OUTILS, ORDRE_OUTILS, chiffreDuFut, type OutilId } from '../../lib/trait/outils'
import type { Reglages } from '../../hooks/useStudio'
import { groupeRadio, optionRadio } from '../../lib/a11y'
import Instrument, { HAUTEUR_INSTRUMENT, LARGEUR_INSTRUMENT } from './Instrument'

/**
 * La trousse : les instruments debout dans un plateau d'ivoire, la règle à
 * gauche, la couleur à droite — la disposition de Freeform.
 *
 * Un toucher choisit l'instrument, qui se soulève. Un SECOND toucher sur
 * l'instrument déjà levé ouvre ses réglages : c'est là que vivent l'épaisseur
 * au pixel et l'opacité. Un enfant ne voit que des crayons ; le dessinateur
 * trouve le reste sans qu'on le lui étale.
 */

interface Props {
  outil: OutilId
  reglages: Reglages
  onChoisir: (id: OutilId) => void
  onRegler: (id: OutilId) => void
  regle: boolean
  onRegle: () => void
  onCouleur: () => void
  /** Hauteur visible du plateau (les instruments plongent sous son bord). */
  hauteur?: number
}

const ECHELLE = 1.25
const PLONGE = 26   // de combien un instrument au repos s'enfonce de plus qu'un instrument levé
// L'instrument levé garde sa pointe DANS le plateau, à quelques pixels du
// bord : au premier jet il montait de 16 px au-dessus et le bord la coupait.
const LEVEE = 3

export const nomOutil = (id: OutilId) => (langueActuelle() === 'en' ? OUTILS[id].nom[1] : OUTILS[id].nom[0])

export default function Trousse({ outil, reglages, onChoisir, onRegler, regle, onRegle, onCouleur, hauteur = 88 }: Props) {
  // Le nom de l'instrument qu'on vient de prendre s'affiche un instant au-dessus
  // du plateau : sans étiquettes permanentes, il faut pouvoir apprendre leurs noms.
  const [nomVu, setNomVu] = useState<string | null>(null)
  const minuteur = useRef<number | null>(null)
  useEffect(() => () => { if (minuteur.current) clearTimeout(minuteur.current) }, [])
  const annoncer = (id: OutilId) => {
    setNomVu(nomOutil(id))
    if (minuteur.current) clearTimeout(minuteur.current)
    minuteur.current = window.setTimeout(() => setNomVu(null), 1300)
  }

  const couleur = reglages[outil].couleur
  const w = LARGEUR_INSTRUMENT * ECHELLE, h = HAUTEUR_INSTRUMENT * ECHELLE
  const levee = LEVEE
  return (
    <div style={{ position: 'relative' }}>
      {nomVu && (
        <div aria-hidden style={{
          position: 'absolute', left: 0, top: -38, zIndex: 3, pointerEvents: 'none', padding: '3px 10px 5px',
          fontFamily: "'League Gothic', sans-serif", fontSize: 17, lineHeight: 1.1, background: 'var(--reve-ink)', color: 'var(--reve-bg)',
        }}>{nomVu}</div>
      )}
      <div style={{ display: 'flex', alignItems: 'stretch', height: hauteur, overflow: 'hidden', borderBottom: '2px solid var(--reve-ink)' }}>
        {/* La règle, couchée en tête de la trousse. */}
        <button
          type="button" onClick={onRegle}
          aria-pressed={regle} aria-label={tr('Règle', 'Ruler')}
          style={{ flex: '0 0 auto', width: 50, border: 'none', background: 'none', padding: 0, cursor: 'pointer', position: 'relative', overflow: 'hidden' }}
        >
          <svg width={34} height={h} viewBox={`0 0 34 ${h}`} aria-hidden style={{
            position: 'absolute', left: 10, top: regle ? levee : levee + PLONGE,
            transition: 'top 0.22s cubic-bezier(.2,.9,.3,1.2)',
          }}>
            <rect x={4} y={10} width={26} height={h} fill={regle ? 'var(--reve-ink)' : 'var(--reve-bg)'} stroke="var(--reve-ink)" strokeWidth={1.8} />
            {Array.from({ length: 14 }, (_, i) => (
              <line key={i} x1={4} x2={i % 2 ? 11 : 16} y1={18 + i * 6} y2={18 + i * 6} stroke={regle ? 'var(--reve-bg)' : 'var(--reve-ink)'} strokeWidth={1.2} />
            ))}
          </svg>
        </button>

        <div
          {...groupeRadio(tr('Instruments', 'Instruments'))}
          style={{ flex: 1, minWidth: 0, display: 'flex', overflowX: 'auto', overflowY: 'hidden', scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}
        >
          {ORDRE_OUTILS.map(id => {
            const actif = id === outil
            const r = reglages[id]
            return (
              <button
                key={id} type="button"
                {...optionRadio(actif, nomOutil(id))}
                title={actif ? tr('Toucher encore pour régler', 'Tap again for settings') : nomOutil(id)}
                data-outil={id}
                onClick={() => { if (actif) onRegler(id); else { onChoisir(id); annoncer(id) } }}
                style={{ flex: '0 0 auto', width: w + 2, border: 'none', background: 'none', padding: 0, cursor: 'pointer', position: 'relative', overflow: 'hidden' }}
              >
                <div style={{
                  position: 'absolute', left: 1, top: actif ? levee : levee + PLONGE,
                  transform: `scale(${ECHELLE})`, transformOrigin: '0 0',
                  transition: 'top 0.22s cubic-bezier(.2,.9,.3,1.2)',
                }}>
                  <Instrument id={id} couleur={OUTILS[id].sansCouleur ? 'var(--reve-bg)' : r.couleur} chiffre={chiffreDuFut(id, r.taille)} />
                </div>
              </button>
            )
          })}
        </div>

        {/* La couleur de l'instrument, imprimée en grand. */}
        <button
          type="button" onClick={onCouleur}
          aria-label={tr('Choisir une couleur', 'Choose a color')}
          disabled={OUTILS[outil].sansCouleur}
          style={{ flex: '0 0 auto', width: 62, border: 'none', background: 'none', padding: '8px 0 0 12px', cursor: 'pointer', opacity: OUTILS[outil].sansCouleur ? 0.35 : 1, color: 'inherit', textAlign: 'left' }}
        >
          <span style={{ display: 'block', height: 48, background: couleur, border: '2px solid var(--reve-ink)' }} />
          <span aria-hidden style={{ display: 'block', fontFamily: "'League Gothic', sans-serif", fontSize: 15, lineHeight: '24px' }}>{tr('Couleur', 'Color')}</span>
        </button>
      </div>
    </div>
  )
}
