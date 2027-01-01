import React from 'react'
import { mono } from '../lib/typo'
import { corpsDuTitre } from '../lib/titre'
import { groupeRadio, optionRadio } from '../lib/a11y'

/**
 * Les pièces communes des écrans — « L'affiche » (`docs/direction-artistique.md`).
 *
 * Un en-tête sous un filet épais, un titre aussi gros que la feuille le
 * permet, une option retenue imprimée en négatif, et l'action de la page en
 * aplat, au bas de l'écran, jusqu'aux bords. Ni coin rond, ni ombre, ni
 * bouton pâle : ce qui compte est plus grand ou plus noir.
 */

/**
 * Le retour à gauche, à droite ce que la page a de propre, et le filet.
 *
 * `avance` (de 0 à 1) fait du filet la progression : la part faite est
 * pleine, le reste se devine.
 */
export function EnTete({
  retour, onRetour, libelle, avance, children,
}: {
  retour: string
  onRetour: () => void
  /** Le nom lu par VoiceOver, quand le mot visible ne suffit pas. */
  libelle?: string
  avance?: number
  children?: React.ReactNode
}) {
  return (
    <div className="entete" style={avance === undefined ? undefined : { ['--avance' as string]: `${Math.round(avance * 100)}%` }}>
      <button type="button" onClick={onRetour} aria-label={libelle} className="entete-retour">
        {retour}
      </button>
      {children}
    </div>
  )
}

/** Une capitale accentuée en tête : son accent toucherait le filet. */
const ACCENTUEE = /^[ÀÂÉÈÊËÎÏÔÛÜ]/

/** Le titre d'un écran. Il prend toute la colonne, sans jamais couper un mot. */
export function Titre({
  children, max = 74, part = 1, niveau = 1, style, id,
}: {
  children: string
  max?: number
  /** La part de la colonne qu'il peut prendre, quand une gravure est à côté. */
  part?: number
  niveau?: 1 | 2
  style?: React.CSSProperties
  id?: string
}) {
  const Balise = niveau === 1 ? 'h1' : 'h2'
  return (
    <Balise id={id} className="titre-page" style={{ fontSize: corpsDuTitre(children, max, { part }), ...(ACCENTUEE.test(children) ? { marginTop: 'calc(14px + 0.18em)' } : {}), ...style }}>
      {children}
    </Balise>
  )
}

/**
 * Une option parmi deux ou trois. L'option retenue est pleine — papier sur
 * encre —, les autres se lisent sans effort.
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
 * L'action, en aplat d'un bord à l'autre : un mot en Bodoni, et s'il le faut
 * ce qu'il précise, en italique à droite.
 */
export function Action({
  children, note, corps = 54, className, ...reste
}: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  children: string
  note?: React.ReactNode
  corps?: number
}) {
  return (
    <button type="button" {...reste} className={className ? `action ${className}` : 'action'}>
      <span className="action-mot" style={{ ['--corps' as string]: corpsDuTitre(children, corps, { part: note ? 0.58 : 1, ligne: true }) }}>
        {children}
      </span>
      {note && <span className="action-note">{note}</span>}
    </button>
  )
}

/**
 * L'action de la page, toujours sous le pouce : la barre colle au bas de
 * l'écran. Elle ne colle que dans son parent : la poser au niveau de la page,
 * jamais dans un bloc qui commence sous le poème — elle descendrait avec lui.
 * `monte` : elle paraît en fondu, quand le poème a parlé.
 */
export const BarreAction = React.forwardRef<HTMLDivElement, { children: React.ReactNode; style?: React.CSSProperties; monte?: boolean }>(
  ({ children, style, monte }, ref) => <div ref={ref} className={`barre-action${monte ? ' barre-monte' : ''}`} style={style}>{children}</div>,
)

/** Le style d'un petit renseignement : une date, un compte, une mention. */
export const mention: React.CSSProperties = { ...mono, fontSize: 14.5, color: 'var(--reve-ink)' }
