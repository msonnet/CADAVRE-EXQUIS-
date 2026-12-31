import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { mono } from '../lib/typo'
import { tr } from '../i18n'

/** Une image seule, sur du noir : l'illustration d'un poème, un dessin. */
export default function ImagePleinEcran({ url, alt, legende, visible, onFermer }: {
  url?: string | null
  alt: string
  legende?: string | null
  visible: boolean
  onFermer: () => void
}) {
  useEffect(() => {
    if (!visible) return
    const clavier = (e: KeyboardEvent) => { if (e.key === 'Escape') onFermer() }
    window.addEventListener('keydown', clavier)
    return () => window.removeEventListener('keydown', clavier)
  }, [visible]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <AnimatePresence>
      {visible && url && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={alt}
          style={{
            position: 'fixed', inset: 0, zIndex: 200, background: '#0f0805', color: '#f0e4cc', cursor: 'zoom-out',
            display: 'flex', flexDirection: 'column',
            padding: 'calc(var(--sa-top) + 6px) 0 calc(var(--sa-bottom) + 10px)',
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onFermer}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 var(--marge)', minHeight: 44 }}>
            <button
              type="button"
              autoFocus
              onClick={e => { e.stopPropagation(); onFermer() }}
              aria-label={tr('Fermer le plein écran', 'Close full screen')}
              style={{ ...mono, fontSize: 16, color: 'inherit', background: 'none', border: 'none', padding: '6px 12px 6px 0', cursor: 'pointer' }}
            >
              {tr('Fermer', 'Close')}
            </button>
            {legende && <span style={{ ...mono, fontSize: 16 }}>{legende}</span>}
          </div>
          <img src={url} alt={alt} style={{ flex: '1 1 0', minHeight: 0, width: '100%', objectFit: 'contain' }} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
