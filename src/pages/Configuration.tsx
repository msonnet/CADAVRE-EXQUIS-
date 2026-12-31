import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import SectionAide from '../components/SectionAide'
import { useSound } from '../hooks/useSound'
import { useReve } from '../reve'
import type { ConfigPartie, StructureId, Visibilite } from '../types'
import { Action, BarreAction, Choix, EnTete, Titre } from '../components/Interface'
import { mono, phrase } from '../lib/typo'
import { groupeRadio, optionRadio } from '../lib/a11y'
import { tr, langueActuelle } from '../i18n'
import MurAbonnement from '../components/MurAbonnement'
import SoldeEncrier from '../components/SoldeEncrier'
import type { Refus } from '../lib/acces'
import { ouvrirTable } from '../lib/lancerTable'
import NomsDesMains from '../components/NomsDesMains'
import Mains from '../components/Mains'
import {
  CLE_TABLE, NB_SIEGES, lireTable, nomsDesMains, nettoyerNom,
  tableAPlusieurs, mainsDemandees,
  type Siege, type TableRetenue,
} from '../lib/table'

const STRUCTURES_UI_FR: { id: StructureId; nombre: number; label: string; description: string }[] = [
  { id: 'phrase-simple',  nombre: 3, label: 'Phrase courte',  description: 'sujet, verbe, complément' },
  { id: 'phrase-etoffee', nombre: 5, label: 'Phrase étoffée', description: 'celle de Breton, en cinq morceaux' },
  { id: 'vers-libre',     nombre: 12, label: 'Vers libre',     description: 'de quatre à douze vers, sans contrainte' },
]
const STRUCTURES_UI_EN: typeof STRUCTURES_UI_FR = [
  { id: 'phrase-simple',  nombre: 3, label: 'Short sentence', description: 'subject, verb, object' },
  { id: 'phrase-etoffee', nombre: 5, label: 'Full sentence',  description: "Breton's own, in five parts" },
  { id: 'vers-libre',     nombre: 12, label: 'Free verse',     description: 'four to twelve lines, no constraint' },
]
const STRUCTURES = langueActuelle() === 'en' ? STRUCTURES_UI_EN : STRUCTURES_UI_FR

type SlotType = Siege

const LIBELLES_VISIBILITE = (): Record<Visibilite, string> => ({
  aveugle: tr('Aveugle', 'Blind'),
  'dernier-mot': tr('Un mot', 'One word'),
  'derniere-case': tr('Une case', 'One part'),
})

const CONFIG_PAR_DEFAUT: ConfigPartie = {
  structureId: 'phrase-etoffee',
  visibilite: 'aveugle',
  // Le joueur ouvre : sa deuxième partie commençait par « La voix parle… »,
  // écran sans bouton, et il n'écrivait plus que 2 fragments sur 5.
  premierJoueur: 'humain',
  mode: 'standard',
  joueursHumains: 1,
  voixIA: 1,
}

/**
 * La dernière table, si elle est lisible — sinon la table par défaut.
 *
 * On ne reprend une règle retenue que si elle existe encore : une structure
 * renommée d'une version à l'autre ne doit pas ouvrir des préparatifs où
 * aucune carte n'est cochée.
 */
function tableDeDepart(): { sieges: SlotType[]; noms: string[]; config: ConfigPartie } {
  const depart = tableRetenue()
  // `?mains=2` — « À PLUSIEURS, SUR CE TÉLÉPHONE », proposé par le guide
  // après le premier poème. Les règles retenues restent ; seuls les sièges
  // deviennent des mains, et les prénoms de la dernière soirée suivent.
  const n = typeof window !== 'undefined' ? mainsDemandees(window.location.search) : 0
  if (!n) return depart
  const sieges = tableAPlusieurs(depart.sieges, n)
  return {
    ...depart, sieges,
    config: {
      ...depart.config,
      joueursHumains: sieges.filter(s => s === 'humain').length,
      voixIA: sieges.filter(s => s === 'ia').length,
    },
  }
}

function tableRetenue(): { sieges: SlotType[]; noms: string[]; config: ConfigPartie } {
  let t: TableRetenue | null = null
  try { t = lireTable(localStorage.getItem(CLE_TABLE)) } catch { /* stockage indisponible */ }
  const config: ConfigPartie = { ...CONFIG_PAR_DEFAUT }
  if (t) {
    if (STRUCTURES.some(s => s.id === t!.structureId)) config.structureId = t.structureId as StructureId
    if (['aveugle', 'dernier-mot', 'derniere-case'].includes(t.visibilite ?? '')) config.visibilite = t.visibilite as Visibilite
    if (t.mode === 'standard' || t.mode === 'hypnotique') config.mode = t.mode
    if (t.premierJoueur === 'humain' || t.premierJoueur === 'ia') config.premierJoueur = t.premierJoueur
    config.joueursHumains = t.sieges.filter(s => s === 'humain').length
    config.voixIA = t.sieges.filter(s => s === 'ia').length
    return { sieges: t.sieges, noms: t.noms, config }
  }
  const h = CONFIG_PAR_DEFAUT.joueursHumains
  const ia = CONFIG_PAR_DEFAUT.voixIA
  const sieges: SlotType[] = Array(NB_SIEGES).fill('vide') as SlotType[]
  for (let i = 0; i < h && i < NB_SIEGES; i++) sieges[i] = 'humain'
  for (let i = h; i < h + ia && i < NB_SIEGES; i++) sieges[i] = 'ia'
  return { sieges, noms: Array(NB_SIEGES).fill(''), config }
}

function descriptionTable(humains: number, ia: number): string {
  if (langueActuelle() === 'en') {
    const mains = humains === 1 ? '1 hand' : `${humains} hands`
    if (ia === 0) return `${mains} — the séance can begin.`
    const voix = ia === 1 ? '1 voice' : `${ia} voices`
    return `${mains}, ${voix} — the séance can begin.`
  }
  const mains = humains === 1 ? '1 main' : `${humains} mains`
  if (ia === 0) return `${mains} — la séance peut commencer.`
  const voix = ia === 1 ? '1 voix' : `${ia} voix`
  return `${mains}, ${voix} — la séance peut commencer.`
}

export default function Configuration() {
  const navigate = useNavigate()
  const { jouer } = useSound()
  const seance = useReve()

  // La table se retrouve d'une partie à l'autre : avant, les préparatifs
  // repartaient toujours de « 1 main, 1 voix », et une famille de quatre
  // recomposait la sienne siège par siège à chaque partie de la soirée.
  const [depart] = useState(tableDeDepart)
  const [slots, setSlots] = useState<SlotType[]>(depart.sieges)
  // Un prénom par SIÈGE : un siège qui devient voix puis redevient main
  // retrouve le sien, et les autres ne se décalent pas.
  const [noms, setNoms] = useState<string[]>(depart.noms)

  const [config, setConfig] = useState<ConfigPartie>(depart.config)

  // `?mains=2` se lit une fois, puis s'efface de l'adresse. Il y restait :
  // un rechargement, ou un retour arrière depuis la partie, réimposait deux
  // mains sans voix et écrasait les sièges que le joueur venait de régler.
  // L'entrée d'historique est REMPLACÉE — le retour arrière retrouve des
  // préparatifs ordinaires, qui reprennent la table retenue.
  const location = useLocation()
  useEffect(() => {
    if (mainsDemandees(location.search)) navigate('/config', { replace: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [refus, setRefus] = useState<Refus | null>(null)
  const [ouverture, setOuverture] = useState(false)

  const joueursHumains = Math.max(1, slots.filter(s => s === 'humain').length)
  const voixIA = slots.filter(s => s === 'ia').length

  useEffect(() => {
    setConfig(prev => ({ ...prev, joueursHumains, voixIA }))
  }, [joueursHumains, voixIA])

  function cyclerSlot(i: number) {
    setSlots(prev => {
      const next = [...prev] as SlotType[]
      const cycle: SlotType[] = ['vide', 'humain', 'ia']
      const currentIdx = cycle.indexOf(next[i])
      const nextType = cycle[(currentIdx + 1) % 3]
      // Prevent removing the last human
      if (next[i] === 'humain' && prev.filter(s => s === 'humain').length <= 1) return prev
      next[i] = nextType
      return next
    })
  }

  const c = seance?.colorSchema
  const encre = c?.encre ?? '#0b0a08'
  // Les réglages se rangent derrière une ligne qui les résume : la plupart des
  // parties se jouent avec ceux d'avant, et le bouton reste à l'écran.
  const [reglesOuvertes, setReglesOuvertes] = useState(false)

  // Les sièges humains, de gauche à droite : c'est l'ordre dans lequel
  // `buildSequence` numérote les mains, donc celui des prénoms.
  const siegesHumains = slots.flatMap((s, i) => (s === 'humain' ? [i] : []))

  const resumeRegles = [
    (LIBELLES_VISIBILITE()[config.visibilite] ?? LIBELLES_VISIBILITE().aveugle).toLowerCase(),
    ...(voixIA > 0 && joueursHumains === 1
      ? [config.premierJoueur === 'ia' ? tr('la voix ouvre', 'the voice opens') : tr('tu ouvres', 'you open')]
      : []),
    config.mode === 'hypnotique' ? tr('30 secondes par morceau', '30 seconds per piece') : tr('sans minuteur', 'no timer'),
  ].join(', ')

  async function demarrer() {
    jouer('demarrage')
    if (ouverture) return

    // Seul, on n'a de nom pour personne : la couture dira « toi ».
    const table: ConfigPartie = {
      ...config, joueursHumains, voixIA,
      ...(joueursHumains > 1 ? { noms: nomsDesMains(slots, noms) } : {}),
    }
    try {
      const retenue: TableRetenue = {
        sieges: slots, noms: noms.map(nettoyerNom),
        structureId: config.structureId, visibilite: config.visibilite,
        mode: config.mode, premierJoueur: config.premierJoueur,
      }
      localStorage.setItem(CLE_TABLE, JSON.stringify(retenue))
    } catch { /* stockage plein ou interdit : la partie se joue quand même */ }

    // Une partie où l'IA écrit se règle à son ouverture — jamais en cours de
    // route. `ouvrirTable` est la même porte que « la même table » en fin de
    // partie : un raccourci ne contourne pas l'encrier.
    if (voixIA > 0) setOuverture(true)
    const refuse = await ouvrirTable(table)
    setOuverture(false)
    if (refuse) { setRefus(refuse); return }
    navigate('/jeu')
  }

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">

      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">

        <EnTete retour={tr('Sortir', 'Exit')} onRetour={() => navigate('/')} />

        {/* ── LES MAINS ── */}
        <Titre max={66} style={{ marginBottom: 14 }}>{tr('Combien de\u00a0mains\u202f?', 'How many hands?')}</Titre>
        <Mains
          onToucher={cyclerSlot}
          mains={slots.map((slot, i) => {
            const nom = nettoyerNom(noms[i] ?? '')
            if (slot === 'vide') return { etat: 'vide', nom: '+', libelle: tr('Ajouter un joueur', 'Add a player') }
            if (slot === 'ia') return { etat: 'voix', nom: tr('Voix', 'Voice'), libelle: tr('Voix IA — changer', 'AI voice — change') }
            return {
              etat: 'main',
              nom: joueursHumains === 1 ? tr('Toi', 'You') : nom || tr('Main', 'Hand'),
              libelle: `${tr('Joueur humain', 'Human player')}${nom ? `, ${nom}` : ''} — ${tr('changer', 'change')}`,
            }
          })}
        />
        {/* Ce que l'image montre, dit à qui ne la voit pas, à chaque changement. */}
        <p className="sr-only" role="status">{descriptionTable(joueursHumains, voixIA)}</p>

        {/* Seul, il n'y a personne à appeler et la couture dit « toi ». */}
        {joueursHumains > 1 && (
          <NomsDesMains
            sieges={siegesHumains} noms={noms}
            onNom={(siege, v) => setNoms(prev => prev.map((n, j) => (j === siege ? v : n)))}
          />
        )}

        {/* ── LE POÈME ── trois formes, la retenue imprimée en négatif. */}
        <div style={{ borderTop: `2px solid ${encre}`, marginTop: joueursHumains > 1 ? 24 : 6 }}>
          <Titre niveau={2} max={44} style={{ marginBottom: 8 }}>{tr('Quel poème\u202f?', 'Which poem?')}</Titre>
        </div>
        <div {...groupeRadio(tr('Structure du poème', 'Poem structure'))}>
          {STRUCTURES.map(s => {
            const active = config.structureId === s.id
            return (
              <button
                key={s.id}
                type="button"
                {...optionRadio(active, `${s.label} — ${s.description}`)}
                onClick={() => setConfig(prev => ({ ...prev, structureId: s.id }))}
                className="choix-ligne"
                style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 80 }}
              >
                <span aria-hidden style={{ ...mono, fontSize: 57, lineHeight: 0.95, width: 38, flexShrink: 0, letterSpacing: '-0.03em' }}>{s.nombre}</span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ ...mono, display: 'block', fontSize: 25, lineHeight: 1 }}>{s.label}</span>
                  <span style={{ ...phrase, display: 'block', fontSize: 16.5, lineHeight: 1.2, marginTop: 4 }}>{s.description}</span>
                </span>
              </button>
            )
          })}
        </div>

        {/* ── LES RÈGLES — repliées, et résumées ── */}
        <div style={{ borderTop: `2px solid ${encre}`, margin: '8px 0 14px' }}>
          <button
            type="button"
            onClick={() => setReglesOuvertes(o => !o)}
            aria-expanded={reglesOuvertes}
            style={{
              width: '100%', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 14,
              padding: '11px 0', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', color: encre,
            }}
          >
            <span style={{ ...phrase, lineHeight: 1.25 }}>{tr('Règles : ', 'Rules: ')}{resumeRegles}</span>
            <span style={{ ...mono, fontSize: 16, flexShrink: 0 }}>{reglesOuvertes ? tr('Fermer', 'Close') : tr('Changer', 'Change')}</span>
          </button>
          <AnimatePresence initial={false}>
            {reglesOuvertes && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                style={{ overflow: 'hidden' }}
              >
                <div style={{ display: 'grid', gap: 18, padding: '4px 0 6px' }}>
                  <div>
                    <SectionAide
                      label={tr('Visibilité', 'Visibility')} accent={encre} encre={encre}
                      aide={<>{tr("Aveugle : tu écris sans rien voir des autres. Un mot : seul le dernier mot précédent t'est montré. Une case : toute la case précédente est révélée.", 'Blind: you write without seeing anything. One word: only the previous last word is shown. One part: the whole previous part is revealed.')}</>}
                    />
                    <Choix
                      libelle={tr('Visibilité', 'Visibility')}
                      valeur={config.visibilite}
                      options={(['aveugle', 'dernier-mot', 'derniere-case'] as Visibilite[]).map(id => ({ id, label: LIBELLES_VISIBILITE()[id] }))}
                      onChoix={v => setConfig(c => ({ ...c, visibilite: v }))}
                    />
                  </div>

                  {/* Qui ouvre : seulement à une main, contre une voix. */}
                  {voixIA > 0 && joueursHumains === 1 && (
                    <div>
                      <SectionAide
                        label={tr('Ouvre la séance', 'Opens the séance')} accent={encre} encre={encre}
                        aide={<>{tr("Qui écrit le premier morceau — et donc un morceau sur deux. Si la voix ouvre, tu la regardes écrire avant ton tour ; si tu ouvres, elle répond à ce que tu as posé.", 'Who writes the first piece — and therefore every other one. If the voice opens, you watch it write before your turn; if you open, it answers what you laid down.')}</>}
                      />
                      <Choix
                        libelle={tr('Ouvre la séance', 'Opens the séance')}
                        valeur={config.premierJoueur === 'ia' ? 'ia' : 'humain'}
                        options={[
                          { id: 'humain', label: tr('Toi', 'You') },
                          { id: 'ia', label: tr('La voix', 'The voice') },
                        ]}
                        onChoix={p => setConfig(c => ({ ...c, premierJoueur: p }))}
                      />
                    </div>
                  )}

                  <div>
                    <SectionAide
                      label={tr('Rythme', 'Pace')} accent={encre} encre={encre}
                      aide={<>{tr("Libre : prends le temps qu'il faut pour chaque morceau. Hypnotique : 30 secondes par morceau, puis il se scelle de lui-même — l'écriture automatique, sans retour.", 'Free: take all the time you need. Hypnotic: 30 seconds per piece, then it seals itself — automatic writing, no going back.')}</>}
                    />
                    <Choix
                      libelle={tr('Rythme', 'Pace')}
                      valeur={config.mode === 'hypnotique' ? 'hypnotique' : 'standard'}
                      options={[
                        { id: 'standard', label: tr('Libre', 'Free') },
                        { id: 'hypnotique', label: tr('Hypnotique', 'Hypnotic') },
                      ]}
                      onChoix={m => setConfig(c => ({ ...c, mode: m }))}
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {voixIA > 0 && <SoldeEncrier acte="partie_ia" encre={encre} style={{ marginBottom: 14 }} />}

        <BarreAction>
          <Action onClick={demarrer} disabled={ouverture}>{tr('Commencer', 'Begin')}</Action>
        </BarreAction>

      </div>

      <MurAbonnement
        visible={refus !== null}
        acte={refus?.acte ?? 'partie_ia'}
        motif={refus?.motif ?? 'essai_epuise'}
        plafond={refus?.plafond}
        onFermer={() => setRefus(null)}
        onEncrierRempli={() => { setRefus(null); demarrer() }}
      />
    </PageTransition>
  )
}
