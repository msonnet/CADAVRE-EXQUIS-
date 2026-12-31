import { motion, useReducedMotion } from 'framer-motion'
import { useReve, estDeNuit, gravure } from '../reve'
import { corpsDuTitre } from '../lib/titre'
import { mono } from '../lib/typo'
import { tr } from '../i18n'

/**
 * « Passe le téléphone à Léa » — le nom aussi grand que l'écran le permet,
 * et la main gravée qui le montre. Le même appel au cadavre écrit, au
 * dessiné, partout où l'écran change de main.
 */
export default function AppelDeMain({ nom }: { nom: string }) {
  const seance = useReve()
  const nuit = seance ? estDeNuit(seance.ambiance.id) : false
  const calme = useReducedMotion()
  return (
    <>
      <p style={{ ...mono, position: 'relative', fontSize: 'min(46px, 12vw)', lineHeight: 0.98, margin: '16px 0 0' }}>
        {tr('Passe le', 'Pass the')}<br />{tr('téléphone à', 'phone to')}
      </p>
      {/* Le prénom quand la table l'a donné : « Joueur 2 », personne autour de
          la table ne savait plus qui c'était. */}
      <p className="titre-page" style={{ position: 'relative', margin: '10px 0 0 -0.045em', fontSize: corpsDuTitre(nom, 104), overflowWrap: 'anywhere' }}>
        {nom}
      </p>
      {/* La main touche le nom — de nuit elle s'en écarte : crème sur crème, la
          lettre se perdrait. */}
      <div style={{ position: 'relative', zIndex: -1, height: 0 }}>
        <motion.img
          src={gravure('main')} alt="" draggable={false}
          initial={calme ? false : { y: 60, opacity: 0, rotate: 2 }}
          animate={{ y: 0, opacity: 1, rotate: -6 }}
          transition={{ delay: 0.15, duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
          style={{ position: 'absolute', left: '1%', top: nuit ? 22 : -14, width: 'min(420px, 108vw)', maxWidth: 'none' }}
        />
      </div>
    </>
  )
}
