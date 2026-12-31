import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import { Decor, useReve } from '../reve'
import { useAuth } from '../hooks/useAuth'
import { useSound } from '../hooks/useSound'
import { supabase } from '../lib/supabase'
import { EnTete } from '../components/Interface'
import { mono, rubrique } from '../lib/typo'
import { tr, langueActuelle } from '../i18n'
import { codeDeSalon, CLE_SALON_ATTENDU } from '../lib/invitation'
import { destinationDuCode, estExclu } from '../lib/salonEnLigne'

function genCode(): string {
  const adj = ['LOUP', 'CYGNE', 'CRABE', 'OURS', 'VACHE', 'TIGRE', 'AIGLE', 'SINGE', 'VIPÈRE', 'LAPIN', 'RENARD', 'HIBOU']
  const n = Math.floor(Math.random() * 90) + 10
  return `${adj[Math.floor(Math.random() * adj.length)]}-${n}`
}

type PublicRoom = {
  code: string
  mode: string
  structure_id: string
  nb_joueurs: number
  player_count: number
  langue?: string | null
}

/** Langue d'un salon — l'historique (colonne absente ou NULL) est français. */
function langueSalon(r: { langue?: string | null }): 'fr' | 'en' {
  return r.langue === 'en' ? 'en' : 'fr'
}

/** Insertion d'un salon avec langue — retombe sans la colonne si la
 *  migration n'est pas encore appliquée (le salon vaut alors 'fr'). */
async function insererRoom(row: Record<string, unknown>): Promise<{ error: unknown }> {
  const { error } = await supabase.from('rooms').insert({ ...row, langue: langueActuelle() })
  if (!error) return { error: null }
  const code = (error as { code?: string }).code
  if (code === 'PGRST204') return supabase.from('rooms').insert(row)
  return { error }
}

const MODE_LABEL: Record<string, string> = { ecrit: tr('Écrit', 'Written'), dessin: tr('Dessiné', 'Drawn') }
const STRUCT_SHORT: Record<string, string> = {
  'phrase-simple': '3 fragments',
  'phrase-etoffee': '5 fragments',
  'vers-libre': tr('libre', 'free'),
}

export default function Online() {
  const navigate = useNavigate()
  const seance = useReve()
  const c = seance?.colorSchema
  const accent = c?.hex ?? '#b22c20'
  const encre = c?.encre ?? '#0f0805'
  const btnText = seance?.ambiance.buttonText ?? '#0f0805'

  const { user, profile, loading, signInAnonymously, signOut } = useAuth()
  const { jouer } = useSound()

  const [pseudo, setPseudo] = useState('')

  // Arrivé par une invitation : le code est dans l'URL, ou retenu le temps
  // de passer par le profil. Dès que l'identité existe, le salon s'ouvre.
  const [params] = useSearchParams()
  const [salonAttendu] = useState<string | null>(() => {
    const c = codeDeSalon(params.get('salon'))
    try {
      if (c) sessionStorage.setItem(CLE_SALON_ATTENDU, c)
      return c ?? codeDeSalon(sessionStorage.getItem(CLE_SALON_ATTENDU))
    } catch { return c }
  })
  useEffect(() => {
    if (!salonAttendu || !user || !profile) return
    try { sessionStorage.removeItem(CLE_SALON_ATTENDU) } catch { /* ignore */ }
    navigate(`/salon/${salonAttendu}`, { replace: true })
  }, [salonAttendu, user, profile, navigate])
  const [joinError2, setJoinError2] = useState<string | null>(null)
  const [signingIn, setSigningIn] = useState(false)
  const [joinCode, setJoinCode] = useState('')
  const [joinError, setJoinError] = useState<string | null>(null)
  const [joining, setJoining] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [publicRooms, setPublicRooms] = useState<PublicRoom[]>([])
  const [loadingRooms, setLoadingRooms] = useState(false)
  const [liveConnected, setLiveConnected] = useState(false)

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)

  const fetchPublicRooms = useCallback(async () => {
    setLoadingRooms(true)
    try {
      const { data: rooms } = await supabase
        .from('rooms')
        .select('*')
        .eq('status', 'waiting')
        .eq('is_public', true)
        .order('created_at', { ascending: false })
        .limit(10)
      if (!rooms) { setPublicRooms([]); return }
      // Un salon ne mélange pas deux langues : la liste montre ceux de la langue active
      const memesLangue = (rooms as PublicRoom[]).filter(r => langueSalon(r) === langueActuelle())
      const withCounts = await Promise.all(memesLangue.map(async (r) => {
        const { count } = await supabase
          .from('room_players')
          .select('*', { count: 'exact', head: true })
          .eq('room_code', r.code)
        return { ...r, player_count: count ?? 0 }
      }))
      setPublicRooms(withCounts)
    } finally {
      setLoadingRooms(false)
    }
  }, [])

  // Souscription Realtime : la liste se met à jour seule dès qu'un salon
  // apparaît, se remplit ou passe en jeu — plus besoin du bouton ↺.
  useEffect(() => {
    if (!user || !profile) return
    fetchPublicRooms()

    const ch = supabase
      .channel('lobby-public')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: 'is_public=eq.true' }, () => {
        fetchPublicRooms()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_players' }, () => {
        fetchPublicRooms()
      })
      .subscribe(status => {
        setLiveConnected(status === 'SUBSCRIBED')
      })

    channelRef.current = ch
    return () => {
      ch.unsubscribe()
      setLiveConnected(false)
    }
  }, [user, profile, fetchPublicRooms])

  async function handleAnonymousJoin(e: React.FormEvent) {
    e.preventDefault()
    if (!pseudo.trim()) return
    setSigningIn(true)
    setJoinError2(null)
    const err = await signInAnonymously(pseudo.trim())
    setSigningIn(false)
    if (err) setJoinError2(err)
  }

  // Rejoindre en un clic : prend la première place disponible, ou crée un salon.
  async function handleQuickJoin() {
    if (!user || !profile) return
    jouer('clic')
    setJoining(true)
    setJoinError(null)
    try {
      const dispo = publicRooms.find(r => r.player_count < r.nb_joueurs)
      if (dispo) {
        navigate(`/salon/${dispo.code}`)
        return
      }
      // Aucune place disponible : créer un salon public et attendre des joueurs.
      const code = genCode()
      const { error } = await insererRoom({
        code, host_id: user.id, mode: 'ecrit',
        structure_id: 'phrase-simple', nb_joueurs: 3,
        status: 'waiting', is_public: true,
      })
      if (error) throw error
      navigate(`/salon/${code}`)
    } catch (err: any) {
      setJoinError(err?.message ?? tr('Impossible de rejoindre — réessaie.', 'Could not join — try again.'))
    } finally {
      setJoining(false)
    }
  }

  // Un salon qu'on crée est PRIVÉ : on l'ouvre pour des amis, à qui l'on
  // envoie son code. Il était public par défaut, si bien qu'un inconnu
  // pouvait s'asseoir à une table de famille avant que l'hôte ait compris
  // qu'elle était ouverte. L'hôte peut l'ouvrir au public depuis le salon.
  async function handleCreate() {
    if (!user || !profile) return
    jouer('clic')
    setCreating(true)
    setCreateError(null)
    try {
      const code = genCode()
      const { error } = await insererRoom({
        code, host_id: user.id, mode: 'ecrit',
        structure_id: 'phrase-simple', nb_joueurs: 3,
        status: 'waiting', is_public: false,
      })
      if (error) throw error
      navigate(`/salon/${code}`)
    } catch (err: any) {
      console.error('Erreur création salon:', err)
      setCreateError(err?.message ?? tr('Erreur lors de la création du salon.', 'Error while creating the room.'))
    } finally {
      setCreating(false)
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault()
    const code = joinCode.trim().toUpperCase()
    if (!code || !user || !profile) return
    jouer('clic')
    setJoining(true)
    setJoinError(null)
    try {
      const { data: room } = await supabase.from('rooms').select('*').eq('code', code).maybeSingle()
      if (!room) { setJoinError(tr('Salon introuvable — vérifie le code.', 'Room not found — check the code.')); setJoining(false); return }
      // Une main de la partie y revient par son code, même commencée : sa
      // place l'attend. Seuls les inconnus d'une partie en cours sont refusés.
      const { data: moi } = await supabase.from('room_players').select('id')
        .eq('room_code', code).eq('player_id', user.id).maybeSingle()
      const issue = destinationDuCode(code, room.status, !!moi, estExclu(room, user.id))
      if ('chemin' in issue) { navigate(issue.chemin); return }
      setJoinError(issue.refus === 'exclu'
        ? tr("L'hôte t'a retiré de cette table.", 'The host removed you from this table.')
        : issue.refus === 'termine'
          ? tr('Cette partie est terminée.', 'This game is over.')
          : tr('Cette partie a déjà commencé — seules ses mains peuvent y revenir.', 'This game has already started — only its own hands can come back.'))
      setJoining(false)
    } catch {
      setJoinError(tr('Impossible de rejoindre — réessaie.', 'Could not join — try again.'))
      setJoining(false)
    }
  }

  if (loading) {
    return (
      <PageTransition className="page-carnet flex items-center justify-center min-h-dvh">
        <span style={{ ...mono, fontSize: 15, color: accent, opacity: 0.8 }}>{tr('Chargement…', 'Loading…')}</span>
      </PageTransition>
    )
  }

  return (
    <PageTransition className="page-carnet flex flex-col min-h-dvh safe-top safe-bottom">
      <Decor variant="aide" />

      {/* ── Header ── */}
      <EnTete retour={tr('Retour', 'Back')} onRetour={() => navigate('/')}>
          {user && (
          <button
            onClick={signOut}
            style={{ ...mono, fontSize: 15, color: encre, opacity: 0.7, background: 'none', border: 'none', cursor: 'pointer' }}
          >
            {tr('Déconnexion', 'Sign out')}
          </button>
        )}
        </EnTete>

        <h1 className="titre-page" style={{ color: encre, marginBottom: 12 }}>
          {user ? tr('Mode en ligne', 'Online mode') : tr('Jouer à plusieurs', 'Play together')}
        </h1>

      {/* ── NOT LOGGED IN ── */}
      {!user && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          {salonAttendu && (
            <p role="status" style={{ ...mono, fontSize: 15, letterSpacing: '0.01em', color: accent, marginBottom: 14 }}>
              {tr(`On t'attend au salon ${salonAttendu}`, `You are expected at room ${salonAttendu}`)}
            </p>
          )}
          <p style={{ fontFamily: "'Playfair Display', serif", fontSize: 17, color: encre, opacity: 0.85, lineHeight: 1.65, marginBottom: 28 }}>
            {tr("Chaque joueur sur son propre appareil. Tu composes un cadavre exquis à plusieurs, chacun ignorant ce qu'ont écrit les autres. La révélation est collective.", 'Each player on their own device. You compose an exquisite corpse together, each unaware of what the others have written. The reveal is collective.')}
          </p>

          <div style={{ ...rubrique, color: encre, marginBottom: 12 }}>
            {tr('Ton nom de plume', 'Your pen name')}
          </div>

          <form onSubmit={handleAnonymousJoin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input
              type="text"
              value={pseudo}
              onChange={e => setPseudo(e.target.value)}
              placeholder={tr("ex : L'Étranger, Séraphine, le Muet…", 'e.g. The Stranger, Seraphine, the Mute…')}
              aria-label={tr('Pseudonyme', 'Pen name')}
              maxLength={30}
              required
              autoFocus
              className="champ-net"
            />
            {joinError2 && (
              <p style={{ ...mono, fontSize: 15, color: '#b22c20', marginTop: -4 }}>{joinError2}</p>
            )}
            <button
              type="submit"
              disabled={signingIn || !pseudo.trim()}
              className="btn-primaire btn-attente w-full"
            >
              {signingIn ? tr('Connexion…', 'Signing in…') : tr('Entrer dans le jeu', 'Enter the game')}
            </button>
          </form>
        </motion.div>
      )}

      {/* ── LOGGED IN BUT NO PROFILE ── */}
      {user && !profile && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <p style={{ fontFamily: "'Playfair Display', serif", fontSize: 17, color: encre, opacity: 0.85, marginBottom: 20 }}>
            {tr('Connecté. Crée ton profil pour continuer.', 'Signed in. Create your profile to continue.')}
          </p>
          <button
            onClick={() => navigate('/profil')}
            className="btn-primaire w-full"
          >
            {tr('Créer mon profil', 'Create my profile')} →
          </button>
        </motion.div>
      )}

      {/* ── LOGGED IN WITH PROFILE ── */}
      {user && profile && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

          {/* Profil courant */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 0', borderBottom: `0.5px solid ${encre}20` }}>
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.pseudo}
                style={{ width: 48, height: 48, borderRadius: 3, objectFit: 'cover', border: `1px solid ${accent}40` }}
              />
            ) : (
              <div style={{ width: 48, height: 48, borderRadius: 3, background: `${accent}20`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontFamily: "'Bodoni Moda', serif", fontWeight: 900, fontSize: 22, color: accent }}>
                  {profile.pseudo[0]?.toUpperCase()}
                </span>
              </div>
            )}
            <div>
              <div style={{ fontFamily: "'Bodoni Moda', serif", fontWeight: 700, fontSize: 21, letterSpacing: '-0.01em', color: encre }}>{profile.pseudo}</div>
              <button
                onClick={() => navigate('/profil')}
                style={{ ...mono, fontSize: 15, color: accent, opacity: 0.8, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
              >
                {tr('Modifier le profil', 'Edit profile')}
              </button>
            </div>
          </div>

          {/* ── REJOINDRE EN UN CLIC ── */}
          <div>
            <button
              onClick={handleQuickJoin}
              disabled={joining}
              className="btn-primaire w-full"
            >
              {joining
                ? tr('Recherche…', 'Searching…')
                : publicRooms.some(r => r.player_count < r.nb_joueurs)
                  ? tr(
                      `Rejoindre · ${publicRooms.filter(r => r.player_count < r.nb_joueurs).length} place${publicRooms.filter(r => r.player_count < r.nb_joueurs).length > 1 ? 's' : ''} libre${publicRooms.filter(r => r.player_count < r.nb_joueurs).length > 1 ? 's' : ''}`,
                      `Join · ${publicRooms.filter(r => r.player_count < r.nb_joueurs).length} open seat${publicRooms.filter(r => r.player_count < r.nb_joueurs).length > 1 ? 's' : ''}`
                    )
                  : tr('Ouvrir une table publique', 'Open a public table')}
            </button>
            {joinError && (
              <p style={{ ...mono, fontSize: 15, color: '#b22c20', marginTop: 8 }}>{joinError}</p>
            )}
            <p style={{ fontFamily: "'Playfair Display', serif", fontSize: 17, color: encre, opacity: 0.55, marginTop: 8, lineHeight: 1.5 }}>
              {publicRooms.some(r => r.player_count < r.nb_joueurs)
                ? tr('Tu rejoins la première partie disponible.', 'You join the first available game.')
                : tr("Aucune partie ouverte — un salon public est créé pour toi, d'autres pourront rejoindre.", 'No open game — a public room is created for you; others can join.')}
            </p>
          </div>

          {/* ── PARTIES OUVERTES (liste détaillée) ── */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <div style={{ ...rubrique, color: encre }}>
                {tr('Parties ouvertes', 'Open games')}
              </div>
              {/* Indicateur de connexion temps réel */}
              <motion.div
                animate={liveConnected ? { opacity: [1, 0.4, 1] } : { opacity: 0.25 }}
                transition={liveConnected ? { duration: 2, repeat: Infinity, ease: 'easeInOut' } : {}}
                style={{
                  width: 7, height: 7, borderRadius: '50%',
                  background: liveConnected ? '#4caf50' : encre,
                  flexShrink: 0,
                }}
                title={liveConnected ? tr('Mise à jour en direct', 'Live updates') : tr('Connexion…', 'Connecting…')}
              />
            </div>
            {loadingRooms && publicRooms.length === 0 ? (
              <p style={{ ...mono, fontSize: 15, color: encre, opacity: 0.5 }}>{tr('Recherche…', 'Searching…')}</p>
            ) : publicRooms.length === 0 ? (
              <p style={{ fontFamily: "'Playfair Display', serif", fontSize: 17, color: encre, opacity: 0.65, lineHeight: 1.5 }}>
                {tr("Aucune partie ouverte pour l'instant.", 'No open games at the moment.')}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {publicRooms.map((r) => {
                  const placesDispo = r.player_count < r.nb_joueurs
                  return (
                    <motion.button
                      key={r.code}
                      onClick={() => { jouer('clic'); navigate(`/salon/${r.code}`) }}
                      whileTap={{ scale: 0.98 }}
                      className="feuille"
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '14px 16px', width: '100%', opacity: placesDispo ? 1 : 0.6,
                      }}
                    >
                      <div>
                        <div style={{ fontFamily: "'Bodoni Moda', serif", fontWeight: 900, fontSize: 24, lineHeight: 1, letterSpacing: '-0.01em', color: encre, marginBottom: 3 }}>
                          {r.code}
                        </div>
                        <div style={{ ...mono, fontSize: 15, color: accent, letterSpacing: '0.01em' }}>
                          {MODE_LABEL[r.mode] ?? r.mode} · {STRUCT_SHORT[r.structure_id] ?? r.structure_id}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ ...mono, fontSize: 15, color: placesDispo ? accent : encre, fontWeight: 700 }}>
                          {r.player_count}/{r.nb_joueurs}
                        </div>
                        <div style={{ ...mono, fontSize: 15, color: encre, opacity: 0.5 }}>
                          {placesDispo ? tr('Rejoindre', 'Join') : tr('Complet', 'Full')}
                        </div>
                      </div>
                    </motion.button>
                  )
                })}
              </div>
            )}
          </div>

          {/* ── ENTRE AMIS — un salon privé, toujours proposé ── */}
          {(
            <div>
              <div style={{ ...rubrique, color: encre, marginBottom: 10 }}>
                {tr('Entre amis', 'With friends')}
              </div>
              <p style={{ fontFamily: "'Playfair Display', serif", fontSize: 17, color: encre, opacity: 0.85, marginBottom: 14, lineHeight: 1.5 }}>
                {tr("Un salon privé : seuls ceux à qui tu envoies son code s'y assoient. Tu pourras l'ouvrir au public depuis le salon.", 'A private room: only those you send its code to can sit down. You can open it to the public from the room.')}
              </p>
              <button
                onClick={handleCreate}
                disabled={creating}
                className="btn-second"
              >
                {creating ? tr('Création…', 'Creating…') : tr('Créer un salon privé', 'Create a private room')}
              </button>
              {createError && (
                <p style={{ ...mono, fontSize: 15, color: '#b22c20', marginTop: 8 }}>{createError}</p>
              )}
            </div>
          )}

          {/* ── REJOINDRE PAR CODE ── */}
          <div>
            <div style={{ ...rubrique, color: encre, marginBottom: 10 }}>
              {tr('Rejoindre par code', 'Join by code')}
            </div>
            <form onSubmit={handleJoin} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input
                type="text"
                value={joinCode}
                onChange={e => setJoinCode(e.target.value)}
                placeholder="LOUP-42"
                aria-label={tr('Code du salon', 'Room code')}
                maxLength={12}
                autoCapitalize="characters"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="go"
                className="champ-net"
              />
              {joinError && (
                <p style={{ ...mono, fontSize: 15, color: '#b22c20' }}>{joinError}</p>
              )}
              <button
                type="submit"
                disabled={joining || !joinCode.trim()}
                className="btn-second"
              >
                {joining ? tr('Recherche…', 'Searching…') : tr('Rejoindre', 'Join')}
              </button>
            </form>
          </div>

        </motion.div>
      )}
    </PageTransition>
  )
}
