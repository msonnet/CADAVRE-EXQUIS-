import { useState, useEffect, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import PageTransition from '../components/PageTransition'
import { useReve } from '../reve'
import { useAuth } from '../hooks/useAuth'
import { Action, BarreAction, EnTete, Titre } from '../components/Interface'
import AttenteReseau from '../components/AttenteReseau'
import QuestionBande from '../components/QuestionBande'
import { mono, phrase, rubrique } from '../lib/typo'
import { api } from '../lib/apiBase'
import { jetonOuIdentite } from '../lib/acces'
import { tr } from '../i18n'
import { lireEchos, publicationsDe } from '../lib/echos'
import { tetePublication, dateSignature, libelleEchos, estAnonyme, type Publication, type Echos } from '../lib/galerie'

const AVATAR_STYLES = [
  { id: 'surrealiste',     label: tr('Surréaliste', 'Surrealist') },
  { id: 'aquarelle',       label: tr('Aquarelle', 'Watercolor') },
  { id: 'fusain',          label: tr('Fusain', 'Charcoal') },
  { id: 'art_nouveau',     label: 'Art Nouveau' },
  { id: 'encre',           label: tr('Encre', 'Ink') },
  { id: 'expressionniste', label: tr('Expressionniste', 'Expressionist') },
]

async function genererAvatar(prompt: string, style: string): Promise<string | null> {
  try {
    const jeton = await jetonOuIdentite()
    if (!jeton) return null
    const r = await fetch(api('/api/avatar'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${jeton}`,
      },
      body: JSON.stringify({ prompt, style }),
    })
    if (!r.ok) return null
    const { url } = await r.json()
    return url ?? null
  } catch {
    return null
  }
}

export default function Profil() {
  const navigate = useNavigate()
  const encre = useReve()?.ambiance.ink ?? '#0f0805'

  const { user, profile, loading, saveProfile, deleteAccount } = useAuth()

  const [pseudo, setPseudo] = useState('')
  const [avatarPrompt, setAvatarPrompt] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [avatarStyle, setAvatarStyle] = useState('surrealiste')
  const [generatingAvatar, setGeneratingAvatar] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  async function supprimerCompte() {
    if (deleting) return
    setDeleting(true)
    setDeleteError(null)
    const err = await deleteAccount()
    setDeleting(false)
    if (err) { setDeleteError(err); return }
    navigate('/', { replace: true })
  }

  useEffect(() => {
    if (profile) {
      setPseudo(profile.pseudo)
      setAvatarPrompt(profile.avatar_prompt ?? '')
      setAvatarUrl(profile.avatar_url ?? null)
    }
  }, [profile])

  useEffect(() => {
    if (!loading && !user) navigate('/online')
  }, [loading, user, navigate])

  async function handleGenerateAvatar() {
    if (!avatarPrompt.trim()) return
    setGeneratingAvatar(true)
    setError(null)
    const url = await genererAvatar(avatarPrompt.trim(), avatarStyle)
    setAvatarUrl(url)
    if (!url) setError(tr("Génération d'avatar indisponible pour l'instant.", 'Avatar generation is unavailable right now.'))
    setGeneratingAvatar(false)
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!pseudo.trim()) return
    setSaving(true)
    setError(null)
    const err = await saveProfile(pseudo.trim(), avatarUrl ?? undefined, avatarPrompt.trim() || undefined)
    setSaving(false)
    if (err) { setError(err); return }
    navigate('/online')
  }

  // ── Tes publications ──
  //
  // Le Profil ne montrait qu'un portrait, un nom et la suppression : rien de
  // ce qu'on avait publié, et sa propre page `/u/…` n'était liée nulle part
  // sauf depuis une carte de la galerie. Lues par `author_id` — un pseudo
  // se change. Registre muet : la section ne s'affiche pas.
  const [publications, setPublications] = useState<Publication[] | null>(null)
  const [echosPub, setEchosPub] = useState<Record<string, Echos>>({})
  useEffect(() => {
    if (!user) return
    let annule = false
    publicationsDe(user.id).then(async rows => {
      if (annule || !rows) return
      setPublications(rows)
      const r = await lireEchos(rows.map(x => x.id))
      if (!annule && r) setEchosPub(r.echos)
    })
    return () => { annule = true }
  }, [user])

  if (loading) return <AttenteReseau />

  const nue = !!profile && estAnonyme(profile.pseudo)
  const filet = `2px solid ${encre}`

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
      <form onSubmit={handleSave} className="flex flex-col flex-1" style={{ position: 'relative', zIndex: 10 }}>
        <EnTete retour={tr('En ligne', 'Online')} onRetour={() => navigate('/online')} />
        <Titre max={88} style={{ marginBottom: 14 }}>{tr('Mon profil', 'My profile')}</Titre>

        {/* ── LE NOM ── */}
        <label htmlFor="profil-nom" style={{ ...mono, fontSize: 19 }}>{tr('Pseudonyme', 'Pen name')}</label>
        <input
          id="profil-nom" type="text" value={pseudo} onChange={e => setPseudo(e.target.value)}
          placeholder={tr('Ton nom de plume', 'Your pen name')} maxLength={30} required
          className="champ-carnet w-full" style={{ fontSize: 34 }}
        />

        {/* ── LE PORTRAIT ── */}
        <section style={{ marginTop: 26 }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'stretch' }}>
            <div style={{ width: 132, height: 132, flexShrink: 0, border: filet, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              {avatarUrl && !generatingAvatar
                ? <img src={avatarUrl} alt={tr('Ton portrait', 'Your portrait')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : <span aria-hidden className="titre-page" style={{ fontSize: 104, margin: 0, lineHeight: 0.8 }}>{pseudo[0]?.toUpperCase() || '?'}</span>}
            </div>
            <div style={{ minWidth: 0 }}>
              <h2 style={{ ...rubrique, margin: '0 0 4px' }}>{tr('Le portrait', 'The portrait')}</h2>
              <p style={{ ...phrase, fontSize: 17, lineHeight: 1.25, margin: 0 }}>
                {tr('Décris en quelques mots le personnage qui te représente. L’IA le peint.', 'Describe in a few words the character who represents you. The AI paints it.')}
              </p>
            </div>
          </div>
          <textarea
            value={avatarPrompt} onChange={e => setAvatarPrompt(e.target.value)} rows={2}
            placeholder={tr('un alchimiste aux yeux verts, une barbe de brume', 'an alchemist with green eyes, a beard of mist')}
            aria-label={tr('Description de ton avatar', 'Description of your avatar')}
            className="champ-carnet w-full" style={{ display: 'block', fontSize: 21, lineHeight: 1.25, marginTop: 12, resize: 'none' }}
          />
          <div className="choix-grille" style={{ marginTop: 16 }}>
            {AVATAR_STYLES.map(s => (
              <button key={s.id} type="button" aria-pressed={avatarStyle === s.id} onClick={() => setAvatarStyle(s.id)}>{s.label}</button>
            ))}
          </div>
          <button type="button" className="geste" onClick={handleGenerateAvatar} disabled={generatingAvatar || !avatarPrompt.trim()}>
            {generatingAvatar ? <span role="status">{tr('On le peint', 'Painting it')}<span className="points-attente" aria-hidden /></span> : tr('Peindre le portrait', 'Paint the portrait')}
          </button>
        </section>

        {error && <p role="alert" style={{ ...phrase, fontSize: 19, margin: '4px 0 0' }}>{error}</p>}

        {/* ── CE QU'ON A PUBLIÉ ── */}
        {profile && publications && (publications.length > 0 || !nue) && (
          <section aria-labelledby="titre-publications" style={{ borderTop: filet, marginTop: 18, paddingTop: 10 }}>
            <h2 id="titre-publications" style={{ ...rubrique, margin: '0 0 6px' }}>{tr('Tes publications', 'Your publications')}</h2>
            {publications.length === 0 && (
              <p style={{ ...phrase, lineHeight: 1.3, margin: '0 0 6px' }}>
                {tr('Rien encore en galerie. Un poème se publie depuis sa page, au recueil.', 'Nothing in the gallery yet. A poem is published from its page, in the collection.')}
              </p>
            )}
            {publications.map(it => {
              const l = libelleEchos(echosPub[it.id] ?? { lectures: it.views_count ?? 0, reactions: {} })
              return (
                <div key={it.id} data-publication style={{ borderTop: `1px solid ${encre}`, padding: '8px 0 11px' }}>
                  <p style={{ ...phrase, fontSize: 19, lineHeight: 1.2, margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {tetePublication(it)}
                  </p>
                  <p style={{ ...mono, fontSize: 16, margin: '3px 0 0' }}>{dateSignature(it.created_at)}{l ? ` · ${l}` : ''}</p>
                </div>
              )
            })}
            {!nue && (
              <button type="button" className="geste" onClick={() => navigate(`/u/${encodeURIComponent(profile.pseudo)}`)}>
                {tr('Ta page en galerie', 'Your gallery page')}
              </button>
            )}
          </section>
        )}

        {/* ── SUPPRESSION DE COMPTE (exigence App Store 5.1.1) ── */}
        {profile && (
          <div style={{ borderTop: filet, margin: '14px 0 18px' }}>
            {!confirmDelete ? (
              <button type="button" className="geste" onClick={() => setConfirmDelete(true)}>{tr('Supprimer mon compte', 'Delete my account')}</button>
            ) : (
              <QuestionBande
                libelle={tr('Supprimer le compte', 'Delete the account')}
                question={deleteError ?? tr('Ton profil et ton compte seront définitivement supprimés. Tes publications dans la galerie deviendront anonymes.', 'Your profile and your account will be permanently deleted. Your gallery publications will become anonymous.')}
                partir={deleting ? tr('Suppression…', 'Deleting…') : tr('Supprimer définitivement', 'Delete permanently')}
                rester={tr('Annuler', 'Cancel')}
                onPartir={supprimerCompte}
                onRester={() => { setConfirmDelete(false); setDeleteError(null) }}
              />
            )}
          </div>
        )}

        <BarreAction>
          <Action type="submit" disabled={saving || !pseudo.trim()} note={profile ? tr('ces changements', 'these changes') : tr('sous ce nom', 'under this name')}>
            {profile ? tr('Garder', 'Keep') : tr('Entrer', 'Enter')}
          </Action>
        </BarreAction>
      </form>
    </PageTransition>
  )
}
