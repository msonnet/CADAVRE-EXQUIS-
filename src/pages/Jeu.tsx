import React, { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import TutorielCoach from '../components/TutorielCoach'
import { useTutoriel, TUTORIEL_TOTAL, T_JEU_1, T_JEU_IA, T_JEU_2 } from '../hooks/useTutoriel'

import { getStructure, nombreCasesEffectif } from '../structures'
import type { DefinitionCase } from '../structures'
import { validerCase } from '../utils/validation'
import type { NiveauValidation } from '../utils/validation'
import { demanderFragmentIA } from '../api/claude'
import { VOICE_IDS, nomDeVoix, pronomsDeVoix } from '../data/voiceIds'
import { TYPES_A_DETERMINANT, tirerStrategie } from '../lib/determinants'
import { sauvegarderPoeme } from '../db'
import type { ConfigPartie, Case, Poeme, Visibilite } from '../types'
import { useAmbiance } from '../hooks/useAmbiance'
import { useSound } from '../hooks/useSound'
import { useClavierOuvert } from '../hooks/useClavierOuvert'
import AppelDeMain from '../components/AppelDeMain'
import QuestionBande from '../components/QuestionBande'
import { useReve, useCahier, estDeNuit, gravure } from '../reve'
import { mono, phrase } from '../lib/typo'
import { consigneAffichee, corpsDuChamp } from '../lib/consigneAffichee'
import { corpsDuTitre } from '../lib/titre'
import { CLAVIER_FRAGMENT } from '../lib/clavier'
import { tr, langueActuelle } from '../i18n'
import { buildSequence, type Participant } from '../lib/sequence'
import { nomDeMain } from '../lib/table'
import { puiserReserve } from '../lib/reserveVoix'
import { libelleReserve } from '../lib/attribution'
import { zoneVivante } from '../lib/a11y'
import { resteDuPli } from '../lib/pli'
import { Feuillet, Bande, EchoDuPli, LevreDuPli, TeteDuFeuillet, JambesDuFeuillet } from '../components/Papier'
import { Action, BarreAction, EnTete } from '../components/Interface'
import Rabat from '../components/Rabat'

// ─── Types internes ──────────────────────────────────────────────────────────

type BrouillonActuel = { poemeId: string; config: ConfigPartie; cases: Case[]; caseIndex: number; voixParSlot?: Record<number, string>; total?: number }

// ─── Constantes ──────────────────────────────────────────────────────────────

const CONFIG_DEFAUT: ConfigPartie = {
  structureId: 'phrase-etoffee',
  visibilite: 'aveugle',
  premierJoueur: 'ia',
  mode: 'standard',
  joueursHumains: 1,
  voixIA: 1,
}

const DUREE_HYPNOTIQUE = 30

// ─── Fonctions pures ─────────────────────────────────────────────────────────


/**
 * Combien de temps le rideau d'acte tient, en solo.
 *
 * Assez pour qu'on lise le chiffre et qu'on quitte des yeux la case qu'on
 * vient d'écrire ; pas assez pour qu'on ait envie de taper dessus.
 */
const RIDEAU_SOLO = 1100

/**
 * Le délai (s) avant que « C'est moi » ne paraisse sur l'écran de
 * passage, et avant qu'il ne puisse se presser. Il était pressable dès le
 * montage, à opacité nulle : un joueur qui tapait pour abréger un rabat que
 * l'horloge venait de finir touchait le bouton invisible, et la main qui
 * venait d'écrire ouvrait la case de la suivante. Un bouton qu'on ne voit
 * pas encore ne doit rien faire.
 */
const APPARITION_PASSAGE = 0.7

// ~36 % des vers libres s'ouvrent autrement que par un article — conjonctions,
// infinitif, gérondif — pour briser la succession « le… la… un… ».
function ouvertureAleatoire(consigneBase: string): string {
  const r = Math.random()
  if (langueActuelle() === 'en') {
    if (r < 0.13) return 'a line of 3 to 6 words — start with a coordinating conjunction (but, yet, for, however) followed by a physical, unexpected image'
    if (r < 0.23) return 'a line of 3 to 6 words — start with a subordinating conjunction (when, if, as, while) followed by a physical, unexpected image'
    if (r < 0.30) return 'a line of 3 to 6 words — start with a bare infinitive (to burn, to wait, to cross) followed by a physical, unexpected image'
    if (r < 0.36) return 'a line of 3 to 6 words — start with a gerund (falling, slipping, burning) followed by a physical, unexpected image'
    return consigneBase
  }
  if (r < 0.13) return 'un vers de 3 à 6 mots — commence par une conjonction de coordination (mais, car, or, pourtant, cependant) suivie d\'une image physique et inattendue'
  if (r < 0.23) return 'un vers de 3 à 6 mots — commence par une conjonction de subordination (quand, si, comme, lorsque) suivie d\'une image physique et inattendue'
  if (r < 0.30) return "un vers de 3 à 6 mots — commence par un verbe à l'infinitif (brûler, attendre, traverser, descendre) suivi d'une image physique et inattendue"
  if (r < 0.36) return 'un vers de 3 à 6 mots — commence par un gérondif (en tombant, en glissant, en brûlant) suivi d\'une image physique et inattendue'
  return consigneBase
}

function lireBrouillon(): BrouillonActuel | null {
  try {
    const raw = localStorage.getItem('brouillon-actuel')
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    const v = JSON.parse(raw)
    return v ?? fallback
  } catch { return fallback }
}

function normaliserCle(t: string): string {
  return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

// ─── Fallbacks client ────────────────────────────────────────────────────────

const FALLBACKS_CLIENT_EN: Record<string, string[]> = {
  'article-adj': ['a dark', 'an old', 'the cold', 'a pale', 'the heavy', 'a slow', 'the black', 'a strange', 'the hollow', 'a broken', 'the mute', 'a deep'],
  nom: ['shadow', 'silence', 'night', 'ash', 'void', 'stone', 'mist', 'cold', 'dust', 'wind', 'rain', 'echo', 'flame', 'threshold'],
  verbe: ['slips', 'burns', 'falls', 'trembles', 'remains', 'vanishes', 'weighs', 'drifts', 'haunts', 'grazes', 'resists', 'murmurs', 'wavers', 'sinks'],
  'verbe-transitif': ['devours', 'grazes', 'swallows', 'cracks', 'crosses', 'gnaws', 'lifts', 'mends', 'cradles', 'tames', 'engulfs', 'erases'],
  adjectif: ['motionless', 'pale', 'deep', 'strange', 'broken', 'nocturnal', 'hollow', 'heavy', 'cold', 'bitter', 'veiled', 'opaque', 'slow', 'mute'],
  adverbe: ['softly', 'slowly', 'in silence', 'without sound', 'forever', 'still', 'elsewhere', 'in vain', 'almost', 'always'],
  'groupe-nominal': ['the shadow', 'the night', 'a breath', 'the ash', 'the sound', 'a light', 'the earth', 'a gaze', 'the rain', 'a wall', 'the hand', 'the silence', 'the edge', 'a voice', 'the water', 'a door'],
  'groupe-nominal-riche': ['the cast shadow', 'a bottomless night', 'a lost breath', 'the cold ash', 'the sound of wind', 'a veiled light', 'an empty gaze', 'the thin rain', 'a wall of fog', 'the open hand', 'a thick silence', 'a hollow voice', 'the black water', 'an old key'],
  'groupe-verbal': ['crosses the night', 'burns in silence', 'slips into shadow', 'falls without sound', 'stays motionless', 'erases the traces', 'waits without hope', 'weighs on the world'],
  proposition: ['What remains of us?', 'Where do shadows go?', 'Who put out the light?', 'When will the cold return?', 'Why this silence?', 'Who still keeps watch?'],
  libre: ['something remains here', 'the night keeps everything', 'silence answers back', 'nothing truly disappears', 'it all begins elsewhere', 'the words erase themselves', 'time hesitates at the door', 'absence has a shape'],
}

const FALLBACKS_CLIENT_FR: Record<string, string[]> = {
  nom: ["l'ombre", 'le silence', 'la nuit', 'la cendre', 'le vide', 'la pierre', 'la brume',
        'le froid', 'la poussière', 'le vent', 'la pluie', "l'écho", 'la flamme', 'le seuil',
        "l'abîme", 'le vertige', 'la mousse', 'le givre', "l'encre", 'la boue'],
  verbe: ['glisse', 'brûle', 'tombe', 'tremble', 'demeure', 'se tait', 'disparaît', 'pèse',
          'erre', 'veille', 'frôle', 'hante', 'effleure', 'résiste', 'chavire', 'murmure',
          'vacille', 'sombre', 'rôde', 'dérive'],
  'verbe-transitif': ['dévore', 'effleure', 'avale', 'fissure', 'traverse', 'soulève', 'recoud', 'berce',
                      'creuse', 'apprivoise', 'engloutit', 'caresse', 'déchire', 'hante', 'retient', 'efface'],
  adjectif: ['immobile', 'pâle', 'profond', 'étrange', 'brisé', 'nocturne', 'creux', 'lourd',
             'froid', 'sourd', 'amer', 'voilé', 'opaque', 'lent', 'nu', 'aigre',
             'muet', 'dense', 'sombre', 'fragile'],
  adverbe: ['doucement', 'lentement', 'en silence', 'sans bruit', 'à jamais', 'encore', 'ailleurs',
            'en vain', 'presque', 'toujours', 'parfois', 'nulle part', 'jadis', 'désormais'],
  'groupe-nominal': [
    "l'ombre", 'la nuit', 'un souffle', 'la cendre', 'le bruit', 'une lumière',
    'la terre', 'un regard', 'la pluie', 'un mur', 'la main', 'le silence',
    'le bord', 'une voix', "l'eau", 'le corps', 'une porte', 'un feu',
  ],
  'groupe-nominal-riche': [
    "l'ombre portée", 'la nuit sans fond', 'un souffle perdu', 'la cendre froide',
    'le bruit du vent', 'une lumière voilée', 'la terre durcie', 'un regard vide',
    'la pluie fine', 'un mur de brume', 'la main tendue',
    'un silence épais', 'le bord du gouffre', 'une voix creuse', "l'eau noire",
    'le corps absent', 'une ombre familière', 'la porte close', 'un feu mourant',
  ],
  'groupe-verbal': [
    'traverse la nuit', 'brûle en silence', "glisse dans l'ombre", 'tombe sans bruit',
    'demeure immobile', 'efface les traces', 'attend sans espoir', 'pèse sur le monde',
    'hante les couloirs', 'frôle les murs', 'résiste au vent', 'se perd dans le brouillard',
  ],
  proposition: [
    'Que reste-t-il encore ?', 'Où vont les ombres ?', 'Qui a éteint la lumière ?',
    'Quand reviendra le froid ?', 'Pourquoi ce silence ?', 'Qui veille encore ?',
    'Que cherche-t-on ici ?', 'Où finit la nuit ?', "Qu'y a-t-il derrière ?",
    'Qui se souvient encore ?', "Jusqu'où va le vide ?", "Quand cela s'arrêtera-t-il ?",
  ],
  libre: [
    'quelque chose demeure', 'la nuit garde tout', 'le silence répond',
    'rien ne disparaît vraiment', 'tout recommence ailleurs', "l'oubli protège",
    'il reste toujours quelque chose', 'les mots s\'effacent', 'le temps hésite',
    "l'absence a une forme",
  ],
}

const FALLBACKS_CLIENT: Record<string, string[]> =
  langueActuelle() === 'en' ? FALLBACKS_CLIENT_EN : FALLBACKS_CLIENT_FR

function makeFallbackPicker() {
  const derniers: Record<string, string> = {}
  return function pick(type: string): string {
    const arr = FALLBACKS_CLIENT[type] ?? [tr('quelque chose', 'something')]
    const dernier = derniers[type]
    const candidats = arr.length > 1 ? arr.filter(v => v !== dernier) : arr
    const choix = candidats[Math.floor(Math.random() * candidats.length)]
    derniers[type] = choix
    return choix
  }
}

function pickUnused(type: string, used: Set<string>): string {
  const pool = FALLBACKS_CLIENT[type] ?? [tr('quelque chose', 'something')]
  const unused = pool.filter(v => !used.has(normaliserCle(v)))
  const source = unused.length > 0 ? unused : pool
  return source[Math.floor(Math.random() * source.length)]
}

// Ce que le dernier pli laisse voir — à la main suivante comme à la voix.
// La règle vit dans `resteDuPli`, que le rabat lit aussi : le mot qui reste
// sur la tranche est celui que le tour suivant affiche.
function getContexteVisible(cases: Case[], visibilite: Visibilite): string | null {
  if (cases.length === 0) return null
  return resteDuPli(cases[cases.length - 1].texte, visibilite)
}

// ─── Composant ───────────────────────────────────────────────────────────────

export default function Jeu() {
  const navigate = useNavigate()

  const [b] = useState<BrouillonActuel | null>(lireBrouillon)

  const [config] = useState<ConfigPartie>(() => {
    const raw = b?.config ?? (() => {
      const r = sessionStorage.getItem('config-partie')
      return r ? JSON.parse(r) : null
    })()
    if (!raw) return CONFIG_DEFAUT
    return { joueursHumains: 1, voixIA: 1, ...raw } as ConfigPartie
  })

  const [structure]  = useState(() => getStructure(config.structureId))
  // total est aléatoire pour vers-libre : on le fige dans le brouillon, sinon
  // un rechargement re-tire un nombre de vers différent (partie tronquée ou allongée)
  const [total]      = useState(() => b?.total ?? nombreCasesEffectif(structure))
  const [caseDefs]   = useState<DefinitionCase[]>(() => structure.cases.slice(0, total))
  const [seq]        = useState(() => buildSequence(config.joueursHumains, config.voixIA, config.premierJoueur))
  const [participants] = useState<Participant[]>(() =>
    Array.from({ length: total }, (_, i) => seq[i % seq.length])
  )
  const [poemeId] = useState(() => b?.poemeId ?? crypto.randomUUID())

  // Pré-assigne une voix stable à chaque slot IA de la séquence, une fois pour toute la partie.
  // Fenêtre glissante : on garde l'ordre des voix récemment employées et on interdit la
  // réutilisation des FENETRE_VOIX dernières — impossible de retomber sur la même voix avant
  // une vingtaine de parties, tout en finissant par toutes les parcourir.
  const [voixParSlot] = useState<Record<number, string>>(() => {
    if (b?.voixParSlot) return b.voixParSlot

    const FENETRE_VOIX = 20
    let recentes = safeParse<string[]>(localStorage.getItem('voix-recentes'), [])
      .filter(id => (VOICE_IDS as readonly string[]).includes(id))
    const map: Record<number, string> = {}
    seq.forEach((p, idx) => {
      if (p.type === 'ia') {
        // On exclut les FENETRE_VOIX plus récentes (sans jamais tout exclure)
        const fenetre = Math.min(FENETRE_VOIX, VOICE_IDS.length - 1)
        const interdites = new Set(recentes.slice(-fenetre))
        const avail = (VOICE_IDS as readonly string[]).filter(id => !interdites.has(id))
        const choix = avail[Math.floor(Math.random() * avail.length)]
        recentes = [...recentes, choix].slice(-VOICE_IDS.length)
        map[idx] = choix
      }
    })
    localStorage.setItem('voix-recentes', JSON.stringify(recentes))
    return map
  })

  // Numéro d'affichage de chaque slot IA (position dans seq → numéro 1-based)
  const [iaSlotNums] = useState<Record<number, number>>(() => {
    const map: Record<number, number> = {}
    let count = 0
    seq.forEach((p, idx) => { if (p.type === 'ia') map[idx] = ++count })
    return map
  })

  const [cases, setCases]       = useState<Case[]>(() => b?.cases ?? [])
  const [caseIndex, setCaseIndex] = useState(() => b?.caseIndex ?? 0)
  const [inputValue, setInputValue] = useState('')
  const [erreur, setErreur]       = useState<string | null>(null)
  const [iaChargement, setIaChargement] = useState(false)
  const [iaTexteRevele, setIaTexteRevele] = useState<string | null>(null)
  const [iaFallbackRevele, setIaFallbackRevele] = useState(false)
  // La voix dont la réserve a parlé : l'étiquette dit « RÉSERVE DU
  // CARTOGRAPHE » au lieu d'un RÉSERVE anonyme sous « Le cartographe écrit… ».
  const [iaReserveDe, setIaReserveDe] = useState<string | undefined>(undefined)
  const [iaAttendValidation, setIaAttendValidation] = useState(false)
  const [tempsRestant, setTempsRestant] = useState<number | null>(null)
  const [attendPassage, setAttendPassage] = useState(false)
  // Vrai quand « C'est moi » est paru — voir APPARITION_PASSAGE.
  const [passagePret, setPassagePret] = useState(false)
  const [confirmAbandon, setConfirmAbandon] = useState(false)
  const [sealing, setSealing] = useState(false)

  const niveauValidation = (localStorage.getItem('validation-niveau') as NiveauValidation) ?? 'souple'
  const estDecouverte = !!sessionStorage.getItem('decouverte')

  const casesTraitees  = useRef(new Set<number>(b ? Array.from({ length: b.caseIndex }, (_, i) => i) : []))
  const sauvegardeFaite = useRef(false)
  const fallback        = useRef(makeFallbackPicker())
  const timerRef        = useRef<ReturnType<typeof setInterval> | null>(null)
  const revealTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null)
  const iaAvancePendingRef = useRef<(() => void) | null>(null)
  const caseIndexSoumis = useRef(-1)
  // Réensemencé depuis le brouillon : sans cela, après une reprise l'IA
  // pourrait reproduire mot pour mot un fragment déjà présent dans le poème.
  const textesUtilises  = useRef(new Set<string>(b?.cases.map(c => normaliserCle(c.texte)) ?? []))
  const textesSession   = useRef(new Set<string>(safeParse<string[]>(sessionStorage.getItem('textes-session'), [])))
  // Mots produits par l'IA lors des parties récentes (persistés), pour éviter que
  // la même imagerie (« boue », « pierre », « chaux »…) ne revienne d'une partie à l'autre.
  const motsIaRecents   = useRef<string[]>(safeParse<string[]>(localStorage.getItem('mots-ia-recents'), []))
  const MOTS_IA_MAX = 140
  function memoriserMotsIa(texte: string) {
    const mots = (texte.toLowerCase().match(/[a-zà-ÿ]+/gi) ?? []).filter(m => m.length > 2)
    const debut = texte.trim().toLowerCase().match(/^(or|si|en|et|ni)\b/)
    if (debut) mots.unshift(debut[0])
    if (!mots.length) return
    const fusion = [...motsIaRecents.current, ...mots]
    motsIaRecents.current = fusion.slice(-MOTS_IA_MAX)
    localStorage.setItem('mots-ia-recents', JSON.stringify(motsIaRecents.current))
  }

  const { start: ambianceStart, stop: ambianceStop, toggleMute, muted } = useAmbiance()
  const { jouer } = useSound()
  const clavierOuvert = useClavierOuvert()
  const seance = useReve()
  const reduit = useMemo(() =>
    typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, [])
  const { etape: tutEtape, actif: tutActif, avancer: tutAvancer, terminer: tutTerminer } = useTutoriel()

  // ─── Dérivés ───────────────────────────────────────────────────────────────

  const participantActuel: Participant | undefined = participants[caseIndex]
  // Ce qui vient après la voix — le bouton le dit. « Écrire la suite »
  // devant une seconde voix promettait au joueur une case qui n'était pas
  // la sienne : la Découverte en enchaîne deux.
  const apresLaVoix = caseIndex + 1 >= total
    ? tr('Dévoiler le poème', 'Reveal the poem')
    : participants[caseIndex + 1]?.type === 'ia'
      ? tr('La voix suivante', 'The next voice')
      : tr('Écrire la suite', 'Write what follows')
  const defActuelle: DefinitionCase | undefined    = caseDefs[caseIndex]
  const modeHypnotique = config.mode === 'hypnotique'
  const multiJoueurs   = config.joueursHumains > 1
  const contexteVisible = participantActuel?.type === 'humain'
    ? getContexteVisible(cases, config.visibilite)
    : null

  // ─── Tutoriel ─────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!tutActif) return
    // T_JEU_IA n'est PAS auto-avancé ici : le joueur doit taper "Compris"
    // pour avoir le temps de lire le panneau.
    if (tutEtape === T_JEU_1 && caseIndex === 1) tutAvancer()
    if (tutEtape === T_JEU_2 && caseIndex >= total) tutAvancer()
  }, [caseIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Fonctions utilitaires ─────────────────────────────────────────────────

  function choisirSansDuplique(texte: string, type: string, voiceId?: string): { texte: string; remplace: boolean; reserveDe?: string } {
    const key = normaliserCle(texte)
    // Le remplacement ne s'applique qu'aux doublons de la PARTIE EN COURS.
    // Vérifier aussi les parties précédentes (textesSession) rejetait des
    // réponses authentiques de l'IA et affichait RÉSERVE à tort — la
    // diversité entre parties est déjà assurée en amont par la liste
    // « eviter » (mots-ia-recents) envoyée à l'API.
    let final: string
    // remplace = true quand on a dû puiser dans la réserve (FALLBACKS) car le texte
    // était vide (échec API) ou déjà employé dans la partie.
    let remplace: boolean
    // La voix dont la réserve a fourni le fragment — absente quand c'est le
    // stock commun qui a parlé, pour que l'étiquette ne mente pas.
    let reserveDe: string | undefined
    if (texte && !textesUtilises.current.has(key)) {
      final = texte
      remplace = false
    } else {
      // La réserve, elle, évite aussi les mots des parties précédentes.
      // Celle de LA VOIX d'abord : hors ligne, toutes les cases d'une partie
      // y tombent, et le stock commun en faisait une partie générique sous
      // quarante-six noms. Le commun ne sert plus que quand la voix n'a rien.
      const totalUsed = new Set([...textesUtilises.current, ...textesSession.current])
      const propre = puiserReserve(voiceId, type, langueActuelle(), totalUsed, normaliserCle)
        ?? puiserReserve(voiceId, type, langueActuelle(), textesUtilises.current, normaliserCle)
      final = propre ?? pickUnused(type, totalUsed)
      reserveDe = propre ? voiceId : undefined
      remplace = true
    }
    const finalKey = normaliserCle(final)
    textesUtilises.current.add(finalKey)
    textesSession.current.add(finalKey)
    sessionStorage.setItem('textes-session', JSON.stringify([...textesSession.current]))
    return { texte: final, remplace, reserveDe }
  }

  function sauvegarderBrouillon(newCases: Case[], newIndex: number) {
    localStorage.setItem('brouillon-actuel', JSON.stringify({ poemeId, config, cases: newCases, caseIndex: newIndex, voixParSlot, total }))
  }

  // ─── Effects ───────────────────────────────────────────────────────────────

  useEffect(() => {
    ambianceStart()
    return () => ambianceStop()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!muted) ambianceStart()
  }, [muted, ambianceStart])

  // ── Le passage, et ce qu'il devient quand on joue seul ──
  //
  // L'écran « Joueur 1. — C'EST PARTI → » s'intercalait avant CHAQUE acte,
  // même à une seule main : quatre tapes inutiles par partie, et la fiction
  // du « passe l'appareil » n'a plus d'objet quand il n'y a personne à qui
  // le passer.
  //
  // En solo, le rideau reste — la respiration entre les actes fait partie du
  // rythme — mais il se lève de lui-même. À plusieurs, il attend toujours le
  // geste : c'est lui qui garantit qu'on ne voit pas la case du voisin.
  // Avant l'affichage : sinon la case de la main suivante se voit une image
  // avant l'écran de passage.
  useLayoutEffect(() => {
    if (participantActuel?.type !== 'humain') return
    setAttendPassage(true)
    if (multiJoueurs) return
    const t = setTimeout(() => setAttendPassage(false), RIDEAU_SOLO)
    return () => clearTimeout(t)
  }, [caseIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setPassagePret(false)
    if (!attendPassage || !multiJoueurs) return
    // Sous mouvement réduit, le rabat ne se joue pas : aucun appui à avaler,
    // le bouton paraît et se presse tout de suite.
    const t = setTimeout(() => setPassagePret(true), reduit ? 0 : APPARITION_PASSAGE * 1000)
    return () => clearTimeout(t)
  }, [attendPassage, caseIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  // Tour IA
  useEffect(() => {
    if (!defActuelle || participantActuel?.type !== 'ia') return
    if (casesTraitees.current.has(caseIndex)) return
    casesTraitees.current.add(caseIndex)

    setIaChargement(true)
    setIaTexteRevele(null)
    jouer('ia')

    const def = defActuelle
    const idx = caseIndex
    const seqPos = caseIndex % seq.length
    const voiceId = voixParSlot[seqPos]
    const slotNum = iaSlotNums[seqPos]

    const finaliser = (brut: string, sourceServeur: 'ia' | 'fallback', voixNom?: string) => {
      // Le serveur, quand il échoue, rend un mot de SON stock commun — le
      // même que celui qu'on quitte ici. On le remplace par la réserve de la
      // voix, comme hors ligne : une réponse de secours n'a pas à être plus
      // générique selon l'endroit où l'échec s'est produit.
      const { texte, remplace, reserveDe } = choisirSansDuplique(sourceServeur === 'fallback' ? '' : brut, def.type, voiceId)
      // Fallback si le serveur a renvoyé un mot de réserve OU si on a remplacé un doublon localement
      const estFallback = sourceServeur === 'fallback' || remplace
      memoriserMotsIa(texte)
      setIaChargement(false)
      setIaTexteRevele(texte)
      setIaFallbackRevele(estFallback)
      setIaReserveDe(estFallback ? reserveDe : undefined)
      // En partie découverte OU pendant le coach tutoriel T_JEU_IA :
      // le passage est toujours manuel — jamais de timer auto.
      if (estDecouverte || (tutActif && tutEtape === T_JEU_IA)) {
        setIaAttendValidation(true)
        iaAvancePendingRef.current = () => {
          avancer(idx, def, texte, slotNum, estFallback, voixNom, reserveDe)
          setIaTexteRevele(null)
          setIaFallbackRevele(false)
          setIaAttendValidation(false)
        }
      } else {
        // Partie normale : la pause de révélation reste, mais elle n'est plus
        // subie — un tap l'abrège. Le tap ne dévoile rien de plus (le fragment
        // de la voix reste scellé), il ne fait que passer à la suite.
        const poursuivre = () => {
          avancer(idx, def, texte, slotNum, estFallback, voixNom, reserveDe)
          setIaTexteRevele(null)
          setIaFallbackRevele(false)
        }
        iaAvancePendingRef.current = poursuivre
        revealTimerRef.current = setTimeout(() => {
          iaAvancePendingRef.current = null
          poursuivre()
        }, 2600)
      }
    }

    // Hors ligne : la réserve locale est instantanée — inutile d'imposer les
    // 12 s d'expiration de l'appel réseau pour arriver au même fragment.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      finaliser('', 'fallback')
      return
    }

    const contexteIA = getContexteVisible(cases, config.visibilite) ?? undefined
    // Anti-répétition : mots déjà employés dans la partie (>2 lettres) + mots produits
    // par l'IA lors des parties récentes, pour que chaque partie diverge vraiment et que
    // la même imagerie ne revienne pas trois fois de suite. Vocabulaire libre par ailleurs.
    // Conjonctions courtes (≤2 lettres) : échappent au filtre habituel > 2 chars.
    // On extrait explicitement celles utilisées en tête de vers pour les bannir.
    const CONJ_COURTES = new Set(['or', 'si', 'en', 'et', 'ni'])
    const conjCourtesUsees = cases
      .filter(c => c.texte)
      .flatMap(c => {
        const m = c.texte.trim().toLowerCase().match(/^[a-zà-ÿ]+/)
        return m && CONJ_COURTES.has(m[0]) ? [m[0]] : []
      })
    const motsPartie = [
      ...cases
        .filter(c => c.texte)
        .flatMap(c => c.texte.toLowerCase().match(/[a-zà-ÿ]+/gi) ?? [])
        .filter(m => m.length > 2),
      ...conjCourtesUsees,
    ]
    // Les mots les plus récents d'abord (le serveur tronque la liste) : on garantit
    // ainsi que l'imagerie de la partie précédente est bien interdite.
    const eviterIA = [...motsPartie, ...[...motsIaRecents.current].reverse()]
    const consigneIA = def.type === 'libre' ? ouvertureAleatoire(def.consigne) : def.consigne
    // Le déterminant d'un groupe nominal se tire dans l'idiolecte de la voix :
    // la contrainte serveur est la même pour les 46, et rendait partout « le ».
    // Le nom nu est écarté ici : les grilles du cadavre écrit placent leurs
    // groupes nominaux en sujet comme en complément, et rien dans la case ne
    // dit lequel. « froisse vibrure » n'est pas une ellipse, c'est une faute.
    const determinant = TYPES_A_DETERMINANT.has(def.type) && voiceId
      ? tirerStrategie(voiceId, new Set(['ZERO']))
      : undefined
    demanderFragmentIA({ consigne: consigneIA, type: def.type, voiceId, contexte: contexteIA, eviter: eviterIA, ...(determinant ? { determinant } : {}) })
      .then(({ texte, source, voixNom }) => finaliser(texte.trim(), source, voixNom))
      .catch(()  => finaliser('', 'fallback'))
  }, [caseIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  // Nettoyage du timer de révélation IA au démontage
  useEffect(() => () => { if (revealTimerRef.current) clearTimeout(revealTimerRef.current) }, [])

  // Timer hypnotique
  useEffect(() => {
    if (!modeHypnotique || participantActuel?.type !== 'humain' || !defActuelle || attendPassage) {
      setTempsRestant(null)
      return
    }
    setTempsRestant(DUREE_HYPNOTIQUE)
    timerRef.current = setInterval(() => {
      setTempsRestant(prev => (prev !== null && prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [caseIndex, attendPassage]) // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-soumission à expiration
  useEffect(() => {
    if (tempsRestant !== 0) return
    if (timerRef.current) clearInterval(timerRef.current)
    soumettreHypnotique()
  }, [tempsRestant]) // eslint-disable-line react-hooks/exhaustive-deps

  // Sauvegarde et navigation en fin de partie
  useEffect(() => {
    if (cases.length < total) return
    if (sauvegardeFaite.current) return
    sauvegardeFaite.current = true

    const poeme: Poeme = {
      id: poemeId,
      titre: null,
      structureId: config.structureId,
      mode: config.mode,
      visibilite: config.visibilite,
      cases,
      dateCreation: Date.now(),
      dateModification: Date.now(),
    }

    sauvegarderPoeme(poeme)
      .catch(console.error)
      .finally(() => {
        localStorage.removeItem('brouillon-actuel')
        // La partie découverte est finie : les parties suivantes retrouvent
        // l'auto-avance normale des tours IA.
        sessionStorage.removeItem('decouverte')
        // La table voyage avec le poème : c'est elle que « UNE AUTRE, À LA
        // MÊME TABLE » relancera. Pas celle de la Découverte, qui n'est la
        // table de personne.
        navigate('/fin', { state: { poeme, table: estDecouverte ? undefined : config } })
      })
  }, [cases.length]) // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Fonctions de jeu ─────────────────────────────────────────────────────

  function avancer(idx: number, def: DefinitionCase, texte: string, slotNum?: number, isFallback?: boolean, voixNom?: string, reserveDe?: string) {
    const c: Case = {
      numero: idx + 1,
      fonction: def.fonction,
      consigne: def.consigne,
      auteur: 'ia',
      voixSlot: slotNum,
      // Un texte du stock commun signé « l'apiculteur » serait un mensonge :
      // il ne porte aucun nom. Un fragment de la réserve PROPRE de la voix
      // porte le sien, avec `fallback` — les coutures ne le signent pas,
      // elles l'étiquettent « RÉSERVE DE L'APICULTEUR ».
      voixNom: isFallback ? reserveDe : voixNom,
      texte,
      ts: Date.now(),
      fallback: isFallback || undefined,
    }
    setCases(prev => {
      const next = [...prev, c]
      sauvegarderBrouillon(next, idx + 1)
      return next
    })
    setCaseIndex(idx + 1)
    setIaChargement(false)
  }

  function pousserCase(texte: string, joueurNum?: number) {
    if (!defActuelle || caseIndex === caseIndexSoumis.current) return
    caseIndexSoumis.current = caseIndex
    textesUtilises.current.add(normaliserCle(texte))
    // La main se nomme dans les coutures : seule, c'est « toi » — elle
    // signait « joueur 1 » ; à plusieurs, son prénom quand la table le lui a
    // donné, son numéro sinon. `pseudo` et `moi` sont ceux du salon :
    // `attribution` les lit déjà.
    const nom = multiJoueurs ? nomDeMain(config.noms, joueurNum ?? 0) : undefined
    const c: Case = {
      numero: caseIndex + 1,
      fonction: defActuelle.fonction,
      consigne: defActuelle.consigne,
      auteur: 'humain',
      joueurNumero: joueurNum,
      ...(multiJoueurs ? (nom ? { pseudo: nom } : {}) : { moi: true }),
      texte,
      ts: Date.now(),
    }
    const nextIndex = caseIndex + 1
    setCases(prev => {
      const next = [...prev, c]
      sauvegarderBrouillon(next, nextIndex)
      return next
    })
    setInputValue('')
    setErreur(null)
    // Avec le changement de case, et non après lui : la case suivante monte
    // son propre rabat, qui se croirait déjà plié — et, sous mouvement réduit,
    // la déposerait vide.
    setSealing(false)
    setCaseIndex(nextIndex)
  }

  function soumettre() {
    if (!defActuelle || !inputValue.trim()) return
    const v = validerCase(inputValue, defActuelle.type, niveauValidation, false, { consigne: defActuelle.consigne })
    if (!v.valide) { setErreur(v.message ?? 'Texte invalide.'); return }
    ambianceStart()
    jouer('soumettre')
    setSealing(true)
  }

  function vraimentSoumettre() {
    if (!inputValue.trim()) return
    const joueurNum = participantActuel?.type === 'humain' ? participantActuel.num : undefined
    pousserCase(inputValue.trim(), joueurNum)
  }

  function soumettreHypnotique() {
    if (!defActuelle) return
    const texte = inputValue.trim() || fallback.current(defActuelle.type)
    const joueurNum = participantActuel?.type === 'humain' ? participantActuel.num : undefined
    pousserCase(texte, joueurNum)
  }

  function abandonner() {
    jouer('abandon')
    localStorage.removeItem('brouillon-actuel')
    sessionStorage.removeItem('decouverte')
    ambianceStop()
    navigate('/')
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); soumettre() }
  }

  // ─── Rendu ─────────────────────────────────────────────────────────────────

  // La main qui a la parole, nommée quand la table l'a nommée.
  const nomMainActuelle = participantActuel?.type === 'humain' && multiJoueurs
    ? nomDeMain(config.noms, participantActuel.num)
    : undefined
  const appelMain = participantActuel?.type === 'humain'
    ? nomMainActuelle ?? `${tr('Joueur', 'Player')} ${participantActuel.num}`
    : ''
  const voixActuelle = participantActuel?.type === 'ia' ? voixParSlot[caseIndex % seq.length] : undefined
  const nomVoixActuelle = participantActuel?.type === 'ia'
    ? nomDeVoix(voixActuelle, langueActuelle())
    : ''
  // « elle dépose son fragment » sous « Le cartographe » : le pronom
  // s'accordait au mot « voix », le joueur lisait le nom juste au-dessus.
  const pronomsVoix = pronomsDeVoix(voixActuelle, langueActuelle())
  const rang = tr(`Morceau ${caseIndex + 1} sur ${total}`, `Piece ${caseIndex + 1} of ${total}`)
  const acteParle = `${rang}.`

  /*
    Ce qu'un lecteur d'écran entend quand le tour change.

    Relevé avant : pendant le tour de la voix, le focus tombait sur BODY, et
    ni « Le géologue écrit… » ni « ACTE II / V » n'étaient des zones
    vivantes. Le tour passait en silence ; quand la main revenait, le
    lecteur disait « Ta contribution, zone de texte » et rien d'autre.

    UNE zone, posée en premier enfant de chacun des écrans du jeu : le
    rideau, la voix, la case. Les quatre écrans ont la même racine, donc
    React garde ce nœud d'un écran à l'autre et n'en change que le texte —
    c'est ce changement que le lecteur annonce. Une zone montée avec son
    contenu, elle, se tait le plus souvent : posée dans chaque écran à une
    place différente, elle n'aurait rien dit.
  */
  const annonce = !defActuelle || cases.length >= total
    ? tr('Le poème se referme.', 'The poem is closing.')
    : participantActuel?.type === 'ia'
      ? iaTexteRevele !== null
        ? `${nomVoixActuelle} ${tr('a déposé son morceau.', `has laid down ${pronomsVoix.possessif} part.`)}${iaFallbackRevele ? ` ${libelleReserve(iaReserveDe)}.` : ''}`
        : `${acteParle} ${nomVoixActuelle} ${tr('écrit.', 'writes.')}`
      : attendPassage
        ? multiJoueurs
          ? `${tr('Passe le téléphone à', 'Pass the phone to')} ${appelMain}.`
          : acteParle
        : `${acteParle} ${multiJoueurs ? tr(`À ${appelMain} d'écrire.`, `${appelMain}'s turn to write.`) : tr("À toi d'écrire.", 'Your turn to write.')}`
  const zoneAnnonce = <p className="sr-only" {...zoneVivante}>{annonce}</p>

  const encre = seance?.colorSchema.encre ?? '#0b0a08'
  const papier = seance?.ambiance.bg ?? '#e8602c'
  const nuit = seance ? estDeNuit(seance.ambiance.id) : false
  const tourDeVoix = participantActuel?.type === 'ia' && (iaChargement || iaTexteRevele !== null)
  const passage = attendPassage && participantActuel?.type === 'humain'
  // Chaque écran du tour a son papier : on voit que la feuille a changé de
  // main avant d'avoir lu un mot.
  useCahier(cases.length >= total ? null : passage && multiJoueurs ? 'passage' : tourDeVoix ? 'voix' : null)

  // L'en-tête de tous les écrans du tour : sortir, le son, où l'on en est.
  const entete = (
    <>
      <EnTete
        retour={tr('Abandonner', 'Abandon')}
        libelle={tr('Abandonner la partie', 'Abandon the game')}
        onRetour={() => setConfirmAbandon(true)}
        avance={(caseIndex + 1) / total}
      >
        <button
          type="button" onClick={toggleMute} aria-pressed={!muted} className="entete-retour" style={{ padding: '6px 10px' }}
          aria-label={muted ? tr('Remettre le son', 'Turn sound on') : tr('Couper le son', 'Turn sound off')}
        >
          {muted ? tr('Remettre le son', 'Sound on') : tr('Couper le son', 'Sound off')}
        </button>
        <span aria-hidden>{rang}</span>
      </EnTete>
      {confirmAbandon && (
        <QuestionBande
          libelle={tr('Abandonner la partie', 'Abandon the game')}
          question={tr('Abandonner la partie\u202f? Les morceaux déjà écrits seront perdus.', 'Abandon the game? The parts already written will be lost.')}
          partir={tr('Abandonner', 'Abandon')} rester={tr('Continuer', 'Keep playing')}
          onPartir={abandonner} onRester={() => setConfirmAbandon(false)}
        />
      )}
    </>
  )

  // Le poème est complet : le temps de l'enregistrer, et la fin s'ouvre.
  if (!defActuelle || cases.length >= total) {
    return (
      <PageTransition className="page-carnet flex flex-col justify-center min-h-dvh">
        {zoneAnnonce}
        <p className="titre-page" aria-hidden style={{ fontSize: corpsDuTitre(tr('Le poème se referme', 'The poem is closing'), 74) }}>
          {tr('Le poème se referme', 'The poem is closing')}
        </p>
      </PageTransition>
    )
  }

  // ── Le passage : la feuille change de main ─────────────────────────────────
  if (passage) {
    return (
      <PageTransition key="passage" className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
        {zoneAnnonce}
        {entete}
        <div aria-hidden style={{ position: 'relative', zIndex: 0, flex: '1 1 0', minHeight: 320 }}>
          {multiJoueurs ? (
            <AppelDeMain nom={appelMain} />
          ) : (
            // Seul : rien à toucher. Le chiffre se lit, et le morceau s'ouvre.
            <motion.p
              initial={reduit ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              style={{ ...mono, margin: 0, position: 'absolute', inset: '0 0 0 -6px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}
            >
              <span style={{ display: 'block', fontFamily: "'Bodoni Moda', serif", fontWeight: 900, fontSize: 'min(74px, 19vw)', letterSpacing: '-0.045em', lineHeight: 0.9, marginLeft: 6 }}>{tr('À toi', 'Your turn')}</span>
              <span style={{ display: 'block', fontSize: 'min(400px, 102vw, 50dvh)', lineHeight: 1, letterSpacing: '-0.04em', margin: '-0.02em 0 0.01em' }}>{caseIndex + 1}</span>
              <span style={{ display: 'block', fontSize: 'min(38px, 10vw)', lineHeight: 1, marginLeft: 6 }}>{tr(`sur ${total}`, `of ${total}`)}</span>
            </motion.p>
          )}
        </div>
        {multiJoueurs && (
          <motion.div
            initial={reduit ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduit ? 0 : APPARITION_PASSAGE }}
            // Sans prise tant qu'il n'est pas paru : le toucher passe à la
            // page, qui n'en fait rien.
            style={{ position: 'sticky', bottom: 0, zIndex: 12, pointerEvents: passagePret ? undefined : 'none' }}
          >
            <BarreAction style={{ position: 'relative' }}>
              <Action onClick={() => { if (passagePret) setAttendPassage(false) }}>{tr('C’est moi', 'It’s me')}</Action>
            </BarreAction>
          </motion.div>
        )}
      </PageTransition>
    )
  }

  const consigne = consigneAffichee(defActuelle.consigne, defActuelle.type)
  const hintQuestion = defActuelle.type === 'proposition' && inputValue.length > 0 && !inputValue.includes('?')
  // Ce que la bande laissera dépasser une fois rabattue — lu au moment même
  // du rabat, sur le texte qu'on scelle.
  const resteScelle = sealing ? resteDuPli(inputValue, config.visibilite) : null

  // ── Le tour d'une voix ─────────────────────────────────────────────────────
  if (tourDeVoix) {
    // Abrège la pause de révélation (jamais l'attente réseau, ni le passage
    // manuel de la découverte, qui a son propre bouton).
    const tapAbrege = !iaAttendValidation && iaTexteRevele !== null && !!iaAvancePendingRef.current
    const abreger = () => {
      if (!iaAvancePendingRef.current) return
      if (revealTimerRef.current) { clearTimeout(revealTimerRef.current); revealTimerRef.current = null }
      const poursuivre = iaAvancePendingRef.current
      iaAvancePendingRef.current = null
      poursuivre()
    }
    const guide = tutActif && tutEtape === T_JEU_IA
    return (
      <PageTransition key={`voix-${caseIndex}`} className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
        {zoneAnnonce}
        {entete}
        <div
          style={{ position: 'relative', flex: '1 1 0', minHeight: 420, display: 'flex', flexDirection: 'column', cursor: tapAbrege ? 'pointer' : 'default' }}
          onClick={tapAbrege ? abreger : undefined}
        >
          {/* La voix se nomme pendant qu'elle écrit : c'est ici qu'on apprend
              à reconnaître le fossoyeur ou l'apiculteur. Le focus s'y pose
              dès l'attente — jusqu'à douze secondes sans autre commande. */}
          <h1
            className="titre-page"
            ref={el => {
              if (el && (!document.activeElement || document.activeElement === document.body)) el.focus({ preventScroll: true })
            }}
            tabIndex={-1}
            style={{ fontSize: corpsDuTitre(nomVoixActuelle, 84), outline: 'none', position: 'relative', zIndex: 1 }}
          >
            {nomVoixActuelle}
          </h1>
          <p aria-hidden style={{ ...mono, fontSize: 'min(46px, 12vw)', lineHeight: 1, margin: '18px 0 0', position: 'relative', zIndex: 1 }}>
            {iaChargement ? <>{tr('écrit', 'writes')}<span className="points-attente" /></> : tr('a écrit', 'has written')}
          </p>
          <motion.img
            aria-hidden src={gravure('corps-scarabee')} alt="" draggable={false}
            initial={reduit ? false : { x: 70, y: -26, opacity: 0, rotate: -8 }}
            animate={{ x: 0, y: 0, opacity: 1, rotate: -12 }}
            transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ position: 'absolute', right: -18, top: 'min(190px, 27dvh)', width: 'min(290px, 74vw, 38dvh)', maxWidth: 'none' }}
          />
          <div style={{ marginTop: 'auto', position: 'relative', zIndex: 1, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, minHeight: 96, paddingBottom: 6 }}>
            <div>
              <p aria-hidden style={{ ...phrase, fontSize: 21, lineHeight: 1.22, margin: 0, width: '6.4em' }}>
                {tr('Son morceau restera sous le pli.', 'Its piece will stay under the fold.')}
              </p>
              {!iaChargement && iaFallbackRevele && (
                <p style={{ ...mono, fontSize: 15.5, lineHeight: 1.1, margin: '8px 0 0' }}>{libelleReserve(iaReserveDe)}</p>
              )}
            </div>
            {tapAbrege && (
              <button
                type="button"
                autoFocus
                onClick={e => { e.stopPropagation(); abreger() }}
                style={{ ...mono, fontSize: 21, lineHeight: 1.1, minHeight: 48, padding: '6px 14px 8px', background: encre, color: papier, border: 'none', boxShadow: `0 0 0 5px ${papier}`, cursor: 'pointer' }}
              >
                {tr('Continuer', 'Continue')}
              </button>
            )}
          </div>
        </div>

        {/* À la Découverte, c'est le joueur qui tourne la page. */}
        {iaAttendValidation && !guide && (
          <BarreAction>
            <Action
              corps={44}
              onClick={() => {
                iaAvancePendingRef.current?.()
                iaAvancePendingRef.current = null
              }}
            >
              {apresLaVoix}
            </Action>
          </BarreAction>
        )}
        <TutorielCoach
          visible={guide}
          etape={T_JEU_IA} total={TUTORIEL_TOTAL}
          titre={tr('La voix écrit en secret', 'The voice writes in secret')}
          corps={tr("Son morceau restera caché jusqu'à la fin : c'est la règle du cadavre exquis.", 'Its piece stays hidden until the end: that’s the rule of the exquisite corpse.')}
          onCompris={() => {
            tutAvancer()
            iaAvancePendingRef.current?.()
            iaAvancePendingRef.current = null
          }}
          labelCompris={apresLaVoix}
          onPasser={tutTerminer}
        />
      </PageTransition>
    )
  }

  // ── La main écrit ──────────────────────────────────────────────────────────
  const serre = clavierOuvert || tutActif
  const dernier = caseIndex + 1 >= total
  const secret = config.visibilite === 'aveugle' || dernier
    ? tr('Personne ne voit ce que tu écris', 'No one sees what you write')
    : config.visibilite === 'dernier-mot'
      ? tr('Seul ton dernier mot dépassera du pli', 'Only your last word will show')
      : tr('La main suivante lira ce morceau', 'The next hand will read this part')
  return (
    <PageTransition key="ecrire" className="tour-ecrit page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
      {zoneAnnonce}
      {entete}
      <motion.div
        key={caseIndex}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col flex-1"
      >
        {/* La feuille est le corps du cadavre : la tête dépasse, les jambes
            aussi. En haut les bandes rabattues, une par morceau écrit ; sur
            la dernière, ce qu'elle laisse voir ; dessous, la case, qui se
            rabat à son tour. */}
        {seance && <TeteDuFeuillet tete={seance.cadavre.tete} cachee={serre} />}
        <div style={{ margin: '0 -4px', color: 'var(--reve-ink)' }}>
          <Feuillet
            plis={cases.length}
            serre={clavierOuvert}
            levre={contexteVisible ? (
              <LevreDuPli id="jeu-echo" texte={contexteVisible} visibilite={config.visibilite} serre={clavierOuvert} />
            ) : null}
          >
            <Rabat
              plie={sealing}
              reste={resteScelle ? <EchoDuPli texte={resteScelle} visibilite={config.visibilite} /> : null}
              onRabattu={vraimentSoumettre}
            >
              <Bande>
                {modeHypnotique && tempsRestant !== null && (
                  <span
                    role="timer"
                    aria-label={tr(`${tempsRestant} secondes`, `${tempsRestant} seconds`)}
                    style={{ ...mono, position: 'absolute', right: 16, top: 12, fontSize: tempsRestant <= 5 ? 66 : 46, lineHeight: 0.9, transition: 'font-size 0.2s' }}
                  >
                    {tempsRestant}
                  </span>
                )}
                {/* Le rang, dit pour l'oreille : le champ le cite en description. */}
                <span id="jeu-acte" className="sr-only">{acteParle}</span>
                <h1 id="jeu-consigne" className="titre-page" style={{ margin: `0 0 ${clavierOuvert ? 7 : 12}px -0.045em`, fontSize: corpsDuTitre(consigne.titre, clavierOuvert ? 40 : 58, { part: modeHypnotique ? 0.7 : 0.9, ligne: true }) }}>
                  {consigne.titre}
                </h1>
                {/* Clavier ouvert, le refus prend la place des exemples : ajouté
                    sous le champ, il poussait « Plier » derrière les touches. */}
                {serre && erreur ? (
                  <p id="jeu-exemple" role="alert" style={{ ...mono, fontSize: 16.5, lineHeight: 1.15, minHeight: 20, margin: 0 }}>{erreur}</p>
                ) : consigne.exemples && (
                  <p id="jeu-exemple" className="consigne-detail" style={{ ...phrase, lineHeight: 1.25, margin: 0, opacity: 0.74 }}>
                    <span className="sr-only">{tr('par exemple :', 'for example:')} </span>{consigne.exemples}
                  </p>
                )}
                <textarea
                  ref={el => {
                    // Le champ grandit avec ce qu'on écrit : jamais de
                    // défilement dans une case de trois lignes.
                    if (!el) return
                    el.style.height = 'auto'
                    el.style.height = `${el.scrollHeight + 2}px`
                  }}
                  className="champ-carnet"
                  style={{
                    display: 'block', marginTop: serre ? 6 : 'clamp(8px, 5dvh, 46px)', minHeight: 62, overflow: 'hidden',
                    fontSize: corpsDuChamp(inputValue), ['--caret' as string]: nuit ? encre : papier,
                  }}
                  value={inputValue}
                  readOnly={sealing}
                  onChange={(e) => { setInputValue(e.target.value); setErreur(null) }}
                  onKeyDown={handleKeyDown}
                  placeholder={tr('Écris ici', 'Write here')}
                  aria-label={tr('Ta contribution', 'Your contribution')}
                  // La consigne, et ce qu'on voit de la main d'avant, sont
                  // lus avec le champ : une main aveugle sait ce qu'on lui
                  // demande.
                  aria-describedby={['jeu-acte', ...(contexteVisible ? ['jeu-echo'] : []), 'jeu-consigne', ...(consigne.exemples ? ['jeu-exemple'] : [])].join(' ')}
                  {...CLAVIER_FRAGMENT}
                  autoFocus
                  rows={1}
                />
                {serre && erreur ? null : erreur ? (
                  <p role="alert" style={{ ...mono, fontSize: 16.5, lineHeight: 1.15, margin: '12px 0 0' }}>{erreur}</p>
                ) : (
                  <p className={hintQuestion ? undefined : 'cede-au-clavier'} style={{ ...mono, fontSize: 15.5, lineHeight: 1.15, margin: serre ? '12px 0 0' : 'clamp(12px, 3.4dvh, 32px) 0 0', opacity: 0.74 }}>
                    {hintQuestion ? tr('Une question finit par un point d’interrogation', 'A question ends with a question mark') : secret}
                  </p>
                )}
              </Bande>
            </Rabat>
          </Feuillet>
        </div>
        {/* Clavier ouvert, les jambes se retirent : l'action remonte. */}
        {seance && !serre ? <JambesDuFeuillet jambes={seance.cadavre.jambes} /> : <div style={{ height: clavierOuvert ? 6 : 14 }} />}
        <BarreAction style={clavierOuvert ? { marginTop: 0 } : undefined}>
          <Action
            onClick={soumettre}
            disabled={!inputValue.trim() || sealing}
            note={dernier ? tr('et ouvrir la feuille', 'and open the sheet') : tr('et passer la feuille', 'and pass the sheet')}
          >
            {tr('Plier', 'Fold')}
          </Action>
        </BarreAction>
      </motion.div>
      <TutorielCoach
        visible={tutActif && tutEtape === T_JEU_1}
        etape={T_JEU_1} total={TUTORIEL_TOTAL}
        titre={tr("À toi d'écrire", 'Your turn to write')}
        corps={tr('Écris ce qui te passe par la tête, puis plie. Personne ne le verra avant la fin.', 'Write whatever crosses your mind, then fold. No one will see it before the end.')}
        onPasser={tutTerminer}
      />
      {/* Le guide de la voix, si le jeu a avancé avant qu'on l'ait lu. */}
      <TutorielCoach
        visible={tutActif && tutEtape === T_JEU_IA && participantActuel?.type === 'humain'}
        etape={T_JEU_IA} total={TUTORIEL_TOTAL}
        titre={tr('La voix a écrit en secret', 'The voice wrote in secret')}
        corps={tr("Son morceau est sous le pli. À toi d'écrire le dernier, à l'aveugle, comme elle.", 'Its piece is under the fold. Now write the last one, blind, just like the voice.')}
        onCompris={tutAvancer}
        onPasser={tutTerminer}
      />
      <TutorielCoach
        visible={tutActif && tutEtape === T_JEU_2}
        etape={T_JEU_2} total={TUTORIEL_TOTAL}
        titre={tr('Le dernier morceau', 'The last part')}
        corps={tr('Tu ignores ce que la voix a écrit. La surprise vient de là.', 'You don’t know what the voice wrote. That’s where the surprise comes from.')}
        onPasser={tutTerminer}
      />
    </PageTransition>
  )
}
