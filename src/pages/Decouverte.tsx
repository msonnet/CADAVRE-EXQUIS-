import { useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import { useSound } from '../hooks/useSound'
import { gravure } from '../reve'
import { Action, BarreAction, Titre } from '../components/Interface'
import { phrase } from '../lib/typo'
import { activerTutoriel } from '../hooks/useTutoriel'
import { tr } from '../i18n'
import { ouvrirPartieIA, nouvellePartieId, deposerRecu } from '../lib/acces'
import { CONFIG_DECOUVERTE } from '../lib/decouverte'

const ONBOARDING_KEY = 'cadavre-onboarding-done'

export default function Decouverte() {
  const navigate = useNavigate()
  const { jouer } = useSound()
  const calme = useReducedMotion()

  // Le marqueur se pose au CHOIX du joueur, jamais au simple affichage : un
  // appel entrant pendant ces vingt secondes lui coûtait l'introduction — et
  // avec elle le guide des premiers pas, qui n'est armé que depuis cet écran.
  // Toute sortie doit passer par ici, sinon l'accueil y renvoie en boucle.
  function marquerVue() {
    try { localStorage.setItem(ONBOARDING_KEY, '1') } catch { /* ignore */ }
  }

  async function commencer() {
    marquerVue()
    jouer('demarrage')
    activerTutoriel()

    // L'introduction compte une voix IA : on ouvre la partie comme les
    // autres, mais on ne barre JAMAIS la route ici. Un joueur tout neuf a sa
    // réserve d'essai intacte ; celui qui rejoue l'introduction après l'avoir
    // épuisée traverse quand même, avec la réserve locale de fragments — le
    // serveur, lui, refusera de générer. Aucune faille : pas de reçu, pas d'IA.
    const partieId = nouvellePartieId()
    const refuse = await ouvrirPartieIA(partieId, 'decouverte')
    if (!refuse) deposerRecu(partieId)

    // Un brouillon d'une ancienne partie écraserait cette config au montage de /jeu
    localStorage.removeItem('brouillon-actuel')
    sessionStorage.setItem('config-partie', JSON.stringify(CONFIG_DECOUVERTE))
    sessionStorage.setItem('decouverte', '1')
    navigate('/jeu')
  }

  function passer() {
    marquerVue()
    navigate('/', { replace: true })
  }

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
        <div className="entete">
          <span>{tr('Bienvenue', 'Welcome')}</span>
          <button type="button" className="entete-retour" style={{ paddingInline: '12px 0' }} onClick={passer}>{tr("Explorer d'abord", 'Explore first')}</button>
        </div>
        <Titre max={92}>{tr('Le cadavre exquis', 'The exquisite corpse')}</Titre>
        <p style={{ ...phrase, fontSize: 24, lineHeight: 1.22, margin: '18px 0 0' }}>
          {tr('Écris un morceau sans voir les autres. À la fin, on déplie la feuille, et la phrase est à tout le monde.', 'Write a piece without seeing the others. At the end the sheet is unfolded, and the sentence belongs to everyone.')}
        </p>

        {/* La main qui tend la plume : la même qu'au passage du téléphone. */}
        <div aria-hidden style={{ position: 'relative', flex: '1 1 0', minHeight: 200, overflow: 'hidden', margin: '8px calc(-1 * var(--marge)) 0' }}>
          <motion.img
            src={gravure('main')} alt="" draggable={false}
            initial={calme ? false : { y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ position: 'absolute', right: '-10%', top: 6, width: 'min(330px, 78vw)', maxWidth: 'none', rotate: '-6deg' }}
          />
        </div>

        <BarreAction>
          <Action onClick={commencer} note={tr('le premier mot', 'the first word')}>{tr('Écrire', 'Write')}</Action>
        </BarreAction>
      </div>
    </PageTransition>
  )
}
