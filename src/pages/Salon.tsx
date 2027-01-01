import BandeauReseau from '../components/BandeauReseau'
import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import PageTransition from '../components/PageTransition'
import AttenteReseau from '../components/AttenteReseau'
import QuestionBande from '../components/QuestionBande'
import { Action, BarreAction, Choix, EnTete, Titre } from '../components/Interface'
import { useAuth } from '../hooks/useAuth'
import { useSound } from '../hooks/useSound'
import { supabase } from '../lib/supabase'
import { getStructure } from '../structures'
import { casesDeLaPartie, mainsSansCase } from '../lib/tablee'
import { arriveeSansIdentite, texteInvitation } from '../lib/invitation'
import { partagerTexteSeul } from '../lib/emporter'
import { lienPublic } from '../lib/apiBase'
import { corpsDuTitre } from '../lib/titre'
import { mono, phrase } from '../lib/typo'
import { groupeRadio, optionRadio } from '../lib/a11y'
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
  'phrase-simple': tr('3 morceaux', '3 pieces'),
  'phrase-etoffee': tr('5 morceaux', '5 pieces'),
  'vers-libre': tr('Vers libre', 'Free verse'),
}

export default function Salon() {
  const { code } = useParams<{ code: string }>()
  const navigate = useNavigate()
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

  if ((authLoading || !room) && !roomError) return <AttenteReseau />

  // Une porte fermée : le salon n'existe plus, ou l'hôte en a décidé ainsi.
  if (authLoading || !room || estExclu(room, user?.id)) {
    return (
      <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
        <EnTete retour={tr('En ligne', 'Online')} onRetour={() => navigate('/online')}><span>{code}</span></EnTete>
        <Titre max={74}>{tr('Cette table est fermée', 'This table is closed')}</Titre>
        <p role="status" style={{ ...phrase, fontSize: 21, lineHeight: 1.3, margin: '16px 0 0' }}>
          {room ? tr("L'hôte t'a retiré de cette table.", 'The host removed you from this table.') : roomError}
        </p>
        <div style={{ flex: 1 }} />
        <BarreAction>
          <Action onClick={() => navigate('/online')} note={tr('en ligne', 'online')}>{tr('D’autres tables', 'Other tables')}</Action>
        </BarreAction>
      </PageTransition>
    )
  }

  const attendus = players.filter(p => !p.is_ready)
  const structure = STRUCT_LABELS[room.structure_id] ?? room.structure_id
  const minuterie = TURN_OPTIONS.find(o => o.value === (room.turn_seconds ?? null))?.label
  const intitule = (texte: string) => <h3 style={{ ...mono, fontSize: 21, margin: '20px 0 8px' }}>{texte}</h3>

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">

      {/* ── MINI-GUIDE (premier salon uniquement) ── */}
      <MiniCoach
        cle="coach-salon"
        etapes={[
          { titre: tr('Le salon d’attente.', 'The waiting room.'),
            corps: tr('« Inviter à la table » envoie un lien qui mène ici. Le salon est privé ; rends-le public, et des inconnus pourront s’asseoir.', '“Invite to the table” sends a link that leads here. The room is private; make it public, and strangers may take a seat.') },
          { titre: tr('Prêt ?', 'Ready?'),
            corps: tr('Quand chaque joueur s’est déclaré prêt, l’hôte lance la partie.', 'Once every player says they’re ready, the host starts the game.') },
        ]}
      />

      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
        {/* Quitter retire le joueur du salon (et peut le fermer) : deux temps */}
        <EnTete retour={tr('Quitter', 'Leave')} onRetour={() => setConfirmQuit(true)}>
          <button type="button" onClick={copyCode} className="entete-retour" style={{ paddingInline: '12px 0' }}>
            {copied ? tr('Code copié', 'Code copied') : tr('Copier le code', 'Copy the code')}
          </button>
        </EnTete>
        {confirmQuit && (
          <QuestionBande
            libelle={tr('Quitter le salon', 'Leave the room')}
            question={tr('Quitter la table\u202f? Ta chaise sera libre.', 'Leave the table? Your seat will be free.')}
            partir={tr('Quitter', 'Leave')} rester={tr('Rester', 'Stay')}
            onPartir={quitterSalon} onRester={() => setConfirmQuit(false)}
          />
        )}
        <BandeauReseau etat={connectionStatus} />

        <Titre max={92} style={{ fontSize: corpsDuTitre(code ?? '', 92, { ligne: true }), whiteSpace: 'nowrap' }}>{code ?? ''}</Titre>
        {langueSalon(room) !== langueActuelle() && (
          <p style={{ ...phrase, margin: '8px 0 0' }}>
            {langueSalon(room) === 'en'
              ? tr('Cette partie se joue en anglais.', 'This game is played in English.')
              : tr('Cette partie se joue en français.', 'This game is played in French.')}
          </p>
        )}

        {/* ── LES MAINS ── */}
        <ul aria-label={tr('Joueurs', 'Players')} style={{ listStyle: 'none', margin: '18px 0 0', padding: 0, borderBottom: '2px solid' }}>
          {players.map(p => (
            <li key={p.player_id} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 62, borderTop: '2px solid', flexWrap: aRetirer === p.player_id ? 'wrap' : 'nowrap' }}>
              <span style={{ flex: '1 1 auto', minWidth: 0, padding: '4px 0 6px' }}>
                <span style={{ fontFamily: "'Bodoni Moda', serif", fontWeight: 900, fontSize: 30, lineHeight: 1.05, letterSpacing: '-0.035em', overflowWrap: 'anywhere' }}>{p.pseudo}</span>
                {room.host_id === p.player_id && <span style={{ ...phrase, fontSize: 16, marginLeft: 8 }}>{tr('tient la table', 'hosts')}</span>}
              </span>
              {aRetirer === p.player_id ? (
                <span style={{ display: 'flex', gap: 18 }}>
                  <button type="button" className="geste" autoFocus onClick={() => retirerMain(p.player_id)} aria-label={tr(`Retirer ${p.pseudo} de la table`, `Remove ${p.pseudo} from the table`)}>{tr('Retirer', 'Remove')}</button>
                  <button type="button" className="geste" onClick={() => setARetirer(null)}>{tr('Non', 'No')}</button>
                </span>
              ) : (
                <>
                  <span style={{ ...mono, flexShrink: 0, fontSize: 18, padding: '3px 9px 5px', background: p.is_ready ? 'var(--reve-ink)' : 'none', color: p.is_ready ? 'var(--reve-bg)' : 'inherit' }}>
                    {p.is_ready ? tr('Prêt', 'Ready') : tr('Pas encore', 'Not yet')}
                  </span>
                  {isHost && p.player_id !== user?.id && (
                    <button type="button" onClick={() => setARetirer(p.player_id)} aria-label={tr(`Retirer ${p.pseudo}`, `Remove ${p.pseudo}`)}
                      style={{ flexShrink: 0, width: 40, height: 44, padding: 0, border: 'none', background: 'none', color: 'inherit', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden stroke="currentColor" strokeWidth="2.4"><path d="M1 1l14 14M15 1 1 15" /></svg>
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
        {retraitImpossible && (
          <p role="alert" style={{ ...phrase, margin: '10px 0 0' }}>
            {tr("Retirer une main n'est pas encore possible sur ce serveur.", 'Removing a player is not available on this server yet.')}
          </p>
        )}
        {players.length < 2 && (
          <p style={{ ...phrase, fontSize: 21, lineHeight: 1.25, margin: '14px 0 0' }}>
            {tr('Il manque une main au moins. Envoie le lien de la table.', 'At least one more hand is needed. Send the link to the table.')}
          </p>
        )}
        {players.length >= 2 && (
          <button type="button" onClick={inviter} className="btn-second" style={{ borderTopWidth: 0 }}>
            {invite === 'partage' ? tr('Invitation envoyée', 'Invitation sent')
              : invite === 'copie' ? tr('Lien copié', 'Link copied')
              : tr('Inviter à la table', 'Invite to the table')}
          </button>
        )}
        {!mePlayer && !spectator && (
          <button type="button" className="btn-second" onClick={() => setSpectator(true)}>{tr('Rejoindre comme spectateur', 'Join as spectator')}</button>
        )}
        {spectators.length > 0 && (
          <p style={{ ...phrase, margin: '12px 0 0' }}>
            {tr('Regardent :', 'Watching:')} {spectators.map(s => s.pseudo).join(', ')}.
          </p>
        )}

        {/* ── LA PARTIE ── l'hôte la règle ; les autres la lisent. */}
        {isHost ? (
          <section style={{ borderTop: '2px solid', marginTop: 24, paddingBottom: 24 }}>
            <Titre niveau={2} max={44}>{tr('La partie', 'The game')}</Titre>

            {intitule(tr('Le cadavre', 'The corpse'))}
            <Choix
              libelle={tr('Mode', 'Mode')} valeur={room.mode} onChoix={mode => updateRoom({ mode })}
              options={[{ id: 'ecrit', label: tr('Écrit', 'Written') }, { id: 'dessin', label: tr('Dessiné', 'Drawn') }]}
            />

            {room.mode === 'ecrit' ? (
              <>
                {intitule(tr('Sa longueur', 'Its length'))}
                <Choix
                  libelle={tr('Structure', 'Structure')} valeur={room.structure_id} onChoix={structure_id => updateRoom({ structure_id })}
                  options={Object.entries(STRUCT_LABELS).map(([id, label]) => ({ id, label }))}
                />
                {sansCase > 0 && (
                  // Dit AVANT le lancement : une structure fixe ne s'allonge
                  // pas, et découvrir en pleine partie qu'on ne jouera pas est
                  // pire que de le lire ici.
                  <p role="status" style={{ ...phrase, margin: '10px 0 0' }}>
                    {sansCase === 1
                      ? tr(`${players.length} mains pour ${players.length - 1} morceaux : une main n'écrira pas.`, `${players.length} hands for ${players.length - 1} pieces: one hand will not write.`)
                      : tr(`${players.length} mains pour ${players.length - sansCase} morceaux : ${sansCase} mains n'écriront pas.`, `${players.length} hands for ${players.length - sansCase} pieces: ${sansCase} hands will not write.`)}
                  </p>
                )}
              </>
            ) : (
              <>
                {intitule(tr('Combien de bandes', 'How many bands'))}
                <div className="choix" {...groupeRadio(tr('Bandes', 'Bands'))}>
                  {[2, 3, 4, 5, 6, 7].map(n => (
                    <button key={n} type="button" {...optionRadio(room.nb_joueurs === n)} onClick={() => updateRoom({ nb_joueurs: n })}
                      className={room.nb_joueurs === n ? 'choix-option choix-retenue' : 'choix-option'} style={{ fontSize: 26 }}>
                      {n}
                    </button>
                  ))}
                </div>
                <p style={{ ...phrase, margin: '10px 0 0' }}>{tr('Une bande du corps par joueur attendu.', 'One band of the body per expected player.')}</p>
              </>
            )}

            {intitule(tr('Le temps d’un tour', 'Time per turn'))}
            <Choix
              libelle={tr('Durée par tour', 'Time per turn')} valeur={String(room.turn_seconds ?? 'libre')}
              onChoix={v => updateRoom({ turn_seconds: v === 'libre' ? null : Number(v) })}
              options={TURN_OPTIONS.map(o => ({ id: String(o.value ?? 'libre'), label: o.label }))}
            />

            {intitule(tr('La porte', 'The door'))}
            <Choix
              libelle={tr('Visibilité', 'Visibility')} valeur={room.is_public ? 'public' : 'prive'}
              onChoix={v => updateRoom({ is_public: v === 'public' })}
              options={[{ id: 'prive', label: tr('Privé', 'Private') }, { id: 'public', label: tr('Public', 'Public') }]}
            />
            <p style={{ ...phrase, margin: '10px 0 0' }}>
              {room.is_public
                ? tr('Visible dans les tables ouvertes : des inconnus peuvent s’asseoir.', 'Listed among the open tables: strangers may sit down.')
                : tr('Accessible uniquement par code ou par lien.', 'Accessible by code or link only.')}
            </p>
          </section>
        ) : (
          <p style={{ ...phrase, fontSize: 21, lineHeight: 1.3, margin: '18px 0 24px' }}>
            {room.mode === 'dessin'
              ? tr(`Un cadavre dessiné, en ${room.nb_joueurs} bandes.`, `A drawn corpse, in ${room.nb_joueurs} bands.`)
              : tr(`Un cadavre écrit, ${structure.toLowerCase()}.`, `A written corpse, ${structure.toLowerCase()}.`)}
            {room.turn_seconds ? tr(` ${minuterie} par tour.`, ` ${minuterie} per turn.`) : ''}
          </p>
        )}

        {/* ── CE QU'IL RESTE À FAIRE ── un seul geste à la fois : inviter, se
            dire prêt, commencer. */}
        <div style={{ marginTop: 'auto' }}>
          {mePlayer?.is_ready && !allReady && (
            <div className="gestes"><button type="button" className="geste" onClick={toggleReady}>{tr('Je ne suis plus prêt', 'I’m not ready any more')}</button></div>
          )}
        </div>
        <BarreAction>
          {!mePlayer ? (
            <Action disabled>{spectator ? tr('Tu regardes', 'You’re watching') : tr('La table joue', 'The table plays')}</Action>
          ) : players.length < 2 ? (
            <Action onClick={inviter} aria-label={tr('Inviter à la table', 'Invite to the table')} note={invite === 'copie' ? tr('lien copié', 'link copied') : invite === 'partage' ? tr('c’est envoyé', 'it’s sent') : tr('à la table', 'to the table')}>{tr('Inviter', 'Invite')}</Action>
          ) : !mePlayer.is_ready ? (
            <Action onClick={toggleReady}>{tr('Je suis prêt', 'I’m ready')}</Action>
          ) : isHost && allReady ? (
            <Action onClick={startGame} disabled={starting} note={starting ? tr('un instant…', 'one moment…') : tr('tout le monde est prêt', 'everyone is ready')}>{tr('Commencer', 'Begin')}</Action>
          ) : (
            <Action disabled note={allReady ? tr('que l’hôte lance', 'for the host') : attendus.map(p => p.pseudo).join(', ')}>{tr('On attend', 'Waiting')}</Action>
          )}
        </BarreAction>
      </div>
    </PageTransition>
  )
}
