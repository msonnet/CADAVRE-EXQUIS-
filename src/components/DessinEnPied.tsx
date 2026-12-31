import { mono } from '../lib/typo'
import { corpsDuTitre } from '../lib/titre'
import { tr } from '../i18n'

export interface BandeSignee {
  /** Où la bande commence, en fraction de la hauteur du dessin. */
  y: number
  /** « la tête » */
  partie: string
  nom?: string
}

/**
 * Le dessin en pied : la feuille debout, collée au bord gauche, et en regard
 * de chaque bande la main qui l'a tenue. « Qui a fait les jambes ? » se lit
 * d'un coup d'œil. La même planche à la fin de la partie et au recueil.
 */
export default function DessinEnPied({ url, alt, bandes, children, onAgrandir }: {
  url: string
  alt: string
  bandes?: BandeSignee[]
  /** En regard du dessin, quand personne n'a signé ses bandes. */
  children?: React.ReactNode
  onAgrandir: () => void
}) {
  return (
    <div style={{ display: 'flex', gap: 16, margin: '16px 0 0 calc(-1 * var(--marge))', borderTop: '2px solid', borderBottom: '2px solid' }}>
      <button
        type="button" onClick={onAgrandir}
        aria-label={tr('Agrandir le dessin en plein écran', 'Enlarge the drawing to full screen')}
        style={{ flex: '0 1 auto', maxWidth: '60%', padding: 0, border: 'none', borderRight: '2px solid', background: 'none', color: 'inherit', cursor: 'zoom-in', display: 'block' }}
      >
        <img src={url} alt={alt} style={{ display: 'block', height: 'auto', width: 'auto', maxWidth: '100%', maxHeight: '74dvh' }} />
      </button>
      <div style={{ flex: '1 1 0', minWidth: 96, position: 'relative' }}>
        {bandes?.length ? (
          <ol aria-label={tr('Les mains, bande par bande', 'The hands, band by band')} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {bandes.map((b, i) => (
              <li
                key={i}
                style={{ position: 'absolute', left: -16, right: 'calc(-1 * var(--marge))', top: `${b.y * 100}%`, padding: '8px 0 0 16px', borderTop: i ? '2px solid' : 'none' }}
              >
                {b.nom && (
                  <span className="titre-page" style={{ display: 'block', margin: 0, fontSize: corpsDuTitre(b.nom, 40, { part: 0.33 }), overflowWrap: 'anywhere' }}>{b.nom}</span>
                )}
                <span style={{ ...mono, display: 'block', fontSize: b.nom ? 18 : 28, lineHeight: 1.05 }}>{b.partie}</span>
              </li>
            ))}
          </ol>
        ) : children}
      </div>
    </div>
  )
}
