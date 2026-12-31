import BandeauReseau from '../components/BandeauReseau'
import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import { Decor, useReve } from '../reve'
import { useAuth } from '../hooks/useAuth'
import { useSound } from '../hooks/useSound'
import { supabase } from '../lib/supabase'
import { STRUCTURES, getStructure } from '../structures'
import { casesDeLaPartie, mainsSansCase } from '../lib/tablee'
import { arriveeSansIdentite, texteInvitation } from '../lib/invitation'
import { partagerTexteSeul } from '../lib/emporter'
import { lienPublic } from '../lib/apiBase'
import { mono, rubrique } from '../lib/typo'
import { tr, langueActuelle } from '../i18n'
import MiniCoach from '../components/MiniCoach'
import { estExclu } from '../lib/salonEnLigne'

type Room = { code: string; host_id: string | null; mode: 'ecrit' | 'dessin'; structure_id: string; nb_joueurs: number; status: string; turn_seconds: number | null; started_at: string | null; is_public: boolean; nb_cases: number | null; langue?: string | null; exclus?: string[] | null }

/** Langue d'un salon — l'historique (colonne absente ou NULL) est français. */
function langueSalon(r: { langue?: string | null }): 'fr' | 'en' {
  return r.langue === 'en' ? 'en' : 'fr'
}
type RoomPlayer = { id: string; player_id: string; pseudo: string; avatar_url: string | null; order_index: number | null; is_ready: boolean }
type SpectatorPresence = { player_id: string; pseudo: string; avatar_url: string | null; is_spectator: true }

const TURN_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: tr('Sans limite', 'No limit') },
  { value: 120, label: '2 min' },
  { value: 300, label: '5 min' },
  { value: 600, label: '10 min' },
]

const STRUCT_LABELS: Record<string, string> = {
  'phrase-simple': tr('Phrase simple (3 fragments)', 'Short sentence (3 fragments)'),
  'phrase-etoffee': tr('Phrase étoffée (5 fragments)', 'Full sentence (5 fragments)'),
  'vers-libre': tr('Vers libre (variable)', 'Free verse (variable)'),
}

export default function Salon() {
  const { code } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const seance = useReve()
  const c = seance?.colorSchema
  const accent = c?.hex ?? '#b22c20'
  const encre = c?.encre ?? '#0f0805'
  const btnText = seance?.ambiance.buttonText ?? '#0f0805'

  const { user, profile, loading: authLoading } = useAuth()
  const { jouer } = useSound()
  const demarragePlayedRef = useRef(false)

  const [room, setRoom] = useState<Room | null>(null)
  const [players, setPlayers] = useState<RoomPlayer[]>([])
  const [roomError, setRoomError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [copied, setCopied] = useState(false)
  const [confirmQuit, setConfirmQuit] = useState(false)
  const [spectator, setSpectator] = useState(false)
  const [spectators, setSpectators] = useState<SpectatorPresence[]>([])
  // L'hôte retire une main : deux temps, comme « quitter ». Et si la base
  // n'a pas encore la colonne `exclus`, on le dit plutôt que de faire semblant.
  const [aRetirer, setARetirer] = useState<string | null>(null)
  const [retraitImpossible, setRetraitImpossible] = useState(false)

  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'connecting' | 'disconnected'>('connecting')
  const [reconnectTick, setReconnectTick] = useState(0)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const isHost = room?.host_id === user?.id
  const mePlayer = players.find(p => p.player_id === user?.id)
  const sansCase = room ? mainsSansCase(room.mode, getStructure(room.structure_id), players.length) : 0
  const allReady = players.length >= 2 && players.every(p => p.is_ready)

  // ── Join room on mount ────────────────────────────────
  const joinRoom = useCallback(async () => {
    if (!user || !profile || !code) return
    if (spectator) return // les spectateurs ne s'insèrent pas dans room_players
    try {
      const { error } = await supabase.from('room_players').upsert({
        room_code: code,
        player_id: user.id,
        pseudo: profile.pseudo,
        avatar_url: profile.avatar_url ?? null,
        is_ready: false,
      }, { onConflict: 'room_code,player_id' })
      if (error) console.error('Erreur join:', error)
    } catch (e) {
      console.error('Erreur join (exception):', e)
    }
  }, [user, profile, code, spectator])

  // ── Load room + players ───────────────────────────────
  const loadRoom = useCallback(async () => {
    if (!code) return
    const { data: r, error } = await supabase.from('rooms').select('*').eq('code', code).single()
    if (error || !r) { setRoomError(tr('Salon introuvable.', 'Room not found.')); return null }
    setRoom(r)
    if (r.status === 'playing') navigate(`/jeu-online/${code}`)
    if (r.status === 'finished') navigate(`/fin-online/${code}`)

    const { data: ps } = await supabase.from('room_players').select('*').eq('room_code', code).order('joined_at')
    const playerList = (ps ?? []) as RoomPlayer[]
    setPlayers(playerList)

    // Host failover: if the host is no longer among the players, try to claim the role
    if (r.host_id && !playerList.some(p => p.player_id === r.host_id) && playerList.length > 0) {
      const { data: claimed } = await supabase.rpc('claim_host', { p_room_code: code })
      if (claimed) {
        const { data: updatedRoom } = await supabase.from('rooms').select('*').eq('code', code).single()
        if (updatedRoom) setRoom(updatedRoom)
      }
    }
    return r as Room
  }, [code, navigate])

  useEffect(() => {
    // Sans identité, le code voyage avec l'invité : il choisit un nom de
    // plume, puis revient ici. Avant, `/online` tout court le perdait.
    if (!authLoading && (!user || !profile) && code) { navigate(arriveeSansIdentite(code), { replace: true }); return }
    if (!authLoading && user && profile) {
      // On ne s'assoit qu'à une table qui attend, et dont l'hôte ne nous a pas
      // retiré : s'insérer dans une partie commencée changeait le nombre de
      // mains en plein jeu, et une main exclue revenait en rechargeant.
      loadRoom().then(r => { if (r && r.status === 'waiting' && !estExclu(r, user.id)) joinRoom() })
    }
  }, [authLoading, user, profile, loadRoom, joinRoom])

  // ── Realtime subscriptions ────────────────────────────
  useEffect(() => {
    if (!code || !user) return
    setConnectionStatus('connecting')

    const channel = supabase.channel(`salon-${code}`, {
      config: { presence: { key: user.id } },
    })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_players', filter: `room_code=eq.${code}` },
        () => loadRoom()
      )
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `code=eq.${code}` },
        (payload) => {
          const r = payload.new as Room
          setRoom(r)
          if (r.status === 'playing') navigate(`/jeu-online/${code}`)
          if (r.status === 'finished') navigate(`/fin-online/${code}`)
        }
      )
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<SpectatorPresence>()
        const all: SpectatorPresence[] = []
        for (const key of Object.keys(state)) {
          for (const meta of state[key]) {
            if (meta && (meta as SpectatorPresence).is_spectator) {
              all.push(meta as SpectatorPresence)
            }
          }
        }
        setSpectators(all)
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          setConnectionStatus('connected')
          loadRoom()
          if (spectator && profile) {
            try {
              await channel.track({
                player_id: user.id,
                pseudo: profile.pseudo,
                avatar_url: profile.avatar_url ?? null,
                is_spectator: true,
              } satisfies SpectatorPresence)
            } catch (e) {
              console.error('Erreur track spectateur:', e)
            }
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'CLOSED' || status === 'TIMED_OUT') {
          setConnectionStatus('disconnected')
        }
      })

    return () => {
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current)
      supabase.removeChannel(channel)
    }
  }, [code, loadRoom, navigate, reconnectTick, user, profile, spectator])

  // Jouer le son de démarrage la première fois que le statut passe à 'playing'
  useEffect(() => {
    if (room?.status === 'playing' && !demarragePlayedRef.current) {
      demarragePlayedRef.current = true
      jouer('demarrage')
    }
  }, [room?.status, jouer])

  // Auto-reconnect when disconnected
  useEffect(() => {
    if (connectionStatus !== 'disconnected') return
    reconnectTimeoutRef.current = setTimeout(() => {
      setConnectionStatus('connecting')
      setReconnectTick(t => t + 1)
    }, 1500)
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
        reconnectTimeoutRef.current = null
      }
    }
  }, [connectionStatus])

  // ── Host: update room config ──────────────────────────
  async function updateRoom(changes: Partial<Room>) {
    if (!code) return
    await supabase.from('rooms').update(changes).eq('code', code)
    setRoom(prev => prev ? { ...prev, ...changes } : prev)
  }

  // ── Hôte : retirer une main ───────────────────────────
  // D'abord l'inscrire parmi les exclus (elle ne pourra plus se rasseoir),
  // puis lever sa chaise. Dans cet ordre : l'inverse lui laissait le temps
  // de revenir entre les deux.
  async function retirerMain(id: string) {
    if (!code || !room || !isHost || id === user?.id) return
    jouer('clic')
    setARetirer(null)
    const exclus = Array.from(new Set([...(room.exclus ?? []), id]))
    const { error: e1 } = await supabase.from('rooms').update({ exclus }).eq('code', code)
    if (e1) { setRetraitImpossible(true); return }
    const { data: levees, error: e2 } = await supabase.from('room_players').delete()
      .eq('room_code', code).eq('player_id', id).select('id')
    if (e2 || !levees?.length) { setRetraitImpossible(true); return }
    setRetraitImpossible(false)
    setRoom(prev => prev ? { ...prev, exclus } : prev)
    loadRoom()
  }

  // ── Toggle ready ──────────────────────────────────────
  async function toggleReady() {
    if (!user || !code) return
    jouer('clic')
    const newReady = !mePlayer?.is_ready
    await supabase.from('room_players').update({ is_ready: newReady }).eq('room_code', code).eq('player_id', user.id)
  }

  // ── Start game ────────────────────────────────────────
  async function startGame() {
    if (!code || !room) return
    jouer('clic')
    setStarting(true)

    try {
      const shuffled = [...players].sort(() => Math.random() - 0.5)
      for (let i = 0; i < shuffled.length; i++) {
        await supabase.from('room_players').update({ order_index: i }).eq('id', shuffled[i].id)
      }

      // Fix the total number of cases ONCE at game start so every client agrees.
      const nbCases = casesDeLaPartie(room.mode, getStructure(room.structure_id), players.length)

      await supabase.from('rooms').update({
        status: 'playing',
        nb_joueurs: players.length,
        nb_cases: nbCases,
        started_at: new Date().toISOString(),
      }).eq('code', code)
    } catch (e) {
      console.error('Erreur startGame:', e)
    } finally {
      setStarting(false)
    }
  }

  // ── Inviter ───────────────────────────────────────────
  // Un lien qui porte le code, par la feuille de partage — en natif comme
  // sur un téléphone. Sans feuille (un ordinateur), le lien est copié.
  const [invite, setInvite] = useState<'repos' | 'partage' | 'copie'>('repos')
  async function inviter() {
    if (!code || !room) return
    jouer('clic')
    const texte = texteInvitation(code, lienPublic(`/salon/${code}`), langueSalon(room))
    const issue = await partagerTexteSeul(texte, 'Cadavre Exquis')
    if (issue === 'annule') return
    if (issue === 'partage') { setInvite('partage') }
    else {
      try { await navigator.clipboard.writeText(texte); setInvite('copie') } catch { return }
    }
    setTimeout(() => setInvite('repos'), 2400)
  }

  // ── Copy code ─────────────────────────────────────────
  function copyCode() {
    if (!code) return
    navigator.clipboard.writeText(code).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function quitterSalon() {
    if (!user || !code) return
    await supabase.from('room_players').delete().eq('room_code', code).eq('player_id', user.id)
    // Count remaining players after leaving
    const { count } = await supabase.from('room_players').select('*', { count: 'exact', head: true }).eq('room_code', code)
    if ((count ?? 0) === 0) {
      // Last player out: close the room so it disappears from the public listing
      await supabase.from('rooms').update({ status: 'finished' }).eq('code', code)
    } else if (room?.host_id === user.id) {
      // Host left but others remain: transfer host to next player
      const { data: remaining } = await supabase.from('room_players').select('player_id').eq('room_code', code).order('joined_at').limit(1)
      if (remaining?.[0]) {
        await supabase.from('rooms').update({ host_id: remaining[0].player_id }).eq('code', code)
      }
    }
    navigate('/online')
  }

  if (authLoading || !room) {
    return (
      <PageTransition className="page-carnet flex items-center justify-center min-h-dvh">
        {roomError ? (
          <div style={{ textAlign: 'center' }}>
            <p style={{ ...mono, fontSize: 15, color: encre, opacity: 0.85 }}>{roomError}</p>
            <button onClick={() => navigate('/online')} style={{ ...mono, fontSize: 15, color: accent, background: 'none', border: 'none', cursor: 'pointer', marginTop: 16 }}>
              ← {tr('Retour', 'Back')}
            </button>
          </div>
        ) : (
          <span style={{ ...mono, fontSize: 15, color: accent, opacity: 0.8 }}>{tr('Chargement…', 'Loading…')}</span>
        )}
      </PageTransition>
    )
  }

  if (estExclu(room, user?.id)) {
    return (
      <PageTransition className="page-carnet flex flex-col items-center justify-center min-h-dvh safe-top safe-bottom text-center">
        <Decor variant="aide" />
        <div style={{ ...rubrique, color: encre, marginBottom: 14 }}>
          {tr(`Salon ${code}`, `Room ${code}`)}
        </div>
        <p role="status" style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, color: encre, lineHeight: 1.5, maxWidth: 320 }}>
          {tr("L'hôte t'a retiré de cette table.", 'The host removed you from this table.')}
        </p>
        <button onClick={() => navigate('/online')} style={{ ...mono, fontSize: 15, color: accent, background: 'none', border: 'none', cursor: 'pointer', marginTop: 22, minHeight: 44 }}>
          ← {tr("D'autres tables", 'Other tables')}
        </button>
      </PageTransition>
    )
  }

  return (
    <PageTransition className="page-carnet flex flex-col min-h-dvh safe-top safe-bottom">
      <Decor variant="aide" />

      {/* ── MINI-GUIDE (premier salon uniquement) ── */}
      <MiniCoach
        cle="coach-salon"
        accent={accent} encre={encre} bg={seance?.ambiance.bg ?? '#f0e4cc'}
        etapes={[
          { titre: tr('Le salon d’attente.', 'The waiting room.'),
            corps: tr('« Inviter à la table » envoie un lien qui mène ici. Le salon est privé ; rends-le public, et des inconnus pourront s’asseoir.', '“Invite to the table” sends a link that leads here. The room is private; make it public, and strangers may take a seat.') },
          { titre: tr('Prêt ?', 'Ready?'),
            corps: tr('Quand chaque joueur s’est déclaré prêt, l’hôte lance la partie.', 'Once every player says they’re ready, the host starts the game.') },
        ]}
      />

      <div className="entete">
        {/* Quitter retire le joueur du salon (et peut le fermer) : deux temps */}
        {!confirmQuit ? (
          <button
            onClick={() => setConfirmQuit(true)}
            className="entete-retour"
          >
            ← {tr('Quitter', 'Leave')}
          </button>
        ) : (
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ ...mono, fontSize: 14, color: encre, opacity: 0.8 }}>{tr('Quitter ?', 'Leave?')}</span>
            <button
              onClick={quitterSalon}
              style={{ ...mono, fontSize: 15, color: accent, fontWeight: 700, background: 'none', border: 'none', cursor: 'pointer', padding: '10px 4px', minHeight: 44 }}
            >{tr('Oui', 'Yes')}</button>
            <button
              onClick={() => setConfirmQuit(false)}
              style={{ ...mono, fontSize: 15, color: encre, opacity: 0.8, background: 'none', border: 'none', cursor: 'pointer', padding: '10px 4px', minHeight: 44 }}
            >{tr('Non', 'No')}</button>
          </span>
        )}
        <button
          onClick={copyCode}
          style={{ ...mono, fontSize: 15, color: accent, fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', minHeight: 44, padding: '10px 0 10px 12px' }}
        >
          {copied ? tr('✓ Copié', '✓ Copied') : tr('Copier le code', 'Copy the code')}
        </button>
      </div>
      <BandeauReseau etat={connectionStatus} />

      <div style={{ ...mono, fontSize: 15, color: 'var(--reve-ink-soft)', marginTop: 6, marginBottom: 6 }}>
        {tr("Salon d'attente", 'Waiting room')} · {langueSalon(room) === 'en' ? 'EN' : 'FR'}
      </div>
      {langueSalon(room) !== langueActuelle() && (
        <div style={{
          ...mono, fontSize: 15, color: encre,
          padding: '8px 12px', background: `${accent}12`,
          borderLeft: `2px solid ${accent}`, marginBottom: 10,
        }}>
          {langueSalon(room) === 'en'
            ? tr('Cette partie se joue en anglais.', 'This game is played in English.')
            : tr('Cette partie se joue en français.', 'This game is played in French.')}
        </div>
      )}
      <div style={{ fontFamily: "'Bodoni Moda', serif", fontWeight: 900, fontSize: 'clamp(2.6rem, 12vw, 4rem)', lineHeight: 0.95, letterSpacing: '-0.02em', color: encre, marginBottom: 16 }}>
        {code}
      </div>
      <button
        onClick={inviter}
        className="btn-second"
        style={{ marginTop: -2, marginBottom: 26 }}
      >
        {invite === 'partage' ? tr('✓ Invitation envoyée', '✓ Invitation sent')
          : invite === 'copie' ? tr('✓ Lien copié', '✓ Link copied')
          : tr('Inviter à la table', 'Invite to the table')}
      </button>

      {/* ── Joueurs ── */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ ...rubrique, color: encre, marginBottom: 10 }}>
          {tr('Joueurs', 'Players')} ({players.length})
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <AnimatePresence>
            {players.map((p) => (
              <motion.div
                key={p.player_id}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '10px 0', minHeight: 60,
                  borderBottom: `1px solid ${encre}20`,
                }}
              >
                {p.avatar_url ? (
                  <img src={p.avatar_url} alt={p.pseudo} style={{ width: 36, height: 36, borderRadius: 3, objectFit: 'cover' }} />
                ) : (
                  <div style={{ width: 36, height: 36, borderRadius: 3, background: `${accent}25`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontFamily: "'Bodoni Moda', serif", fontWeight: 900, fontSize: 17, color: accent }}>
                      {p.pseudo[0]?.toUpperCase()}
                    </span>
                  </div>
                )}
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: "'Bodoni Moda', serif", fontWeight: 700, fontSize: 20, letterSpacing: '-0.01em', color: encre }}>
                    {p.pseudo}
                    {room.host_id === p.player_id && (
                      <span style={{ ...mono, fontSize: 15, color: accent, marginLeft: 8 }}>{tr('Hôte', 'Host')}</span>
                    )}
                  </div>
                </div>
                <span style={{ ...mono, fontSize: 15, fontWeight: p.is_ready ? 600 : 500, color: p.is_ready ? accent : 'var(--reve-ink-soft)' }}>
                  {p.is_ready ? tr('✓ Prêt', '✓ Ready') : tr('En attente', 'Waiting')}
                </span>
                {isHost && p.player_id !== user?.id && (
                  aRetirer === p.player_id ? (
                    <span style={{ display: 'flex', gap: 4 }}>
                      <button onClick={() => retirerMain(p.player_id)} aria-label={tr(`Retirer ${p.pseudo} de la table`, `Remove ${p.pseudo} from the table`)}
                        style={{ ...mono, fontSize: 14, color: accent, fontWeight: 700, background: 'none', border: 'none', cursor: 'pointer', padding: '10px 4px', minHeight: 44 }}>
                        {tr('Retirer ?', 'Remove?')}
                      </button>
                      <button onClick={() => setARetirer(null)}
                        style={{ ...mono, fontSize: 14, color: encre, opacity: 0.7, background: 'none', border: 'none', cursor: 'pointer', padding: '10px 4px', minHeight: 44 }}>
                        {tr('Non', 'No')}
                      </button>
                    </span>
                  ) : (
                    <button onClick={() => setARetirer(p.player_id)} aria-label={tr(`Retirer ${p.pseudo}`, `Remove ${p.pseudo}`)}
                      style={{ ...mono, fontSize: 14, color: encre, opacity: 0.55, background: 'none', border: 'none', cursor: 'pointer', padding: '10px 4px', minHeight: 44 }}>
                      ✕
                    </button>
                  )
                )}
              </motion.div>
            ))}
          </AnimatePresence>
          {retraitImpossible && (
            <p role="alert" style={{ ...mono, fontSize: 14, color: accent, marginTop: 6, lineHeight: 1.5 }}>
              {tr("Retirer une main n'est pas encore possible sur ce serveur.", 'Removing a player is not available on this server yet.')}
            </p>
          )}
          {players.length < 2 && (
            <p style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, color: encre, opacity: 0.75, marginTop: 8 }}>
              {tr("En attente d'autres joueurs… Partage le code", 'Waiting for more players… Share the code')} <strong>{code}</strong>.
            </p>
          )}
        </div>

        {/* ── Bandeau MODE SPECTATEUR (visiteur non-joueur) ── */}
        {!mePlayer && (
          <div style={{
            ...mono, fontSize: 15, color: encre, opacity: 0.75,
            padding: '8px 12px', background: `${encre}08`,
            borderLeft: `2px solid ${encre}40`, marginTop: 12,
          }}>
            {tr('Mode spectateur', 'Spectator mode')}
          </div>
        )}

        {/* ── Bouton spectateur (uniquement si pas encore joueur) ── */}
        {!mePlayer && !spectator && (
          <button
            onClick={() => setSpectator(true)}
            style={{
              ...mono, fontSize: 15, color: encre, opacity: 0.7,
              background: 'none', border: 'none', cursor: 'pointer',
              marginTop: 10, padding: 0, textAlign: 'left',
            }}
          >
            {tr('Rejoindre comme spectateur', 'Join as spectator')}
          </button>
        )}
      </div>

      {/* ── Spectateurs ── */}
      {spectators.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div style={{ ...rubrique, color: encre, marginBottom: 10 }}>
            {tr('Spectateurs', 'Spectators')} ({spectators.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {spectators.map(s => (
              <div
                key={s.player_id}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '6px 10px',
                  background: `${encre}05`,
                  borderLeft: `2px solid ${encre}30`,
                  opacity: 0.85,
                }}
              >
                {s.avatar_url ? (
                  <img src={s.avatar_url} alt={s.pseudo} style={{ width: 28, height: 28, borderRadius: 3, objectFit: 'cover' }} />
                ) : (
                  <div style={{ width: 28, height: 28, borderRadius: 3, background: `${encre}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontFamily: "'Bodoni Moda', serif", fontWeight: 700, fontSize: 17, color: encre }}>
                      {s.pseudo[0]?.toUpperCase()}
                    </span>
                  </div>
                )}
                <div style={{ flex: 1, fontFamily: "'Bodoni Moda', serif", fontSize: 17, color: encre }}>
                  {s.pseudo}
                </div>
                <span style={{ ...mono, fontSize: 15, color: encre, opacity: 0.55 }}>{tr('Spect.', 'Spect.')}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Config (hôte seulement) ── */}
      {isHost && (
        <div style={{ marginBottom: 24 }}>
          <div style={{ ...rubrique, color: encre, marginBottom: 14 }}>
            {tr('La partie', 'The game')}
          </div>

          <div style={{ marginBottom: 20 }}>
            <div style={{ ...mono, fontSize: 15, fontWeight: 600, color: encre, marginBottom: 8 }}>{tr('Mode', 'Mode')}</div>
            <div className="choix">
              {(['ecrit', 'dessin'] as const).map(m => (
                <button
                  key={m}
                  onClick={() => updateRoom({ mode: m })}
                  className={room.mode === m ? 'choix-option choix-retenue' : 'choix-option'}
                >
                  {m === 'ecrit' ? tr('Écrit', 'Written') : tr('Dessiné', 'Drawn')}
                </button>
              ))}
            </div>
          </div>

          {room.mode === 'ecrit' && (
            <div>
              <div style={{ ...mono, fontSize: 15, fontWeight: 600, color: encre, marginBottom: 8 }}>{tr('Structure', 'Structure')}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {Object.entries(STRUCT_LABELS).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => updateRoom({ structure_id: id })}
                    className="choix-ligne"
                    aria-pressed={room.structure_id === id}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {sansCase > 0 && (
                // Dit AVANT le lancement : une structure fixe ne s'allonge
                // pas, et découvrir en pleine partie qu'on ne jouera pas est
                // pire que de le lire ici.
                <p role="status" style={{ ...mono, fontSize: 14, letterSpacing: '0.01em', color: accent, marginTop: 8, lineHeight: 1.5 }}>
                  {sansCase === 1
                    ? tr(`${players.length} mains pour ${players.length - 1} cases — une main n'écrira pas`, `${players.length} hands for ${players.length - 1} slots — one hand will not write`)
                    : tr(`${players.length} mains pour ${players.length - sansCase} cases — ${sansCase} mains n'écriront pas`, `${players.length} hands for ${players.length - sansCase} slots — ${sansCase} hands will not write`)}
                </p>
              )}
            </div>
          )}

          {room.mode === 'dessin' && (
            <div>
              <div style={{ ...mono, fontSize: 15, fontWeight: 600, color: encre, marginBottom: 8 }}>{tr('Bandes', 'Bands')}</div>
              <p style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, color: encre, opacity: 0.8, lineHeight: 1.5, marginBottom: 10 }}>
                {tr("Chaque joueur dessine une bande du corps à l'aveugle. Fixe le nombre de joueurs attendus.", 'Each player draws one band of the body blind. Set the expected number of players.')}
              </p>
              <div className="choix">
                {[2, 3, 4, 5, 6, 7].map(n => (
                  <button
                    key={n}
                    onClick={() => updateRoom({ nb_joueurs: n })}
                    className={room.nb_joueurs === n ? 'choix-option choix-retenue' : 'choix-option'}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── Durée par tour ── */}
          <div style={{ marginTop: 20 }}>
            <div style={{ ...mono, fontSize: 15, fontWeight: 600, color: encre, marginBottom: 8 }}>{tr('Durée par tour', 'Time per turn')}</div>
            <div className="choix">
              {TURN_OPTIONS.map(opt => {
                const selected = (room.turn_seconds ?? null) === opt.value
                return (
                  <button
                    key={opt.label}
                    onClick={() => updateRoom({ turn_seconds: opt.value })}
                    className={selected ? 'choix-option choix-retenue' : 'choix-option'}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* ── Visibilité du salon ── */}
          <div style={{ marginTop: 20 }}>
            <div style={{ ...mono, fontSize: 15, fontWeight: 600, color: encre, marginBottom: 8 }}>{tr('Visibilité', 'Visibility')}</div>
            <div className="choix">
              {([
                { value: true, label: tr('Public', 'Public') },
                { value: false, label: tr('Privé', 'Private') },
              ] as const).map(opt => {
                const selected = (room.is_public ?? false) === opt.value
                return (
                  <button
                    key={opt.label}
                    onClick={() => updateRoom({ is_public: opt.value })}
                    className={selected ? 'choix-option choix-retenue' : 'choix-option'}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
            <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, color: encre, opacity: 0.65, marginTop: 6 }}>
              {(room.is_public ?? false)
                ? tr('Visible dans la liste des parties ouvertes.', 'Visible in the list of open games.')
                : tr('Accessible uniquement par code — salon privé.', 'Accessible by code only — private room.')}
            </div>
          </div>
        </div>
      )}

      {/* ── Actions ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 'auto', paddingTop: 16 }}>
        {/* Bandeau spectateur */}
        {spectator && !mePlayer && (
          <div style={{
            ...mono, fontSize: 15, color: encre, opacity: 0.75,
            padding: '10px 12px', background: `${encre}08`,
            borderLeft: `2px solid ${encre}40`, textAlign: 'center',
          }}>
            {tr('Tu suis la partie en spectateur', 'You are watching as a spectator')}
          </div>
        )}

        {/* Prêt/Pas prêt — masqué pour les spectateurs */}
        {!spectator && mePlayer && (
          <button
            onClick={toggleReady}
            className={mePlayer?.is_ready ? 'btn-second' : 'btn-primaire w-full'}
          >
            {mePlayer?.is_ready ? tr('✓ Prêt · toucher pour annuler', '✓ Ready · tap to cancel') : tr('Je suis prêt', "I'm ready")}
          </button>
        )}

        {/* Démarrer (hôte seulement) */}
        {isHost && (
          <button
            onClick={startGame}
            disabled={!allReady || starting}
            className="btn-primaire btn-attente w-full"
          >
            {starting ? tr('Démarrage…', 'Starting…') : !allReady ? (n => n === 0
              ? tr('Il manque un joueur', 'One more player needed')
              : n === 1
                ? tr('On attend encore un joueur', 'Waiting for one player')
                : tr(`On attend encore ${n} joueurs`, `Waiting for ${n} players`))(players.filter(p => !p.is_ready).length) : tr('Démarrer la partie', 'Start the game')}
          </button>
        )}
      </div>
    </PageTransition>
  )
}
