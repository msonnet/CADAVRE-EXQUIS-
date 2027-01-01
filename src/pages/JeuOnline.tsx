import { Bande, Feuillet, TeteDuFeuillet, JambesDuFeuillet } from '../components/Papier'
import { Action, BarreAction, EnTete } from '../components/Interface'
import AttenteReseau from '../components/AttenteReseau'
import OuvertureDeBande from '../components/OuvertureDeBande'
import { consigneAffichee, corpsDuChamp } from '../lib/consigneAffichee'
import { corpsDuTitre } from '../lib/titre'
import BandeauReseau from '../components/BandeauReseau'
import React, { useState, useEffect, useCallback, useRef } from 'react'
import { partieTerminee } from '../lib/tablee'
import { useNavigate, useParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import OnlineDrawingCanvas from '../components/OnlineDrawingCanvas'
import { cadavreDuPoeme, estDeNuit, gravure, useReve } from '../reve'
import { useAuth } from '../hooks/useAuth'
import { useSound } from '../hooks/useSound'
import { useClavierOuvert } from '../hooks/useClavierOuvert'
import { supabase } from '../lib/supabase'
import { getStructure, nombreCasesEffectif } from '../structures'
import { mono, phrase } from '../lib/typo'
import { CLAVIER_FRAGMENT } from '../lib/clavier'
import { api } from '../lib/apiBase'
import { tr } from '../i18n'
import { signalDeTour, partieDuSalon } from '../lib/salonEnLigne'
import { ouvrirPartieIA, jetonOuIdentite, nouvellePartieId, type Refus } from '../lib/acces'
import { inconvenant } from '../lib/convenance'
import { validerCase, type NiveauValidation } from '../utils/validation'
import MiniCoach from '../components/MiniCoach'
import MurAbonnement from '../components/MurAbonnement'

// ── Types ─────────────────────────────────────────────────────────────────────

type Room = { code: string; host_id: string | null; mode: string; structure_id: string; nb_joueurs: number; status: string; turn_seconds: number | null; started_at: string | null; nb_cases: number | null; langue?: string | null; is_public?: boolean | null }
type RoomPlayer = { id: string; player_id: string; pseudo: string; avatar_url: string | null; order_index: number | null; joined_at: string | null }
type Contribution = { case_index: number; texte: string; player_id: string }

// ── Claude IA helper ──────────────────────────────────────────────────────────

// La partie a été réglée (`ouvrirPartieIA`) : on présente son reçu et son
// jeton. Sans les deux, le serveur refusait chaque appel et le bouton ne
// faisait rien en production.
async function callClaude(consigne: string, type: string, langue: 'fr' | 'en', partieId: string): Promise<{ texte: string; voixNom: string | null }> {
  try {
    const jeton = await jetonOuIdentite()
    const r = await fetch(api('/api/claude'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
      body: JSON.stringify({ consigne, type, langue, partieId }),
    })
    if (!r.ok) return { texte: '', voixNom: null }
    const { texte, voixNom } = await r.json()
    return { texte: texte ?? '', voixNom: voixNom ?? null }
  } catch { return { texte: '', voixNom: null } }
}

/** Un fragment de salon public se lit chez des inconnus : le même filtre que le poème du jour. */
const FRAGMENT_REFUSE = () => tr('Ce morceau ne peut pas être scellé : des inconnus le liront. Choisis d’autres mots.', 'This piece can’t be sealed: strangers will read it. Choose other words.')

// ── JeuOnline ─────────────────────────────────────────────────────────────────

export default function JeuOnline() {
  const { code } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const seance = useReve()
  const nuit = seance ? estDeNuit(seance.ambiance.id) : false
  const calme = useReducedMotion()

  const { user, loading: authLoading } = useAuth()
  const { jouer } = useSound()
  const etaitMonTourRef = useRef<boolean | null>(null)
  const [partieChargee, setPartieChargee] = useState(false)
  const [refusIA, setRefusIA] = useState<Refus | null>(null)

  const [room, setRoom] = useState<Room | null>(null)
  const [players, setPlayers] = useState<RoomPlayer[]>([])
  const [contributions, setContributions] = useState<Contribution[]>([])
  const [myPlayer, setMyPlayer] = useState<RoomPlayer | null>(null)
  const [input, setInput] = useState('')
  const serre = useClavierOuvert()
  const [submitting, setSubmitting] = useState(false)
  const [iaLoading, setIaLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [showIntro, setShowIntro] = useState(false)
  const introTriggeredRef = useRef(false)
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'connecting' | 'disconnected'>('connecting')
  const [reconnectTick, setReconnectTick] = useState(0)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const [tick, setTick] = useState(0)
  const autoSubmittedRef = useRef(false)
  const turnStartedAtRef = useRef<number>(Date.now())
  const inputRef = useRef<string>('')
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [showLastWord, setShowLastWord] = useState(false)
  const [iaVoixNom, setIaVoixNom] = useState<string | null>(null)

  const isSpectator = !!room && !!user && !!players.length && !myPlayer

  // Stable ordering (joined_at tiebreak so all clients agree)
  const orderedPlayers = [...players].sort((a, b) => {
    const ao = a.order_index, bo = b.order_index
    if (ao != null && bo != null && ao !== bo) return ao - bo
    const aj = a.joined_at ?? '', bj = b.joined_at ?? ''
    if (aj !== bj) return aj < bj ? -1 : 1
    return a.player_id < b.player_id ? -1 : 1
  })
  const myIndex = user ? orderedPlayers.findIndex(p => p.player_id === user.id) : -1
  const myEffectiveIndex = myIndex >= 0 ? myIndex : null

  // La partie se joue dans la langue du salon (fixée par son créateur),
  // pas dans celle de chaque client — consignes, libellés et IA la suivent.
  const langueRoom: 'fr' | 'en' = room?.langue === 'en' ? 'en' : 'fr'

  // Turn state
  const structure = room ? getStructure(room.structure_id, langueRoom) : null
  const nbTotal = !room ? 0
    : room.mode === 'dessin' ? (room.nb_cases ?? room.nb_joueurs ?? players.length)
    : (room.nb_cases ?? (structure ? nombreCasesEffectif(structure) : 0))
  const currentCase = contributions.length
  const whoseTurnIdx = orderedPlayers.length > 0 ? currentCase % orderedPlayers.length : 0
  const currentTurnPlayer = orderedPlayers[whoseTurnIdx] ?? null

  // Écrit: round-robin, reset submitted when it's my turn again
  const isMyTurnEcrit = room?.mode === 'ecrit' && !submitted
    && myEffectiveIndex !== null && orderedPlayers.length > 0
    && myEffectiveIndex === whoseTurnIdx && currentCase < nbTotal

  // Dessin: turn-by-turn. Only play when it's MY position in the sequence
  const isMyTurnDessin = room?.mode === 'dessin' && !submitted
    && myEffectiveIndex !== null
    && myEffectiveIndex === whoseTurnIdx
    && currentCase < nbTotal

  const caseDef = isMyTurnEcrit && structure && currentCase < structure.cases.length
    ? structure.cases[currentCase] : null

  const prevFragment = contributions.find(c2 => c2.case_index === currentCase - 1)
  const prevLastWord = prevFragment && !prevFragment.texte.startsWith('data:')
    ? prevFragment.texte.trim().split(/\s+/).pop() ?? '' : ''

  // Raccord for drawing: data URL of the previous band (not player index — correct across multiple rounds)
  const raccordRaw = room?.mode === 'dessin' && currentCase > 0
    ? (contributions.find(c2 => c2.case_index === currentCase - 1)?.texte ?? null)
    : null
  const raccordDataUrl = raccordRaw
    ? raccordRaw.startsWith('data:')
      ? raccordRaw
      : (() => { try { return (JSON.parse(raccordRaw) as { imageDataUrl: string }).imageDataUrl } catch { return raccordRaw } })()
    : null

  const loadGame = useCallback(async () => {
    if (!code || !user) return
    const { data: r } = await supabase.from('rooms').select('*').eq('code', code).single()
    if (!r) { navigate('/online'); return }
    if (r.status === 'finished') { navigate(`/fin-online/${code}`); return }
    setRoom(r)
    const { data: ps } = await supabase.from('room_players').select('*').eq('room_code', code).order('joined_at')
    const pList = (ps ?? []) as RoomPlayer[]
    setPlayers(pList)
    const me = pList.find(p => p.player_id === user.id)
    setMyPlayer(me ?? null)
    const { data: cs } = await supabase.from('contributions').select('case_index,texte,player_id').eq('room_code', code).order('case_index')
    const cList = (cs ?? []) as Contribution[]
    setContributions(cList)

    const ordered = [...pList].sort((a, b) => {
      const ao = a.order_index, bo = b.order_index
      if (ao != null && bo != null && ao !== bo) return ao - bo
      const aj = a.joined_at ?? '', bj = b.joined_at ?? ''
      if (aj !== bj) return aj < bj ? -1 : 1
      return a.player_id < b.player_id ? -1 : 1
    })
    const myIdx2 = ordered.findIndex(p => p.player_id === user.id)

    if (r.mode === 'dessin') {
      const mine = cList.find(c2 => c2.player_id === user.id)
      if (mine) { setSubmitted(true) }
    } else {
      if (myIdx2 >= 0 && pList.length > 0) {
        const roundStart = Math.floor(cList.length / pList.length) * pList.length
        const myExpectedCase = roundStart + myIdx2
        const alreadyDone = cList.some(c2 => c2.case_index === myExpectedCase && c2.player_id === user.id)
        if (alreadyDone) {
          setSubmitted(true)
        }
      }
    }
    // Dans la même tâche que les lectures ci-dessus : React les rend ensemble.
    setPartieChargee(true)
  }, [code, user, navigate])

  useEffect(() => {
    if (!authLoading && !user) { navigate('/online'); return }
    if (!authLoading && user) loadGame()
  }, [authLoading, user, loadGame])

  useEffect(() => {
    if (!code) return
    setConnectionStatus('connecting')
    const channel = supabase.channel(`jeu-online-${code}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'contributions', filter: `room_code=eq.${code}` },
        (payload) => {
          const newC = payload.new as Contribution
          setContributions(prev => prev.find(x => x.case_index === newC.case_index) ? prev : [...prev, newC].sort((a, b) => a.case_index - b.case_index))
        })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `code=eq.${code}` },
        (payload) => { const r = payload.new as Room; setRoom(prev => prev ? { ...prev, ...r } : r); if (r.status === 'finished') navigate(`/fin-online/${code}`) })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'room_players', filter: `room_code=eq.${code}` },
        () => {
          // A player left — refresh player list and attempt host failover if needed
          loadGame()
        })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') { setConnectionStatus('connected'); loadGame() }
        else if (status === 'CHANNEL_ERROR' || status === 'CLOSED' || status === 'TIMED_OUT') setConnectionStatus('disconnected')
      })
    return () => { if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current); supabase.removeChannel(channel) }
  }, [code, navigate, loadGame, reconnectTick])

  useEffect(() => {
    if (connectionStatus !== 'disconnected') return
    reconnectTimeoutRef.current = setTimeout(() => { setConnectionStatus('connecting'); setReconnectTick(t => t + 1) }, 1500)
    return () => { if (reconnectTimeoutRef.current) { clearTimeout(reconnectTimeoutRef.current); reconnectTimeoutRef.current = null } }
  }, [connectionStatus])

  useEffect(() => {
    if (!code || !user) return
    const id = setInterval(async () => {
      const { data: cs } = await supabase.from('contributions').select('case_index,texte,player_id').eq('room_code', code).order('case_index')
      if (cs) setContributions(cs as Contribution[])
      const { data: r } = await supabase.from('rooms').select('*').eq('code', code).single()
      if (r?.status === 'finished') navigate(`/fin-online/${code}`)
      if (r) {
        setRoom(prev => prev ? { ...prev, ...r } : r)
        // Host failover: if the host is gone, try to claim the role
        if (r.host_id) {
          const { data: ps } = await supabase.from('room_players').select('player_id').eq('room_code', code)
          const playerIds = (ps ?? []).map((p: { player_id: string }) => p.player_id)
          if (!playerIds.includes(r.host_id) && playerIds.length > 0) {
            await supabase.rpc('claim_host', { p_room_code: code })
          }
        }
      }
    }, 3000)
    return () => clearInterval(id)
  }, [code, user, navigate])

  useEffect(() => {
    if (!room) return
    // La garde « au moins une case par joueur » ne vaut qu'au dessin : à
    // l'écrit, une phrase courte à quatre mains ne finissait jamais.
    if (partieTerminee({ mode: room.mode === 'dessin' ? 'dessin' : 'ecrit', cases: nbTotal, posees: contributions.length, joueurs: room.nb_joueurs })) {
      // Any player can try — claim_host handles the race; only the rightful host wins
      if (room.status === 'playing') {
        if (room.host_id === user?.id) {
          supabase.from('rooms').update({ status: 'finished' }).eq('code', code ?? '')
        } else {
          // Attempt host takeover then mark finished (handles host disconnect at game end)
          supabase.rpc('claim_host', { p_room_code: code }).then(({ data: claimed }) => {
            if (claimed) supabase.from('rooms').update({ status: 'finished' }).eq('code', code ?? '')
          })
        }
      }
      navigate(`/fin-online/${code}`)
    }
  }, [contributions.length, room, code, user, nbTotal, navigate])

  useEffect(() => { setShowLastWord(false) }, [currentCase])

  // Show intro overlay when it becomes my turn
  useEffect(() => {
    const isMyTurn = isMyTurnDessin || isMyTurnEcrit
    if (isMyTurn && !introTriggeredRef.current && !submitted) {
      setShowIntro(true)
      introTriggeredRef.current = true
    }
    if (!isMyTurn) introTriggeredRef.current = false
  }, [isMyTurnDessin, isMyTurnEcrit, submitted])

  useEffect(() => {
    if (!submitted || !room || room.mode !== 'ecrit') return
    if (!orderedPlayers.length || myEffectiveIndex === null || !nbTotal) return
    const currCase = contributions.length
    if (currCase >= nbTotal) return
    if (myEffectiveIndex === currCase % orderedPlayers.length) { setSubmitted(false); setInput(''); autoSubmittedRef.current = false }
  }, [contributions.length, submitted, orderedPlayers.length, myEffectiveIndex, room, nbTotal])

  const mergeContribution = useCallback((c2: Contribution) => {
    setContributions(prev => prev.find(x => x.case_index === c2.case_index) ? prev : [...prev, c2].sort((a, b) => a.case_index - b.case_index))
  }, [])

  // La main revient : un son et une vibration, au passage seulement (voir
  // `signalDeTour`). On ne commence à suivre qu'une fois la table lue, pour
  // ne pas sonner au chargement.
  const tablePrete = partieChargee && !!room && orderedPlayers.length > 0
  const monTour = isMyTurnEcrit || isMyTurnDessin
  useEffect(() => {
    if (!tablePrete) return
    const avant = etaitMonTourRef.current
    etaitMonTourRef.current = monTour
    if (signalDeTour(avant, monTour)) { jouer('clic'); if ('vibrate' in navigator) navigator.vibrate(180) }
  }, [tablePrete, monTour, jouer])

  useEffect(() => { if (!room?.turn_seconds) return; const id = setInterval(() => setTick(t => t + 1), 1000); return () => clearInterval(id) }, [room?.turn_seconds])
  useEffect(() => { turnStartedAtRef.current = Date.now() }, [contributions.length])
  useEffect(() => { inputRef.current = input }, [input])

  const secondsLeft = (() => {
    if (!room?.turn_seconds) return null
    const elapsed = Math.floor((Date.now() - turnStartedAtRef.current) / 1000)
    return Math.max(0, room.turn_seconds - elapsed)
  })()
  void tick

  useEffect(() => {
    if (isSpectator || secondsLeft === null || secondsLeft > 0 || submitted || autoSubmittedRef.current) return
    if (!(isMyTurnEcrit || isMyTurnDessin) || !user || !code || myEffectiveIndex === null) return
    autoSubmittedRef.current = true
    // Un fragment que le filtre refuserait part en points de suspension : la
    // base le rejetterait, et la soumission automatique réessaierait sans fin.
    const saisi = inputRef.current.trim()
    const textToSubmit = !saisi || (room?.is_public && inconvenant(saisi, langueRoom)) ? '…' : saisi;
    (async () => {
      try {
        const caseIdx = room?.mode === 'dessin' ? myEffectiveIndex : contributions.length
        // Idempotence : déjà soumis localement → marquer sans ré-insérer
        if (contributions.some(c => c.case_index === caseIdx && c.player_id === user.id)) {
          setSubmitted(true); return
        }
        const { error } = await supabase.from('contributions').insert({ room_code: code, player_id: user.id, case_index: caseIdx, texte: textToSubmit })
        if (!error) {
          mergeContribution({ case_index: caseIdx, texte: textToSubmit, player_id: user.id }); setSubmitted(true); try { jouer('soumettre') } catch {}
        } else if (error.code === '23505') {
          // Race: another player already holds this case_index — treat as done
          setSubmitted(true)
        } else {
          // Real failure (network, RLS, …): reset so the timer effect can retry
          autoSubmittedRef.current = false
          setSubmitError(tr('Soumission automatique échouée. Vérifie ta connexion.', 'Auto-submit failed. Check your connection.'))
        }
      } catch {
        autoSubmittedRef.current = false
        setSubmitError(tr('Soumission automatique échouée. Vérifie ta connexion.', 'Auto-submit failed. Check your connection.'))
      }
    })()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, submitted, isSpectator, user, code, myEffectiveIndex, jouer, isMyTurnEcrit, isMyTurnDessin, room?.mode, contributions.length, mergeContribution])

  async function handleIa() {
    if (!caseDef || !code || iaLoading) return
    setIaLoading(true)
    setIaVoixNom(null)
    setSubmitError(null)
    try {
      // Une partie avec les voix, par main et par salon, réglée au premier appel.
      const stockage = typeof localStorage !== 'undefined' ? localStorage : null
      const partieId = partieDuSalon(code, stockage, nouvellePartieId)
      const refus = await ouvrirPartieIA(partieId, 'salon')
      if (refus) { setRefusIA(refus); return }
      const { texte, voixNom } = await callClaude(caseDef.consigne, caseDef.type, langueRoom, partieId)
      if (texte) { setInput(texte); setIaVoixNom(voixNom); jouer('ia') }
      else setSubmitError(tr('Les voix ne répondent pas. Écris toi-même, ou réessaie.', 'The voices aren’t answering. Write it yourself, or try again.'))
    } finally {
      setIaLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!input.trim() || !user || !code || !isMyTurnEcrit || submitted || submitting) return
    if (room?.is_public && inconvenant(input, langueRoom)) { setSubmitError(FRAGMENT_REFUSE()); return }
    // Le réglage « Stricte » vaut aussi au salon, dans la langue du salon. Ce
    // qu'une voix a écrit est déjà passé par le garde du serveur.
    if (caseDef && !iaVoixNom) {
      const niveau = (localStorage.getItem('validation-niveau') as NiveauValidation) ?? 'souple'
      const v = validerCase(input, caseDef.type, niveau, false, { langue: langueRoom, consigne: caseDef.consigne })
      if (!v.valide) { setSubmitError(v.message ?? null); return }
    }
    setSubmitting(true); setSubmitError(null)
    const { error } = await supabase.from('contributions').insert({ room_code: code, player_id: user.id, case_index: currentCase, texte: input.trim(), voice_name: iaVoixNom })
    if (error?.message?.includes('fragment_inconvenant')) {
      setSubmitError(FRAGMENT_REFUSE())
    } else if (!error) {
      mergeContribution({ case_index: currentCase, texte: input.trim(), player_id: user.id }); setSubmitted(true); jouer('soumettre')
    } else if (error.code === '23505') {
      // Unique constraint: this case was already sealed (race condition)
      setSubmitError(tr('Ce morceau a déjà été scellé. Attends ton prochain tour.', 'This piece has already been sealed. Wait for your next turn.'))
      setSubmitted(true)
    } else {
      setSubmitError(tr("Erreur lors de l'envoi. Réessaie.", 'Sending failed. Try again.'))
    }
    setSubmitting(false)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(e as unknown as React.FormEvent) }
  }

  async function handleDrawingSubmit(dataUrl: string) {
    if (!user || !code || myEffectiveIndex === null) return
    if (contributions.some(c2 => c2.case_index === myEffectiveIndex && c2.player_id === user.id)) return
    const { error } = await supabase.from('contributions').insert({ room_code: code, player_id: user.id, case_index: myEffectiveIndex, texte: dataUrl })
    if (!error) {
      mergeContribution({ case_index: myEffectiveIndex, texte: dataUrl, player_id: user.id }); setSubmitted(true); jouer('soumettre')
    } else if (error.code === '23505') {
      setSubmitted(true) // Already submitted (race), treat as done
    }
    // For other errors: canvas stays visible, player can retry by re-submitting
  }

  // ── Loading ────────────────────────────────────────────────────────────────

  if (authLoading || !room || (!myPlayer && !isSpectator)) return <AttenteReseau />

  const rang = Math.min(currentCase + 1, nbTotal)
  const chrono = secondsLeft === null ? null : `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`
  const cadavre = cadavreDuPoeme(`salon-${code}`)
  // Quitter l'écran ne quitte pas la partie : le code y ramène.
  const quitter = () => navigate('/online')

  // Le même en-tête et la même table au-dessus de tous les écrans du tour.
  const entete = (
    <>
      <EnTete retour={isSpectator ? tr('Quitter', 'Leave') : tr('Plus tard', 'Later')} libelle={tr('Quitter l’écran, la partie continue', 'Leave the screen, the game goes on')} onRetour={quitter} avance={rang / nbTotal}>
        <span>
          {isSpectator && <>{tr('Spectateur', 'Spectator')} · </>}
          {chrono && <span role="timer" aria-label={tr(`${secondsLeft} secondes`, `${secondsLeft} seconds`)}>{chrono} · </span>}
          {rang} {tr('sur', 'of')} {nbTotal}
        </span>
      </EnTete>
      <BandeauReseau etat={connectionStatus} />
    </>
  )
  const table = (
    <ol aria-label={tr('La table', 'The table')} style={{ listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: '4px 14px', margin: '10px 0 0', padding: 0, position: 'relative', zIndex: 2 }}>
      {orderedPlayers.map((p, i) => {
        const joue = i === whoseTurnIdx && currentCase < nbTotal
        const moi = p.player_id === user?.id
        return (
          <li key={p.player_id} aria-current={joue ? 'step' : undefined}
            style={{ ...mono, fontSize: 19, lineHeight: 1.1, padding: joue ? '3px 9px 5px' : '3px 0 5px', background: joue ? 'var(--reve-ink)' : 'none', color: joue ? 'var(--reve-bg)' : 'inherit' }}>
            {moi ? tr('Toi', 'You') : p.pseudo}
            {joue && <span className="sr-only">, {tr('à son tour', 'playing now')}</span>}
          </li>
        )
      })}
    </ol>
  )

  // ── À moi de dessiner ─────────────────────────────────────────────────────
  if (isMyTurnDessin && !showIntro) {
    return (
      <OnlineDrawingCanvas
        onSubmit={handleDrawingSubmit}
        raccordDataUrl={raccordDataUrl}
        bandeNum={(myEffectiveIndex ?? 0) + 1}
        totalBandes={nbTotal}
        temps={chrono}
        onQuitter={quitter}
      />
    )
  }
  if (isMyTurnDessin) {
    return (
      <PageTransition key="ouvre-dessin" className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
        <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
          {entete}
          <div style={{ position: 'relative', zIndex: 0, flex: '1 1 0', minHeight: 340 }}>
            <OuvertureDeBande qui={tr('À toi, dessine', 'Your turn, draw')} indice={myEffectiveIndex ?? 0} total={nbTotal} cadavre={cadavre} />
          </div>
          <BarreAction>
            <Action onClick={() => setShowIntro(false)} note={raccordDataUrl ? tr('prolonge les traits', 'carry the strokes on') : undefined}>{tr('Dessiner', 'Draw')}</Action>
          </BarreAction>
        </div>
      </PageTransition>
    )
  }

  // ── À moi d'écrire ────────────────────────────────────────────────────────
  if (!submitted && isMyTurnEcrit && caseDef) {
    if (showIntro) {
      return (
        <PageTransition key={`ouvre-${currentCase}`} className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
          <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
            {entete}
            {table}
            <p style={{ ...mono, margin: '0 0 0 -6px', flex: '1 1 0', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <span style={{ display: 'block', fontFamily: "'Bodoni Moda', serif", fontWeight: 900, fontSize: 'min(74px, 19vw)', letterSpacing: '-0.045em', lineHeight: 0.9, marginLeft: 6 }}>{tr('À toi', 'Your turn')}</span>
              <span style={{ display: 'block', fontSize: 'min(360px, 92vw, 44dvh)', lineHeight: 1, letterSpacing: '-0.04em' }}>{currentCase + 1}</span>
              <span style={{ display: 'block', fontSize: 'min(38px, 10vw)', lineHeight: 1, marginLeft: 6 }}>{tr(`sur ${nbTotal}`, `of ${nbTotal}`)}</span>
            </p>
            <BarreAction><Action onClick={() => setShowIntro(false)}>{tr('Écrire', 'Write')}</Action></BarreAction>
          </div>
        </PageTransition>
      )
    }
    const consigne = consigneAffichee(caseDef.consigne, caseDef.type)
    return (
      <PageTransition key={`ecrire-${currentCase}`} className="tour-ecrit page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
        <MurAbonnement
          visible={refusIA !== null}
          acte={refusIA?.acte ?? 'partie_ia'}
          motif={refusIA?.motif ?? 'essai_epuise'}
          plafond={refusIA?.plafond}
          onFermer={() => setRefusIA(null)}
          onEncrierRempli={() => { setRefusIA(null); handleIa() }}
        />
        {entete}
        {/* La même feuille que dans le jeu local : les plis des mains d'avant,
            la consigne, le morceau, l'action en bas. */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1">
          {seance && <TeteDuFeuillet tete={seance.cadavre.tete} cachee={serre || input.length > 0} />}
          <div style={{ margin: '0 -4px' }}>
            <Feuillet
              plis={currentCase}
              serre={serre}
              levre={currentCase > 0 && prevLastWord ? (
                <button type="button" onClick={() => setShowLastWord(v => !v)} aria-expanded={showLastWord}
                  style={{ ...mono, display: 'flex', alignItems: 'baseline', gap: 10, minHeight: 40, width: '100%', fontSize: 17, textAlign: 'left', background: 'none', border: 'none', padding: 0, color: 'inherit', cursor: 'pointer' }}>
                  {showLastWord
                    ? <><span>{tr('Dernier mot', 'Last word')}</span><span style={{ ...phrase, fontSize: 24 }}>…{prevLastWord}</span></>
                    : <span style={{ textDecoration: 'underline', textDecorationThickness: 2, textUnderlineOffset: 5 }}>{tr('Voir le dernier mot', 'See the last word')}</span>}
                </button>
              ) : null}
            >
              <Bande>
                <h1 id="online-consigne" className="titre-page" style={{ margin: `0 0 ${serre ? 7 : 12}px -0.045em`, fontSize: corpsDuTitre(consigne.titre, serre ? 40 : 58, { part: 0.9, ligne: true }) }}>{consigne.titre}</h1>
                {serre && submitError ? <p id="online-exemple" role="alert" style={{ ...mono, fontSize: 16.5, lineHeight: 1.15, minHeight: 20, margin: 0 }}>{submitError}</p>
                  : consigne.exemples && <p id="online-exemple" className="consigne-detail" style={{ ...phrase, lineHeight: 1.25, margin: 0 }}><span className="sr-only">{tr('par exemple :', 'for example:')} </span>{consigne.exemples}</p>}
                <textarea
                  ref={el => { if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px` } }}
                  className="champ-carnet"
                  style={{ display: 'block', marginTop: serre ? 6 : 'clamp(8px, 4dvh, 36px)', minHeight: 62, overflow: 'hidden', fontSize: corpsDuChamp(input), ['--caret' as string]: nuit ? 'var(--reve-ink)' : 'var(--reve-bg)' }}
                  value={input}
                  onChange={e => { setInput(e.target.value); setSubmitError(null); setIaVoixNom(null) }}
                  onKeyDown={handleKeyDown}
                  placeholder={tr('Écris ici', 'Write here')}
                  aria-label={tr('Ta contribution', 'Your contribution')}
                  aria-describedby={consigne.exemples ? 'online-consigne online-exemple' : 'online-consigne'}
                  {...CLAVIER_FRAGMENT}
                  autoFocus rows={1}
                />
                {submitError && !serre
                  ? <p role="alert" style={{ ...mono, fontSize: 16.5, lineHeight: 1.15, margin: '12px 0 0' }}>{submitError}</p>
                  : !serre && <p style={{ ...mono, fontSize: 15.5, lineHeight: 1.15, margin: '16px 0 0' }}>{tr('La table ne le lira qu’à la fin', 'The table will only read it at the end')}</p>}
              </Bande>
            </Feuillet>
          </div>
          {/* Clavier ouvert et vers commencé, la voix n'a plus rien à écrire ici :
              son bouton repoussait « Plier » sous les touches. */}
          <div className="gestes" style={serre && input ? { display: 'none' } : undefined}>
            <button type="button" className="geste" onClick={handleIa} disabled={iaLoading}>
              {iaLoading ? <>{tr('Une voix écrit', 'A voice is writing')}<span className="points-attente" aria-hidden /></> : tr('Demander à une voix', 'Ask a voice')}
            </button>
          </div>
          {/* Clavier ouvert, l'action remonte juste sous la feuille : collée au
              bas de l'écran, elle restait derrière les touches. */}
          {seance && !input && !serre ? <JambesDuFeuillet jambes={seance.cadavre.jambes} /> : <div style={{ flex: serre ? undefined : 1, minHeight: serre ? 6 : 14 }} />}
          <BarreAction style={serre ? { marginTop: 0 } : undefined}>
            <Action type="submit" disabled={!input.trim() || submitting} note={submitting ? tr('envoi…', 'sending…') : tr('et passer la feuille', 'and pass the sheet')}>{tr('Plier', 'Fold')}</Action>
          </BarreAction>
        </form>
      </PageTransition>
    )
  }

  // ── La feuille est chez un autre ──────────────────────────────────────────
  const main = currentTurnPlayer && currentCase < nbTotal ? currentTurnPlayer.pseudo : null
  return (
    <PageTransition key="attente" className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
      {/* ── MINI-GUIDE (première partie en ligne uniquement) ── */}
      <MiniCoach
        cle="coach-jeu-online"
        etapes={[
          { titre: tr('Chacun son tour.', 'One hand at a time.'),
            corps: tr('Les noms en haut montrent à qui la main. Ton morceau restera sous le pli jusqu’à la fin.', 'The names up top show whose turn it is. Your piece stays under the fold until the end.') },
          { titre: tr('La révélation est collective.', 'The reveal is collective.'),
            corps: tr('Quand le dernier morceau est plié, le poème s’ouvre en même temps chez tout le monde.', 'When the last piece is folded, the poem opens on everyone’s screen at once.') },
        ]}
      />
      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
        {entete}
        {table}
        <div role="status" style={{ position: 'relative', zIndex: 0, flex: '1 1 0', minHeight: 420, display: 'flex', flexDirection: 'column' }}>
          <h1 className="titre-page" style={{ fontSize: corpsDuTitre(main ?? tr('La table', 'The table'), 104), overflowWrap: 'anywhere', marginTop: 22 }}>{main ?? tr('La table', 'The table')}</h1>
          <p style={{ ...mono, fontSize: 'min(46px, 12vw)', lineHeight: 1, margin: '10px 0 0' }}>
            {main ? (room.mode === 'dessin' ? tr('dessine', 'is drawing') : tr('écrit', 'is writing')) : tr('se rassemble', 'is gathering')}<span className="points-attente" aria-hidden />
          </p>
          <div style={{ position: 'relative', flex: '1 1 0', minHeight: 220, overflow: 'hidden', margin: '10px calc(-1 * var(--marge)) calc(-1 * max(var(--sa-bottom), 1rem))' }}>
            <motion.img
              src={gravure('main')} alt="" aria-hidden draggable={false}
              initial={calme ? false : { y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
              style={{ position: 'absolute', right: '-14%', top: 8, width: 'min(330px, 78vw)', maxWidth: 'none', rotate: '-6deg' }}
            />
            {submitted && (
              <p style={{ ...phrase, position: 'absolute', left: 'var(--marge)', bottom: 'calc(16px + max(var(--sa-bottom), 1rem))', margin: 0, fontSize: 21, lineHeight: 1.22, width: '5.2em' }}>
                {room.mode === 'dessin' ? tr('Ta bande est sous le pli.', 'Your band is under the fold.') : tr('Ton morceau est sous le pli.', 'Your piece is under the fold.')}
              </p>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  )
}
