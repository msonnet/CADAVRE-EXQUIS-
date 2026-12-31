import { libelleReserve } from '../lib/attribution'

/**
 * L'étiquette d'un fragment de réserve, dans les coutures.
 *
 * Elle ne vivait qu'en fin de partie : au recueil, le même fragment signait
 * « voix » sans rien dire de plus, et le joueur qui relisait son poème ne
 * savait plus qu'une conserve avait parlé. Un seul dessin pour les deux
 * écrans, pour qu'ils ne dérivent pas.
 */
export default function EtiquetteReserve({ voixNom }: { voixNom?: string }) {
  return (
    <span style={{ fontFamily: "'Bodoni Texte', serif", fontStyle: 'italic', fontSize: 14.5, letterSpacing: 0 }}>
      {libelleReserve(voixNom)}
    </span>
  )
}
