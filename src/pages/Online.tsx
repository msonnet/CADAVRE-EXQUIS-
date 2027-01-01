import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import PageTransition from '../components/PageTransition'
import { gravure } from '../reve'
import AttenteReseau from '../components/AttenteReseau'
import { useAuth } from '../hooks/useAuth'
import { useSound } from '../hooks/useSound'
import { useClavierOuvert } from '../hooks/useClavierOuvert'
import { supabase } from '../lib/supabase'
import { Action, BarreAction, EnTete, Titre } from '../components/Interface'
import { mono, phrase } from '../lib/typo'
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
  'phrase-simple': tr('3 morceaux', '3 pieces'),
  'phrase-etoffee': tr('5 morceaux', '5 pieces'),
  'vers-libre': tr('libre', 'free'),
}

export default function Online() {
  const serre = useClavierOuvert()
  const navigate = useNavigate()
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
      setJoinError(err?.message ?? tr('Impossible de rejoindre. Réessaie.', 'Could not join. Try again.'))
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
      if (!room) { setJoinError(tr('Salon introuvable. Vérifie le code.', 'Room not found. Check the code.')); setJoining(false); return }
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
          : tr('Cette partie a déjà commencé. Seules ses mains peuvent y revenir.', 'This game has already started. Only its own hands can come back.'))
      setJoining(false)
    } catch {
      setJoinError(tr('Impossible de rejoindre. Réessaie.', 'Could not join. Try again.'))
      setJoining(false)
    }
  }

  if (loading) return <AttenteReseau />

  const erreur = (texte: string | null) => texte && (
    <p role="alert" style={{ ...phrase, margin: '10px 0 0' }}>{texte}</p>
  )
  const libres = publicRooms.filter(r => r.player_count < r.nb_joueurs).length

  // ── Sans nom ── on en prend un, et l'on entre.
  if (!user) {
    return (
      <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
        <form onSubmit={handleAnonymousJoin} style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
          <EnTete retour={tr('Accueil', 'Home')} onRetour={() => navigate('/')}>
            <span>{tr('En ligne', 'Online')}</span>
          </EnTete>
          <Titre max={serre ? 40 : 74}>{tr('Chacun son téléphone', 'One phone each')}</Titre>
          {salonAttendu && (
            <p role="status" style={{ ...mono, alignSelf: 'flex-start', fontSize: 21, lineHeight: 1.15, margin: '14px 0 0', padding: '6px 12px 8px', background: 'var(--reve-ink)', color: 'var(--reve-bg)' }}>
              {tr(`On t'attend au salon ${salonAttendu}`, `You are expected at room ${salonAttendu}`)}
            </p>
          )}
          {/* Clavier ouvert, il ne reste que le nom et « Entrer » au-dessus des touches. */}
          {serre ? <div style={{ height: 18 }} /> : (
            <p style={{ ...phrase, fontSize: 20, lineHeight: 1.3, margin: '16px 0 22px', maxWidth: '17em' }}>
              {tr('Chaque main écrit sans voir les autres. Le poème s’ouvre chez tout le monde en même temps.', 'Each hand writes without seeing the others. The poem opens for everyone at once.')}
            </p>
          )}
          <label htmlFor="nom-de-plume" style={{ ...mono, fontSize: 21 }}>{tr('Ton nom de plume', 'Your pen name')}</label>
          <input
            id="nom-de-plume" type="text" value={pseudo} onChange={e => setPseudo(e.target.value)}
            placeholder={tr('Séraphine', 'Seraphine')} aria-label={tr('Pseudonyme', 'Pen name')}
            maxLength={30} required autoFocus className="champ-carnet"
          />
          {erreur(joinError2)}
          <div aria-hidden style={{ position: 'relative', flex: serre ? undefined : '1 1 0', minHeight: serre ? 0 : 60, overflow: 'hidden', margin: '14px calc(-1 * var(--marge)) 0' }}>
            <img src={gravure('main')} alt="" draggable={false} style={{ position: 'absolute', right: '4%', top: 0, width: 'min(300px, 70vw)', transform: 'rotate(4deg)' }} />
          </div>
          <BarreAction style={serre ? { marginTop: 0 } : undefined}>
            <Action type="submit" disabled={signingIn || !pseudo.trim()} note={signingIn ? tr('connexion…', 'signing in…') : tr('sous ce nom', 'under this name')}>
              {tr('Entrer', 'Enter')}
            </Action>
          </BarreAction>
        </form>
      </PageTransition>
    )
  }

  if (!profile) {
    return (
      <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
        <EnTete retour={tr('Accueil', 'Home')} onRetour={() => navigate('/')} />
        <Titre max={74}>{tr('Il te faut un nom', 'You need a name')}</Titre>
        <p style={{ ...phrase, fontSize: 21, lineHeight: 1.3, margin: '16px 0 0' }}>
          {tr('Crée ton profil : la table saura qui tu es.', 'Create your profile, so the table knows who you are.')}
        </p>
        <div style={{ flex: 1 }} />
        <BarreAction><Action onClick={() => navigate('/profil')} note={tr('mon profil', 'my profile')}>{tr('Créer', 'Create')}</Action></BarreAction>
      </PageTransition>
    )
  }

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
        <EnTete retour={tr('Accueil', 'Home')} onRetour={() => navigate('/')}>
          <button type="button" className="entete-retour" style={{ paddingInline: '12px 0' }} onClick={() => navigate('/profil')} aria-label={tr(`${profile.pseudo}, modifier le profil`, `${profile.pseudo}, edit profile`)}>
            {profile.pseudo}
          </button>
        </EnTete>
        <Titre max={74}>{tr('Chacun son téléphone', 'One phone each')}</Titre>

        {/* ── ENTRE AMIS ── le code qu'on t'a donné, ou une table à toi. */}
        <form onSubmit={handleJoin} style={{ marginTop: 20 }}>
          <label htmlFor="code-salon" style={{ ...mono, fontSize: 21 }}>{tr('On t’a donné un code ?', 'Were you given a code?')}</label>
          <div style={{ display: 'flex', alignItems: 'stretch', gap: 0, marginTop: 6 }}>
            <input
              id="code-salon" type="text" value={joinCode} onChange={e => setJoinCode(e.target.value)}
              placeholder="LOUP-42" aria-label={tr('Code du salon', 'Room code')} maxLength={12}
              autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="go"
              className="champ-net" style={{ flex: 1, minWidth: 0 }}
            />
            <button type="submit" disabled={joining || !joinCode.trim()}
              style={{ ...mono, fontSize: 21, padding: '0 20px 2px', border: '2px solid var(--reve-ink)', background: 'var(--reve-ink)', color: 'var(--reve-bg)', cursor: 'pointer', opacity: 1 }}>
              {joining ? tr('Un instant', 'One moment') : tr('Rejoindre', 'Join')}
            </button>
          </div>
          {erreur(joinError)}
        </form>

        <button type="button" className="btn-second" onClick={handleCreate} disabled={creating} style={{ marginTop: 22, flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}
          aria-label={tr('Créer un salon privé', 'Create a private room')}>
          <span>{creating ? tr('Création…', 'Creating…') : tr('Créer un salon privé', 'Create a private room')}</span>
          <span style={{ ...phrase, fontSize: 17 }}>{tr('seuls ceux qui ont le code s’y assoient', 'only those with the code can sit down')}</span>
        </button>
        {erreur(createError)}

        {/* ── LES TABLES OUVERTES ── */}
        <section className="double-filet sommaire" style={{ marginTop: 6 }}>
          <h2 className="sommaire-titre">{tr('Tables ouvertes', 'Open tables')}</h2>
          {publicRooms.length === 0 ? (
            <p role="status" style={{ ...phrase, margin: '0 0 18px' }}>
              {loadingRooms
                ? <>{tr('On regarde', 'Looking')}<span className="points-attente" aria-hidden /></>
                : tr('Aucune pour l’instant. Ouvre la tienne, d’autres s’y assoiront.', 'None for now. Open yours, others will sit down.')}
            </p>
          ) : publicRooms.map(r => {
            const libre = r.player_count < r.nb_joueurs
            return (
              <button
                key={r.code} type="button" className="sommaire-ligne" onClick={() => { jouer('clic'); navigate(`/salon/${r.code}`) }}
                style={{ display: 'flex', width: '100%', alignItems: 'baseline', justifyContent: 'space-between', gap: 14, textAlign: 'left' }}
              >
                <span>
                  <span style={{ display: 'block', fontFamily: "'Bodoni Moda', serif", fontWeight: 900, fontSize: 28, lineHeight: 1, letterSpacing: '-0.03em' }}>{r.code}</span>
                  <span style={{ ...mono, fontSize: 16 }}>{MODE_LABEL[r.mode] ?? r.mode}{r.mode !== 'dessin' && `, ${STRUCT_SHORT[r.structure_id] ?? r.structure_id}`}</span>
                </span>
                <span style={{ ...mono, fontSize: 21, whiteSpace: 'nowrap' }}>
                  {libre
                    ? `${r.player_count} ${tr('sur', 'of')} ${r.nb_joueurs}`
                    : tr('Complet', 'Full')}
                </span>
              </button>
            )
          })}
          {!liveConnected && publicRooms.length > 0 && (
            <p style={{ ...mono, fontSize: 15, margin: '8px 0 0' }}>{tr('Connexion à la liste…', 'Connecting to the list…')}</p>
          )}
        </section>

        <div style={{ marginTop: 'auto' }}>
          <div className="gestes">
            <button type="button" className="geste" onClick={signOut}>{tr('Déconnexion', 'Sign out')}</button>
          </div>
        </div>
        <BarreAction>
          <Action
            onClick={handleQuickJoin} disabled={joining}
            note={joining ? tr('recherche…', 'searching…') : libres
              ? tr(`${libres} place${libres > 1 ? 's' : ''} libre${libres > 1 ? 's' : ''}`, `${libres} open seat${libres > 1 ? 's' : ''}`)
              : tr('une table publique', 'a public table')}
          >
            {libres ? tr('S’asseoir', 'Sit down') : tr('Ouvrir', 'Open')}
          </Action>
        </BarreAction>
      </div>
    </PageTransition>
  )
}
