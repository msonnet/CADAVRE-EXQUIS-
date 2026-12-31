import { PANNEAUX_MAX } from '../lib/rythme'
import { FaceFermee } from './Papier'
import CouvertureDuPli from './CouvertureDuPli'

/**
 * Un feuillet fermé, posé dans une page qu'on fait défiler.
 *
 * Ce n'est pas encore la feuille qu'on tire (`FeuillePliee`) : celle-là prend
 * tous les gestes, et la page ne défilerait plus. On le touche, et elle prend
 * sa place, déjà en mouvement.
 *
 * Il ne porte jamais un vers : l'annoncer sur la couverture viderait le geste.
 */
export default function FeuilletPlie({ vers, titre, libelle, onOuvrir }: {
  /** Combien de vers le poème contient : il décide du nombre de plis. */
  vers: number
  titre: string
  /** Le nom accessible du bouton : il dit ce qui va se passer. */
  libelle: string
  onOuvrir: () => void
}) {
  // Le compte de `plierEnPanneaux` : un pli par vers, jamais plus de cinq.
  const plis = Math.max(1, Math.min(vers, PANNEAUX_MAX))
  return (
    <button type="button" onClick={onOuvrir} aria-label={libelle}
      style={{ display: 'block', width: '100%', padding: 0, textAlign: 'left', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}>
      <FaceFermee tranches={plis - 1}>
        <div style={{ height: 96, margin: '0 calc(-1 * var(--marge))' }}><CouvertureDuPli titre={titre} /></div>
      </FaceFermee>
    </button>
  )
}
