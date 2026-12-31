import { corpsDuTitre } from '../lib/titre'

/**
 * Ce qui est imprimé au dos de la feuille fermée : le titre, en travers du
 * paquet. Il s'en va avec le premier pli.
 */
export default function CouvertureDuPli({ titre }: { titre: string }) {
  return (
    <div style={{ height: '100%', display: 'flex', alignItems: 'center', padding: '0 var(--marge)' }}>
      <span className="titre-page" style={{ fontSize: corpsDuTitre(titre, 46), lineHeight: 0.9, margin: 0 }}>{titre}</span>
    </div>
  )
}
