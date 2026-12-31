import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import SectionAide from '../components/SectionAide'
import { useSound } from '../hooks/useSound'
import { Decor, useReve } from '../reve'
import type { ConfigPartie, StructureId, Visibilite } from '../types'
import { BarreAction, Choix, EnTete } from '../components/Interface'
import { mono, rubrique } from '../lib/typo'
import { papierDeLaFeuille } from '../lib/papier'
import { groupeRadio, optionRadio } from '../lib/a11y'
import { tr, langueActuelle } from '../i18n'
import MurAbonnement from '../components/MurAbonnement'
import SoldeEncrier from '../components/SoldeEncrier'
import type { Refus } from '../lib/acces'
import { ouvrirTable } from '../lib/lancerTable'
import NomsDesMains from '../components/NomsDesMains'
import {
  CLE_TABLE, NB_SIEGES, lireTable, nomsDesMains, nettoyerNom,
  tableAPlusieurs, mainsDemandees,
  type Siege, type TableRetenue,
} from '../lib/table'

const STRUCTURES_UI_FR: { id: StructureId; plis: number; label: string; description: string }[] = [
  { id: 'phrase-simple',  plis: 3, label: 'Phrase courte',  description: 'Sujet, verbe, complément' },
  { id: 'phrase-etoffee', plis: 5, label: 'Phrase étoffée', description: 'Celle de Breton, en cinq morceaux' },
  { id: 'vers-libre',     plis: 0, label: 'Vers libre',     description: 'Quatre à douze vers, sans contrainte' },
]
const STRUCTURES_UI_EN: typeof STRUCTURES_UI_FR = [
  { id: 'phrase-simple',  plis: 3, label: 'Short sentence', description: 'Subject, verb, object' },
  { id: 'phrase-etoffee', plis: 5, label: 'Full sentence',  description: "Breton's own, in five parts" },
  { id: 'vers-libre',     plis: 0, label: 'Free verse',     description: 'Four to twelve lines, no constraint' },
]
const STRUCTURES = langueActuelle() === 'en' ? STRUCTURES_UI_EN : STRUCTURES_UI_FR

type SlotType = Siege

/**
 * La feuille en petit, pliée comme elle le sera : trois volets, cinq, ou des
 * lignes libres. Elle remplace « I. II. III. », qui numérotait les règles
 * sans rien dire d'elles.
 */
function PetiteFeuille({ plis, couleur }: { plis: number; couleur: string }) {
  const h = 44, l = 32
  return (
    <svg width={l} height={h} viewBox={`0 0 ${l} ${h}`} aria-hidden style={{ flexShrink: 0 }}>
      <rect x="0.75" y="0.75" width={l - 1.5} height={h - 1.5} rx="1.5" fill="none" stroke={couleur} strokeWidth="1.5" />
      {plis > 0
        ? Array.from({ length: plis - 1 }, (_, i) => {
          const y = ((i + 1) * h) / plis
          return <line key={i} x1="1" x2={l - 1} y1={y} y2={y} stroke={couleur} strokeWidth="1.2" strokeDasharray="2.5 2" />
        })
        : [20, 13, 17, 9].map((w, i) => (
          <line key={i} x1="6" x2={6 + w} y1={10 + i * 8} y2={10 + i * 8} stroke={couleur} strokeWidth="1.5" />
        ))}
    </svg>
  )
}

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
  const accent = c?.hex ?? '#b22c20'
  const encre = c?.encre ?? '#0f0805'
  const btnText = seance?.ambiance.buttonText ?? '#0f0805'
  const papier = papierDeLaFeuille(c?.bg ?? '#f2ede2', encre)
  // Les réglages se rangent derrière une ligne qui les résume : la plupart des
  // parties se jouent avec ceux d'avant, et le bouton reste à l'écran.
  const [reglesOuvertes, setReglesOuvertes] = useState(false)

  // Les sièges humains, de gauche à droite : c'est l'ordre dans lequel
  // `buildSequence` numérote les mains, donc celui des prénoms.
  const siegesHumains = slots.flatMap((s, i) => (s === 'humain' ? [i] : []))

  const resumeRegles = [
    LIBELLES_VISIBILITE()[config.visibilite] ?? LIBELLES_VISIBILITE().aveugle,
    ...(voixIA > 0 && joueursHumains === 1
      ? [config.premierJoueur === 'ia' ? tr('la voix ouvre', 'the voice opens') : tr('tu ouvres', 'you open')]
      : []),
    config.mode === 'hypnotique' ? tr('30 secondes par fragment', '30 seconds per fragment') : tr('sans minuteur', 'no timer'),
  ].join(' · ')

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
      <Decor variant="config" />

      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">

        {/* ── HEADER ── */}
        <EnTete retour={tr('Sortir', 'Exit')} onRetour={() => navigate('/')} />


        {/* ── TITLE ──
            Un vrai titre (`h1`), au style inchangé : hors de la fin de partie,
            aucun écran de jeu n'en portait, et le rotor « Titres » de VoiceOver
            ne trouvait rien. Même chose aux Réglages, à l'Atelier, aux Règles,
            aux préparatifs du dessin, au mode en ligne et à la Découverte. */}
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <h1
            className="titre-page"style={{ color: encre, marginBottom: 18 }}
          >
            {tr('Préparer la', 'Set up the')}{' '}
            <span style={{ color: accent }}>{tr('séance', 'séance')}</span>
          </h1>
        </motion.div>

        {/* ── LA FEUILLE — trois règles, la retenue est la feuille posée ── */}
        <div className="flex flex-col" style={{ gap: 6, marginBottom: 26 }} {...groupeRadio(tr('Structure du poème', 'Poem structure'))}>
          {STRUCTURES.map((s, i) => {
            const active = config.structureId === s.id
            return (
              <motion.button
                key={s.id}
                {...optionRadio(active, `${s.label} — ${s.description}`)}
                onClick={() => setConfig(prev => ({ ...prev, structureId: s.id }))}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 + i * 0.05 }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 16,
                  padding: '13px 16px',
                  background: active ? papier.couleur : 'transparent',
                  boxShadow: active ? papier.ombre : `inset 0 0 0 1px ${encre}24`,
                  border: 'none', borderRadius: 3,
                  cursor: 'pointer', textAlign: 'left',
                }}
              >
                <PetiteFeuille plis={s.plis} couleur={active ? accent : `${encre}8c`} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: "'Bodoni Moda', serif", fontWeight: 700, fontSize: 21, lineHeight: 1.2, color: encre }}>
                    {s.label}
                  </span>
                  <span style={{ ...mono, display: 'block', fontSize: 15, color: encre, opacity: 0.75, marginTop: 2 }}>{s.description}</span>
                </span>
              </motion.button>
            )
          })}
        </div>

        {/* ── AUTOUR DE LA TABLE ── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          style={{ marginBottom: 22 }}
        >
          <div style={{ ...rubrique, color: encre, marginBottom: 12 }}>
            {tr('Autour de la table', 'Around the table')}
          </div>
          {/* Six sièges sur toute la largeur. Chacun porte son nom dessous :
              « main », « voix », ou un « + » — la légende d'avant, « toucher
              une case pour changer », demandait d'apprendre trois signes. */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 6, marginBottom: 12 }}>
            {slots.map((slot, i) => (
              <button
                key={i}
                onClick={() => cyclerSlot(i)}
                aria-label={slot === 'vide' ? tr('Ajouter un joueur', 'Add a player') : slot === 'humain' ? `${tr('Joueur humain', 'Human player')}${nettoyerNom(noms[i] ?? '') ? `, ${nettoyerNom(noms[i])}` : ''} — ${tr('changer', 'change')}` : tr('Voix IA — changer', 'AI voice — change')}
                style={{
                  height: 62, minWidth: 0, padding: 0,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4,
                  border: slot === 'vide' ? `1px dashed ${encre}55` : 'none',
                  background: slot === 'vide' ? 'transparent' : slot === 'humain' ? encre : accent,
                  color: slot === 'vide' ? encre : slot === 'humain' ? (c?.bg ?? '#f2ede2') : btnText,
                  cursor: 'pointer', transition: 'background-color 0.18s',
                  borderRadius: 4,
                }}
              >
                {/* Le siège garde son signe, nommé ou non. Une initiale y
                    avait été posée pour relier le siège à sa ligne de
                    prénom ; mais « Marie-Christine » et « Maximilien »
                    portaient toutes deux « M », et un repère qui ne
                    départage pas ne relie rien. Les lignes de prénoms
                    suivent l'ordre des sièges, « Main I », « Main II ». */}
                {slot === 'vide' && <span aria-hidden style={{ ...mono, fontSize: 24, fontWeight: 500, lineHeight: 1, opacity: 0.7 }}>+</span>}
                {slot !== 'vide' && (
                  <>
                    {slot === 'humain'
                      ? <span aria-hidden style={{ width: 12, height: 12, margin: 3, background: 'currentColor', borderRadius: 1 }} />
                      : <span aria-hidden style={{ fontSize: 18, lineHeight: 1 }}>✦</span>}
                    <span aria-hidden style={{ ...mono, fontSize: 15, fontWeight: 700, lineHeight: 1 }}>
                      {slot === 'humain' ? tr('Main', 'Hand') : tr('Voix', 'Voice')}
                    </span>
                  </>
                )}
              </button>
            ))}
          </div>
          <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 17, color: encre, opacity: 0.85, fontStyle: 'italic', lineHeight: 1.5 }}>
            {descriptionTable(joueursHumains, voixIA)}
          </div>

          {/*
            Les prénoms — à plusieurs seulement. Seul, il n'y a personne à
            appeler et la couture dit « toi ».
          */}
          {joueursHumains > 1 && (
            <NomsDesMains
              sieges={siegesHumains} noms={noms}
              onNom={(siege, v) => setNoms(prev => prev.map((n, j) => (j === siege ? v : n)))}
              encre={encre} accent={accent}
            />
          )}
        </motion.div>

        {/* ── LES RÈGLES — repliées, et résumées ── */}
        <div style={{ borderTop: `1px solid ${encre}24`, marginBottom: 20 }}>
          <button
            type="button"
            onClick={() => setReglesOuvertes(o => !o)}
            aria-expanded={reglesOuvertes}
            style={{
              width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
              padding: '14px 0', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left',
            }}
          >
            <span style={{ minWidth: 0 }}>
              <span style={{ ...rubrique, display: 'block', color: encre }}>{tr('Règles de la partie', 'House rules')}</span>
              <span style={{ ...mono, display: 'block', fontSize: 15, color: encre, opacity: 0.75, marginTop: 2 }}>{resumeRegles}</span>
            </span>
            <span aria-hidden style={{ fontSize: 22, lineHeight: 1, color: encre, transform: reglesOuvertes ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>⌄</span>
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
                      label={tr('Visibilité', 'Visibility')} accent={accent} encre={encre}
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
                        label={tr('Ouvre la séance', 'Opens the séance')} accent={accent} encre={encre}
                        aide={<>{tr("Qui écrit le premier fragment — et donc un fragment sur deux. Si la voix ouvre, tu la regardes écrire avant ton tour ; si tu ouvres, elle répond à ce que tu as posé.", 'Who writes the first fragment — and therefore every other one. If the voice opens, you watch it write before your turn; if you open, it answers what you laid down.')}</>}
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
                      label={tr('Rythme', 'Pace')} accent={accent} encre={encre}
                      aide={<>{tr("Libre : prends le temps qu'il faut pour chaque fragment. Hypnotique : 30 secondes par fragment, puis il se scelle de lui-même — l'écriture automatique, sans retour.", 'Free: take all the time you need. Hypnotic: 30 seconds per fragment, then it seals itself — automatic writing, no going back.')}</>}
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

        {/* ── L'ACTION — toujours à l'écran, le solde juste au-dessus ── */}
        <BarreAction>
          {voixIA > 0 && (
            <SoldeEncrier acte="partie_ia" encre={encre} accent={accent} style={{ marginBottom: 8 }} />
          )}
          <button
            onClick={demarrer}
            disabled={ouverture}
            className="btn-primaire w-full"
            style={ouverture ? { opacity: 0.7, cursor: 'default' } : undefined}
          >
            {tr('Commencer la séance', 'Begin the séance')}
          </button>
        </BarreAction>

      </div>

      <MurAbonnement
        visible={refus !== null}
        acte={refus?.acte ?? 'partie_ia'}
        motif={refus?.motif ?? 'essai_epuise'}
        plafond={refus?.plafond}
        onFermer={() => setRefus(null)}
        onEncrierRempli={() => { setRefus(null); demarrer() }}
        accent={accent} encre={encre} bg={seance?.ambiance.bg ?? '#f0e4cc'}
      />
    </PageTransition>
  )
}
