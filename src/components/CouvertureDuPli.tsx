import { corpsDuTitre } from '../lib/titre'

/**
 * Ce qui est imprimé au dos de la feuille fermée : le titre, en travers du
 * paquet. Il s'en va avec le premier pli.
 *
 * `encre` : celle du papier qui le porte, quand ce n'est pas celui de la
 * séance. Le dessin est sur sa propre feuille, claire : sur les papiers de
 * nuit, le titre s'y imprimait crème sur crème.
 */
export default function CouvertureDuPli({ titre, encre }: { titre: string; encre?: string }) {
  return (
    <div style={{ height: '100%', display: 'flex', alignItems: 'center', padding: '0 var(--marge)' }}>
      <span className="titre-page" style={{ fontSize: corpsDuTitre(titre, 46), lineHeight: 0.9, margin: 0, color: encre }}>{titre}</span>
    </div>
  )
}
