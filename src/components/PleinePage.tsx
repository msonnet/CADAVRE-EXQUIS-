import { useEffect, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { EnTete } from './Interface'

/**
 * Une page posée par-dessus la page : le mur de l'encrier, le partage, un
 * réglage du salon. Elle prend tout l'écran — une feuille de plus sur la
 * pile, et non une boîte flottante sur un fond assombri.
 */
export default function PleinePage({ visible, titre, fermer, onFermer, droite, children }: {
  visible: boolean
  /** Le nom lu par VoiceOver. */
  titre: string
  /** « Fermer », « Plus tard » : le mot du retour. */
  fermer: string
  onFermer: () => void
  droite?: React.ReactNode
  children: React.ReactNode
}) {
  const calme = useReducedMotion()
  const boite = useRef<HTMLDivElement>(null)
  const sortie = useRef(onFermer)
  sortie.current = onFermer

  // Le focus entre dans la page, Échap en sort, et il revient d'où il venait.
  useEffect(() => {
    if (!visible) return
    const avant = document.activeElement as HTMLElement | null
    boite.current?.focus({ preventScroll: true })
    const clavier = (e: KeyboardEvent) => { if (e.key === 'Escape') sortie.current() }
    window.addEventListener('keydown', clavier)
    return () => { window.removeEventListener('keydown', clavier); avant?.focus?.({ preventScroll: true }) }
  }, [visible])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          ref={boite}
          role="dialog" aria-modal="true" aria-label={titre} tabIndex={-1}
          initial={calme ? { opacity: 0 } : { y: '100%' }}
          animate={calme ? { opacity: 1 } : { y: 0 }}
          exit={calme ? { opacity: 0 } : { y: '100%' }}
          transition={{ duration: calme ? 0.1 : 0.32, ease: [0.2, 0.85, 0.25, 1] }}
          style={{
            position: 'fixed', inset: 0, zIndex: 400, overflowY: 'auto', overscrollBehavior: 'contain', outline: 'none',
            background: 'var(--reve-bg)', color: 'var(--reve-ink)',
          }}
        >
          <div className="page-carnet flex flex-col safe-top safe-bottom" style={{ position: 'relative' }}>
            <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
              <EnTete retour={fermer} onRetour={onFermer}>{droite}</EnTete>
              {children}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
