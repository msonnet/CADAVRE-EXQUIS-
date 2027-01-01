import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { tr } from '../i18n'
import { vibrer } from '../utils/haptics'
import { corpsSurDeuxLignes } from '../lib/titre'
import { mono } from '../lib/typo'
import { gravure, poserCadavre, type Cadavre } from '../reve'

/**
 * Le rideau : le cadavre se recoud avant qu'on lise.
 *
 * Trois bandes de papier entrent de chaque côté — la tête, le corps, les
 * jambes — et se rejoignent aux plis, chacune à son tour. C'est le geste de
 * l'accueil, rejoué pour ce poème : le cadavre qui s'assemble ici est celui
 * qui sera imprimé avec lui.
 *
 * Un rideau qu'on ne peut pas écarter se fait détester à la deuxième partie :
 * un appui n'importe où passe directement au poème.
 */

interface Props {
  cadavre: Cadavre
  /** Ce qui se passe, en grand. Sans lui : « Le cadavre se recoud ». */
  titre?: string
  /** ms — combien de temps le cadavre recousu reste sous les yeux. */
  tenue?: number
  /** « 5 morceaux », « 4 mains » : seul l'appelant sait ce qu'il compte. */
  libelle: string
  /** Appelé une fois le cadavre recousu : la page montre alors le poème. */
  onTermine: () => void
  /** Le son de la révélation, quand le dernier morceau se pose. */
  jouerClimax?: () => void
}

const reduit = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const ENTREE = 0.5, PAS = 0.55, DEPART = 0.15
const u = (n: number) => `calc(${n.toFixed(1)} * var(--u))`

export default function RevealAssemblageTexte({ cadavre, titre = tr('Le cadavre se recoud', 'The corpse is sewn up'), tenue = 700, libelle, onTermine, jouerClimax }: Props) {
  const calme = reduit()
  const fini = useRef(false)
  const terminer = () => { if (!fini.current) { fini.current = true; onTermine() } }

  useEffect(() => {
    const pose = calme ? 250 : (DEPART + 2 * PAS + ENTREE) * 1000
    const minuteurs = [
      ...(calme ? [] : [0, 1].map(i => setTimeout(() => vibrer('tick'), (DEPART + i * PAS + ENTREE) * 1000))),
      setTimeout(() => { vibrer('devoilement'); jouerClimax?.() }, pose),
      setTimeout(terminer, pose + (calme ? Math.max(450, tenue - 250) : tenue)),
    ]
    return () => minuteurs.forEach(clearTimeout)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const p = poserCadavre(cadavre)
  const pied = p.jambes.y + p.jambes.h
  // Chaque morceau est une bande de la feuille, d'un pli à l'autre.
  const bandes = [
    { q: p.tete, haut: -30, bas: p.cou },
    { q: p.corps, haut: p.cou, bas: p.hanches },
    { q: p.jambes, haut: p.hanches, bas: p.jambes.y + p.jambes.h + 40 },
  ]

  return (
    <motion.div
      initial={false}
      exit={{ opacity: 0, transition: { duration: 0.22 } }}
      onClick={terminer}
      role="button"
      tabIndex={0}
      aria-label={tr('Passer la révélation', 'Skip the reveal')}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') terminer() }}
      style={{
        position: 'fixed', inset: 0, zIndex: 250, overflow: 'hidden', cursor: 'pointer', outline: 'none',
        background: 'var(--reve-bg)', color: 'var(--reve-ink)',
        display: 'flex', flexDirection: 'column', padding: 'calc(var(--sa-top) + 3dvh) var(--marge) calc(var(--sa-bottom) + 26px)', boxSizing: 'border-box',
      }}
    >
      {/* Le cadavre prend la hauteur que le titre lui laisse : posé à une
          taille fixe, ses jambes passaient sur « se recoud ». */}
      <div aria-hidden style={{ position: 'relative', flex: '1 1 0', minHeight: 0, marginBottom: 18, containerType: 'size' }}>
      <div style={{ position: 'absolute', left: '62%', top: 0, width: 0, ['--u' as string]: `min(1.12px, 0.287vw, calc(100cqh / ${pied.toFixed(0)}))` }}>
        {bandes.map(({ q, haut, bas }, i) => (
          <motion.div
            key={q.m.id}
            initial={calme ? { opacity: 0 } : { x: i % 2 ? '-100vw' : '100vw' }}
            animate={calme ? { opacity: 1 } : { x: 0 }}
            transition={{ delay: calme ? 0 : DEPART + i * PAS, duration: calme ? 0.2 : ENTREE, ease: [0.2, 0.85, 0.25, 1] }}
            style={{ position: 'absolute', left: '-100vw', width: '200vw', top: u(haut), height: u(bas - haut), overflow: 'hidden' }}
          >
            <img
              src={gravure(q.m.id)} alt="" draggable={false}
              style={{ position: 'absolute', left: `calc(100vw + ${q.x.toFixed(1)} * var(--u))`, top: u(q.y - haut), width: u(q.l), height: u(q.h), maxWidth: 'none' }}
            />
          </motion.div>
        ))}
        {[p.cou, p.hanches].map((y, i) => (
          <motion.div
            key={y} className="pli"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            transition={{ delay: calme ? 0 : DEPART + (i + 1) * PAS + ENTREE * 0.6, duration: 0.15 }}
            style={{ left: '-100vw', right: 'auto', width: '200vw', top: u(y) }}
          />
        ))}
      </div>
      </div>
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <div style={{ ...mono, fontSize: 17, marginBottom: 8 }}>{libelle}</div>
        <div className="titre-page" style={{ fontSize: corpsSurDeuxLignes(titre, 74), marginTop: 0 }}>{titre}</div>
      </div>
    </motion.div>
  )
}
