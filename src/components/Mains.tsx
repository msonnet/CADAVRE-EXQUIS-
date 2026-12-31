import { useReve, estDeNuit, gravure } from '../reve'
import { mono } from '../lib/typo'

export type Main = { etat: 'main' | 'voix' | 'vide'; nom: string; libelle: string }

const PENCHE = [-4, 5, -2, 6, -5, 3]

/**
 * Les mains autour de la table : six mains gravées, d'après Le Brun.
 *
 * Imprimée, c'est quelqu'un ; en négatif, c'est une voix ; pâle, la place est
 * libre et l'on peut y toucher. Le mot dessous le dit aussi : une image seule
 * demanderait d'apprendre trois signes.
 */
export default function Mains({ mains, onToucher }: { mains: Main[]; onToucher?: (i: number) => void }) {
  const seance = useReve()
  const nuit = seance ? estDeNuit(seance.ambiance.id) : false
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(6, mains.length)}, minmax(0, 1fr))`, columnGap: 6 }}>
      {mains.map((m, i) => (
        <button
          key={i}
          type="button"
          onClick={onToucher ? () => onToucher(i) : undefined}
          aria-label={m.libelle}
          style={{ minWidth: 0, padding: 0, background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', textAlign: 'center' }}
        >
          <span aria-hidden style={{ display: 'block', height: 'clamp(84px, 27vw, 112px)', overflow: 'hidden' }}>
            <img
              src={gravure('main')} alt="" draggable={false}
              style={{
                display: 'block', height: '100%', width: 'auto', margin: '0 auto', maxWidth: 'none',
                transform: `rotate(${PENCHE[i % 6]}deg)`, transition: 'opacity 0.16s ease',
                // Imprimée à peine, dans l'encre du jour : une place libre.
                opacity: m.etat === 'vide' ? (nuit ? 0.24 : 0.3) : 1,
                mixBlendMode: m.etat === 'vide' && !nuit ? 'multiply' : undefined,
                filter: m.etat === 'voix' ? 'invert(1)' : undefined,
              }}
            />
          </span>
          <span aria-hidden style={{ ...mono, display: 'block', fontSize: m.etat === 'vide' ? 20 : 16.5, lineHeight: '24px', height: 26, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {m.nom}
          </span>
        </button>
      ))}
    </div>
  )
}
