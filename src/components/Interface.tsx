import type React from 'react'
import { mono } from '../lib/typo'
import { groupeRadio, optionRadio } from '../lib/a11y'

/**
 * Les pièces communes des écrans : l'en-tête, le titre, le choix entre
 * quelques options, la barre d'action.
 *
 * Elles étaient recopiées de page en page — quatorze en-têtes, neuf rangées
 * d'options — et chaque copie avait dérivé. Tout passe désormais par ici, et
 * les couleurs par les variables de l'ambiance (`--reve-*`).
 */

/** Le retour à gauche, et à droite ce que la page a de propre (ou rien). */
export function EnTete({
  retour, onRetour, libelle, children,
}: {
  retour: string
  onRetour: () => void
  /** Le nom lu par VoiceOver, quand le mot visible ne suffit pas. */
  libelle?: string
  children?: React.ReactNode
}) {
  return (
    <div className="entete">
      <button type="button" onClick={onRetour} aria-label={libelle} className="entete-retour">
        ← {retour}
      </button>
      {children}
    </div>
  )
}

/**
 * Une option parmi deux ou trois. L'option retenue est pleine — encre sur
 * papier retourné —, les autres se lisent sans effort. Avant, elles étaient
 * pâles et cernées de trois côtés sur quatre : elles semblaient désactivées.
 */
export function Choix<T extends string>({
  valeur, options, onChoix, libelle, role = true,
}: {
  valeur: T
  options: readonly { id: T; label: string; description?: string }[]
  onChoix: (id: T) => void
  libelle: string
  role?: boolean
}) {
  return (
    <div className="choix" {...(role ? groupeRadio(libelle) : {})}>
      {options.map(o => (
        <button
          key={o.id}
          type="button"
          {...optionRadio(valeur === o.id, o.description ? `${o.label} — ${o.description}` : undefined)}
          onClick={() => onChoix(o.id)}
          className={valeur === o.id ? 'choix-option choix-retenue' : 'choix-option'}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/**
 * L'action de la page, toujours sous le pouce : la barre colle au bas de
 * l'écran et le texte s'efface dessous.
 */
export function BarreAction({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div className="barre-action" style={style}>{children}</div>
}

/** Le style d'un petit renseignement : une date, un compte, une mention. */
export const mention: React.CSSProperties = { ...mono, fontSize: 14, color: 'var(--reve-ink-soft)' }
