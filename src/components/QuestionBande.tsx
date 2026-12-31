import { mono, phrase } from '../lib/typo'

/**
 * Une question qui engage — abandonner, quitter — imprimée en négatif sous
 * l'en-tête, d'un bord à l'autre. Le geste prudent est le plein.
 */
export default function QuestionBande({ libelle, question, partir, rester, onPartir, onRester, style }: {
  libelle: string
  question: string
  partir: string
  rester: string
  onPartir: () => void
  onRester: () => void
  style?: React.CSSProperties
}) {
  const bouton = (mot: string, geste: () => void, plein: boolean) => (
    <button
      type="button" onClick={geste} autoFocus={plein}
      style={{
        ...mono, flex: 1, minHeight: 50, fontSize: 19, cursor: 'pointer', border: '2px solid var(--reve-bg)',
        background: plein ? 'var(--reve-bg)' : 'transparent', color: plein ? 'var(--reve-ink)' : 'var(--reve-bg)',
      }}
    >
      {mot}
    </button>
  )
  return (
    <div
      role="alertdialog" aria-label={libelle}
      style={{
        margin: '-5px calc(-1 * var(--marge)) 0', padding: '16px var(--marge) 18px',
        background: 'var(--reve-ink)', color: 'var(--reve-bg)', position: 'relative', zIndex: 20, ...style,
      }}
    >
      <p style={{ ...phrase, fontSize: 19, lineHeight: 1.25, margin: '0 0 14px' }}>{question}</p>
      <div style={{ display: 'flex', gap: 10 }}>
        {bouton(partir, onPartir, false)}
        {bouton(rester, onRester, true)}
      </div>
    </div>
  )
}
