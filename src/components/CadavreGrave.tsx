import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CORPS, JAMBES, TETES, gravure, poserCadavre, type Cadavre } from '../reve'

/**
 * Le cadavre collé : une tête, un corps, des jambes, bout à bout.
 *
 * Tout est posé en `--u`, l'unité de la maquette : 1 sur un écran de 390
 * points, moins sur un écran plus petit ou plus court. L'appelant la fixe ;
 * les trois morceaux et le titre de l'affiche rétrécissent ensemble.
 *
 * `jouable` (l'accueil) : la tête hoche d'elle-même, et toucher un morceau en
 * tire un autre. Il s'en va de côté comme une bande de papier qu'on retire —
 * c'est la règle du jeu, avant d'avoir lu une règle. C'est un décor : il est
 * tu au lecteur d'écran, et rien n'en dépend.
 */

const u = (n: number) => `calc(${n.toFixed(1)} * var(--u))`

const LISTES = { tete: TETES, corps: CORPS, jambes: JAMBES }
type Partie = keyof typeof LISTES

export default function CadavreGrave({ cadavre, jouable = false, parties = ['tete', 'corps', 'jambes'] }: {
  cadavre: Cadavre
  jouable?: boolean
  parties?: Partie[]
}) {
  const [change, setChange] = useState<Partial<Cadavre>>({})
  const [source, setSource] = useState(cadavre)
  // Une ambiance neuve rend la main au tirage.
  if (source !== cadavre) { setSource(cadavre); setChange({}) }
  const calme = useReducedMotion()
  const c = { ...cadavre, ...change }
  const pose = poserCadavre(c)

  function tirer(p: Partie) {
    const liste = LISTES[p]
    setChange(v => ({ ...v, [p]: liste[(liste.indexOf(c[p]) + 1) % liste.length] }))
  }

  return (
    <div aria-hidden data-cadavre={`${c.tete.id} ${c.corps.id} ${c.jambes.id}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {parties.map(p => {
        const q = pose[p]
        return (
          <motion.div
            key={p}
            initial={false}
            animate={{ x: 0 }}
            style={{
              position: 'absolute', left: u(q.x), top: u(q.y), width: u(q.l), height: u(q.h),
              clipPath: p === 'tete' && c.corps.etroit ? `inset(-20% -200% ${((1 - q.m.bas[1]) * 100 - 2).toFixed(1)}% -200%)` : undefined,
            }}
          >
            <AnimatePresence initial={false}>
              <motion.div
                key={q.m.id}
                initial={calme ? { opacity: 0 } : { x: '160%' }}
                animate={calme ? { opacity: 1 } : { x: 0 }}
                exit={calme ? { opacity: 0 } : { x: '-260%' }}
                transition={{ duration: calme ? 0.1 : 0.42, ease: [0.3, 0.9, 0.3, 1] }}
                style={{ position: 'absolute', inset: 0 }}
              >
                <img
                  src={gravure(q.m.id)}
                  alt=""
                  draggable={false}
                  onPointerDown={jouable ? () => tirer(p) : undefined}
                  className={jouable && p === 'tete' ? 'cadavre-tete' : undefined}
                  style={{
                    display: 'block', width: '100%', height: '100%',
                    transformOrigin: `${q.m.bas[0] * 100}% ${q.m.bas[1] * 100}%`,
                    pointerEvents: jouable ? 'auto' : 'none', touchAction: 'manipulation',
                  }}
                />
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )
      })}
    </div>
  )
}
