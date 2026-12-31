import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { rubrique } from '../lib/typo'
import { tr } from '../i18n'

/**
 * Aide inline (sans en-tête de section) : un petit ✦ qui révèle une précision
 * au tap. Sert à masquer le jargon (ex. la forme grammaticale d'une consigne)
 * sans l'imposer — l'écran reste lisible, le détail est là pour qui le veut.
 */
export function AideInline({
  children, accent, encre, libelle = tr('préciser', 'more'),
}: {
  children: React.ReactNode
  accent: string
  encre: string
  libelle?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 5,
          background: 'none', border: 'none', cursor: 'pointer', padding: '10px 0', minHeight: 40,
          fontFamily: "'Raleway', sans-serif", fontSize: 14, fontWeight: 600, letterSpacing: '0.01em', color: accent,
        }}
      >
        {libelle}
        <span aria-hidden style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', display: 'inline-block' }}>⌄</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{ fontFamily: "'Raleway', sans-serif", fontSize: 15, letterSpacing: '0.01em', color: encre, opacity: 0.85, paddingTop: 2 }}>
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/**
 * En-tête de section, avec une aide repliée derrière un point d'interrogation.
 * Le label reste toujours lisible (on choisit d'instinct) ; l'explication longue
 * n'apparaît qu'au tap sur le « ? », pour qui la veut. Objectif : des écrans qui
 * respirent, sans noyer le joueur sous le texte aux moments de décision.
 */
export default function SectionAide({
  label, aide, encre, style,
}: {
  label: string
  aide?: React.ReactNode
  accent: string
  encre: string
  style?: React.CSSProperties
}) {
  const [open, setOpen] = useState(false)

  return (
    <div style={style}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <span style={{ ...rubrique, color: encre }}>
          {label}
        </span>
        {aide && (
          <button
            type="button"
            onClick={() => setOpen(o => !o)}
            aria-expanded={open}
            aria-label={open ? tr('Masquer l’aide', 'Hide help') : tr('En savoir plus', 'Learn more')}
            style={{
              width: 24, height: 24, padding: 0, flexShrink: 0,
              borderRadius: '50%', cursor: 'pointer', lineHeight: 1,
              fontFamily: "'Raleway', sans-serif", fontSize: 14, fontWeight: 700,
              border: `1px solid ${open ? encre : `${encre}66`}`,
              background: open ? encre : 'transparent',
              color: open ? 'var(--reve-bg)' : encre,
            }}
          >
            ?
          </button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {open && aide && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{
              fontFamily: "'Playfair Display', serif", fontSize: 17, lineHeight: 1.5,
              color: encre, opacity: 0.78, paddingBottom: 10,
            }}>
              {aide}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
