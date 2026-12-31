import PageTransition from './PageTransition'
import { mono } from '../lib/typo'
import { tr } from '../i18n'

/** Une page qui attend le réseau : un mot, à sa place dans la marge. */
export default function AttenteReseau() {
  return (
    <PageTransition className="page-carnet flex flex-col justify-end min-h-dvh safe-top safe-bottom">
      <p role="status" style={{ ...mono, fontSize: 'min(46px, 12vw)', lineHeight: 1, margin: '0 0 24px' }}>
        {tr('Un instant', 'One moment')}<span className="points-attente" aria-hidden />
      </p>
    </PageTransition>
  )
}
