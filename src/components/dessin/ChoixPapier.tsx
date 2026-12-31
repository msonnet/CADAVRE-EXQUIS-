import { tr } from '../../i18n'

/** Les quatre papiers à dessin, à plat : la couleur, et son nom. */
export default function ChoixPapier<T extends string>({ papiers, choisi, onChoisir }: {
  papiers: readonly { id: T; nom: string; bg: string; ink: string }[]
  choisi: T
  onChoisir: (id: T) => void
}) {
  return (
    <div role="group" aria-label={tr('Le papier', 'The paper')} style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', border: '2px solid var(--reve-ink)' }}>
      {papiers.map((p, i) => (
        <button
          key={p.id} type="button" onClick={() => onChoisir(p.id)} aria-pressed={choisi === p.id}
          style={{
            height: 58, padding: '0 6px 5px', display: 'flex', alignItems: 'flex-end', cursor: 'pointer',
            fontFamily: "'League Gothic', sans-serif", fontSize: 15, lineHeight: 1, color: p.ink, background: p.bg,
            border: 'none', borderLeft: i ? '2px solid var(--reve-ink)' : 'none',
            boxShadow: choisi === p.id ? `inset 0 0 0 5px ${p.ink}` : 'none', textIndent: choisi === p.id ? 5 : 0, paddingBottom: choisi === p.id ? 11 : 6,
          }}
        >
          {p.nom}
        </button>
      ))}
    </div>
  )
}
