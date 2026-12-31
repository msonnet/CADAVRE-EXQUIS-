import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { mono, phrase, rubrique } from '../lib/typo'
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
          display: 'inline-flex', alignItems: 'center', gap: 6,
          background: 'none', border: 'none', cursor: 'pointer', padding: '8px 0', minHeight: 40,
          ...mono, fontSize: 17, color: encre, textDecoration: 'underline', textDecorationThickness: 1.5, textUnderlineOffset: 4,
        }}
      >
        {libelle}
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
            <div style={{ ...phrase, color: encre, paddingTop: 2 }}>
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
              width: 24, height: 24, padding: 0, flexShrink: 0, cursor: 'pointer',
              ...mono, fontSize: 15.5, lineHeight: 1,
              border: `2px solid ${encre}`,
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
              ...phrase, color: encre, paddingBottom: 10,
            }}>
              {aide}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
