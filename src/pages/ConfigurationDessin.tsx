import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import PageTransition from '../components/PageTransition'
import SectionAide from '../components/SectionAide'
import { useSound } from '../hooks/useSound'
import type { ConfigDessin } from '../types'
import { Action, BarreAction, Choix, EnTete, Titre } from '../components/Interface'
import Mains from '../components/Mains'
import { phrase } from '../lib/typo'
import { groupeRadio, optionRadio } from '../lib/a11y'
import { tr, langueActuelle } from '../i18n'
import { partieDuCorps } from '../lib/corps'
import { effacerBandesDessin } from '../db'
import NomsDesMains from '../components/NomsDesMains'
import { lireTable, nomsDesMains, nettoyerNom, type Siege } from '../lib/table'

/** La dernière table du dessiné — à part de celle du cadavre écrit, qui a des voix. */
const CLE_TABLE_DESSIN = 'derniere-table-dessin'

const CONFIG_PAR_DEFAUT: ConfigDessin = {
  nbBandes: 3,
  joueurs: 2,
  visibilite: 'raccord',
}

type SlotType = 'vide' | 'humain'

export default function ConfigurationDessin() {
  const navigate = useNavigate()
  const { jouer } = useSound()
  const [config, setConfig] = useState<ConfigDessin>(CONFIG_PAR_DEFAUT)

  // La table se retrouve, prénoms compris : la même famille enchaîne les
  // dessins comme elle enchaîne les poèmes.
  const [retenue] = useState(() => {
    try { return lireTable(localStorage.getItem(CLE_TABLE_DESSIN)) } catch { return null }
  })
  const [slots, setSlots] = useState<SlotType[]>(() => {
    if (retenue && retenue.sieges.every(s => s !== 'ia')) return retenue.sieges as SlotType[]
    const result: SlotType[] = Array(6).fill('vide') as SlotType[]
    for (let i = 0; i < CONFIG_PAR_DEFAUT.joueurs && i < 6; i++) result[i] = 'humain'
    return result
  })
  const [noms, setNoms] = useState<string[]>(() => retenue?.noms ?? Array(6).fill(''))
  const siegesHumains = slots.flatMap((s, i) => (s === 'humain' ? [i] : []))

  const joueurs = Math.max(1, slots.filter(s => s === 'humain').length)

  useEffect(() => {
    setConfig(prev => ({ ...prev, joueurs }))
  }, [joueurs])

  function cyclerSlot(i: number) {
    setSlots(prev => {
      const next = [...prev] as SlotType[]
      if (next[i] === 'humain' && prev.filter(s => s === 'humain').length <= 1) return prev
      next[i] = next[i] === 'humain' ? 'vide' : 'humain'
      return next
    })
  }

  const encre = 'var(--reve-ink)'
  const nb = config.nbBandes
  const parties = Array.from({ length: nb }, (_, i) => partieDuCorps(i, nb, langueActuelle())).filter(Boolean).join(', ')
  // Moins de mains que de bandes : certains reviennent. Le dire avant.
  const partage = joueurs === 1
    ? tr('Tu les dessines toutes.', 'You draw them all.')
    : joueurs < nb
      ? tr('Certains dessinent deux fois.', 'Some draw twice.')
      : joueurs > nb ? tr('Certains regarderont.', 'Some will watch.') : tr('Une bande par main.', 'One band per hand.')

  function demarrer() {
    jouer('demarrage')
    try {
      localStorage.setItem(CLE_TABLE_DESSIN, JSON.stringify({ sieges: slots, noms: noms.map(nettoyerNom) }))
    } catch { /* stockage indisponible : la partie se joue quand même */ }
    const avecNoms: ConfigDessin = joueurs > 1
      ? { ...config, noms: nomsDesMains(slots as Siege[], noms) }
      : config
    sessionStorage.setItem('config-dessin', JSON.stringify(avecNoms))
    // Le brouillon de reprise était laissé en place : la nouvelle partie
    // repartait au milieu de l'ancienne.
    sessionStorage.removeItem('dessin-brouillon')
    sessionStorage.removeItem('dessin-bandes')
    void effacerBandesDessin()
    navigate('/jeu-dessin')
  }

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">

      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">

        <EnTete retour={tr('Sortir', 'Exit')} onRetour={() => navigate('/')}>
          <span>{tr('Cadavre dessiné', 'Drawn corpse')}</span>
        </EnTete>

        {/* ── LES MAINS ── */}
        <Titre max={66} style={{ marginBottom: 14 }}>{tr('Combien de\u00a0mains\u202f?', 'How many hands?')}</Titre>
        <Mains
          onToucher={cyclerSlot}
          mains={slots.map((slot, i) => {
            const nom = nettoyerNom(noms[i] ?? '')
            if (slot === 'vide') return { etat: 'vide', nom: '+', libelle: tr('Ajouter un dessinateur', 'Add an artist') }
            return {
              etat: 'main',
              nom: joueurs === 1 ? tr('Toi', 'You') : nom || tr('Main', 'Hand'),
              libelle: `${tr('Retirer ce dessinateur', 'Remove this artist')}${nom ? `, ${nom}` : ''}`,
            }
          })}
        />
        <p className="sr-only" role="status">{tr(`${joueurs} dessinateur${joueurs > 1 ? 's' : ''}`, `${joueurs} artist${joueurs > 1 ? 's' : ''}`)}</p>
        {/* Les prénoms : l'écran de passage appelle « Léa » au lieu de
            « Joueur 2 ». Le même champ qu'au cadavre écrit. */}
        {joueurs > 1 && (
          <NomsDesMains
            sieges={siegesHumains} noms={noms}
            onNom={(siege, v) => setNoms(prev => prev.map((n, j) => (j === siege ? v : n)))}
          />
        )}

        {/* ── LES BANDES ── */}
        <div style={{ borderTop: '2px solid', marginTop: joueurs > 1 ? 24 : 6 }}>
          <Titre niveau={2} max={44} style={{ marginBottom: 12 }}>{tr('En combien de bandes\u202f?', 'In how many bands?')}</Titre>
        </div>
        <div className="choix" {...groupeRadio(tr('Nombre de bandes', 'Number of bands'))}>
          {[2, 3, 4, 5].map(n => (
            <button
              key={n} type="button" {...optionRadio(nb === n)}
              onClick={() => setConfig(c => ({ ...c, nbBandes: n }))}
              className={nb === n ? 'choix-option choix-retenue' : 'choix-option'}
              style={{ fontSize: 44, lineHeight: 0.9, padding: '6px 4px 10px' }}
            >
              {n}
            </button>
          ))}
        </div>
        <p style={{ ...phrase, margin: '10px 0 0' }} role="status">
          {parties.charAt(0).toUpperCase() + parties.slice(1)}. {partage}
        </p>

        {/* ── LE RACCORD ── */}
        <div style={{ borderTop: '2px solid', margin: '18px 0 20px', paddingTop: 14 }}>
          <SectionAide
            label={tr('Le raccord', 'The join')} accent={encre} encre={encre}
            aide={<>{tr('Aveugle : chaque bande commence sur une feuille vide. Raccord : la lisière de la bande précédente se montre, pour prolonger les traits.', 'Blind: each band begins on an empty sheet. Joined: the edge of the previous band shows, so you can carry its strokes on.')}</>}
          />
          <Choix
            libelle={tr('Visibilité', 'Visibility')}
            valeur={config.visibilite === 'aveugle' ? 'aveugle' : 'raccord'}
            options={[
              { id: 'raccord', label: tr('Raccord', 'Joined') },
              { id: 'aveugle', label: tr('Aveugle', 'Blind') },
            ]}
            onChoix={v => setConfig(c => ({ ...c, visibilite: v }))}
          />
        </div>

        <BarreAction>
          <Action onClick={demarrer} aria-label={tr('Commencer le dessin', 'Start drawing')}>{tr('Commencer', 'Begin')}</Action>
        </BarreAction>
      </div>
    </PageTransition>
  )
}
