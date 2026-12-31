import { useState, useEffect, type CSSProperties } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useReve } from '../reve'
import { corpsDuTitre } from '../lib/titre'
import { mono, phrase } from '../lib/typo'
import { tr } from '../i18n'
import { destinationEntree, type Destination } from '../lib/invitation'

const LINE1 = tr('Chaque morceau ignore les autres.', 'Each piece is blind to the others.')

// La phrase en trois bandes, chacune dans sa lettre : elles arrivent chacune de
// leur côté et se rejoignent, comme les morceaux d'une feuille pliée.
const BODONI: CSSProperties = { fontFamily: "'Bodoni Moda', serif", fontWeight: 900, letterSpacing: '-0.045em', lineHeight: 0.88 }
const BANDES: { texte: string; style: CSSProperties; corps: number }[] = [
  { texte: tr('Chaque morceau', 'Each piece'), style: BODONI, corps: 92 },
  { texte: tr('ignore', 'is blind'), style: { fontFamily: "'League Gothic', sans-serif", lineHeight: 0.9 }, corps: 124 },
  { texte: tr('les autres.', 'to the others.'), style: { ...BODONI, fontStyle: 'italic' }, corps: 78 },
]

const reduced =
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// La séquence d'ouverture se referme d'elle-même : le tap ne fait qu'abréger.
// Sans minuteur, un joueur qui attend — le réflexe normal devant un écran de
// démarrage — restait bloqué sur un rideau opaque dont l'invite n'apparaissait
// qu'au bout de 3,2 s, en 12 px à 30 % d'opacité.
// 4,2 s jusqu'au 31 décembre : c'était long la première fois et pénible la
// dixième. Les deux lignes sont écrites à 1,6 s, il en reste une pour lire.
const DUREE_VOILE = 2600
// Arrivé par un lien partagé, on sait déjà où l'on va : le rideau le dit et
// se lève plus tôt. Assez pour lire les deux lignes, pas pour les attendre.
const DUREE_VOILE_LIEN = 2200

function libelleDestination(d: Destination): string {
  return d.genre === 'jour'
    ? tr('Le poème du jour', "Today's poem")
    : tr(`Salon ${d.code}`, `Room ${d.code}`)
}

function lireDestination(): Destination | null {
  if (typeof window === 'undefined') return null
  return destinationEntree(window.location.pathname, window.location.search)
}

export default function SplashScreen() {
  const seance = useReve()
  const [visible, setVisible] = useState(true)
  // Lu une fois, au montage : le rideau n'appartient qu'à l'arrivée.
  const [destination] = useState(lireDestination)

  useEffect(() => {
    const t = setTimeout(() => setVisible(false), destination ? DUREE_VOILE_LIEN : DUREE_VOILE)
    return () => clearTimeout(t)
  }, [])

  const bg = seance?.ambiance.bg ?? '#eb5f2c'
  const encre = seance?.ambiance.ink ?? '#0b0a08'

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: 'easeInOut' }}
          onClick={() => setVisible(false)}
          role="button"
          tabIndex={0}
          aria-label={destination
            ? `${tr('Entrer dans le jeu', 'Enter the game')} — ${libelleDestination(destination)}`
            : tr('Entrer dans le jeu', 'Enter the game')}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setVisible(false) }
          }}
          style={{
            position: 'fixed', inset: 0, zIndex: 10000,
            background: bg, color: encre, overflow: 'hidden',
            display: 'flex', flexDirection: 'column',
            padding: 'max(18px, var(--sa-top)) 0 max(26px, var(--sa-bottom))',
            cursor: 'pointer',
          }}
        >
          <p className="sr-only">{LINE1} {tr('Ensemble, ils rêvent.', 'Together, they dream.')}</p>
          <div aria-hidden style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            {BANDES.map((b, i) => (
              <motion.div
                key={i}
                initial={reduced ? false : { x: i % 2 ? '100%' : '-100%' }}
                animate={{ x: 0 }}
                transition={{ delay: 0.1 + i * 0.16, duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
                style={{ position: 'relative', flex: '1 1 0', display: 'flex', alignItems: 'center', padding: '0 var(--marge)' }}
              >
                <span style={{ ...b.style, fontSize: corpsDuTitre(b.texte, Math.min(b.corps, Math.round(window.innerHeight * 0.108))) }}>{b.texte}</span>
                {i > 0 && <span className="pli" style={{ top: 0 }} />}
              </motion.div>
            ))}
          </div>
          <motion.p
            aria-hidden
            initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }}
            transition={{ delay: 1, duration: 0.4 }}
            style={{ ...phrase, fontSize: 24, margin: '18px var(--marge) 26px' }}
          >
            {tr('Ensemble, ils rêvent.', 'Together, they dream.')}
          </motion.p>

          {/* L'invite, ou, arrivé par un lien, la destination. */}
          <div
            data-destination={destination?.genre}
            style={{ ...mono, fontSize: destination ? 25 : 19, margin: '0 var(--marge)', ...(destination ? { alignSelf: 'flex-start', background: encre, color: bg, padding: '4px 12px 7px' } : {}) }}
          >
            {destination ? libelleDestination(destination) : tr('Toucher pour entrer', 'Tap to enter')}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
