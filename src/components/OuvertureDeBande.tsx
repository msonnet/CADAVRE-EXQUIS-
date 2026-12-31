import { Titre } from './Interface'
import { gravure, type Cadavre } from '../reve'
import { partieDuCorps } from '../lib/corps'
import { mono, phrase } from '../lib/typo'
import { corpsDuTitre } from '../lib/titre'
import { tr, langueActuelle } from '../i18n'

/**
 * Ce qu'on va dessiner, dit en grand avant d'ouvrir la feuille — et la gravure
 * qui le montre : une tête pour la première bande, des jambes pour la
 * dernière, un corps entre les deux.
 */
export default function OuvertureDeBande({ qui, indice, total, cadavre }: {
  qui: string
  indice: number
  total: number
  cadavre: Cadavre
}) {
  const morceau = indice === 0 ? cadavre.tete : indice >= total - 1 ? cadavre.jambes : cadavre.corps
  const partie = partieDuCorps(indice, total, langueActuelle()) ?? tr('la suite', 'what comes next')
  return (
    <>
      <p style={{ ...mono, fontSize: 'min(46px, 12vw)', lineHeight: 0.98, margin: '16px 0 0' }}>{qui}</p>
      {/* D'un tenant : sur deux lignes, « the head » poussait la phrase sous le choix du papier. */}
      <Titre style={{ marginTop: 8, fontSize: corpsDuTitre(partie, 92, { ligne: true }) }}>{partie}</Titre>
      <p style={{ ...phrase, fontSize: 21, lineHeight: 1.2, margin: '16px 0 0', maxWidth: 'min(9em, 38vw)' }}>
        {tr('Le reste se cache jusqu’à la fin.', 'The rest stays hidden until the end.')}
      </p>
      <img
        src={gravure(morceau.id)} alt="" draggable={false}
        style={{ position: 'absolute', right: -14, bottom: 0, height: 'min(62%, 300px)', width: 'auto', maxWidth: '56vw', objectFit: 'contain', objectPosition: 'bottom right', zIndex: -1 }}
      />
    </>
  )
}
