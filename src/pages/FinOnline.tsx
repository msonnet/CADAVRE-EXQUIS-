import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import { cadavreDuPoeme, useReve } from '../reve'
import AttenteReseau from '../components/AttenteReseau'
import CouvertureDuPli from '../components/CouvertureDuPli'
import DessinEnPied from '../components/DessinEnPied'
import ImagePleinEcran from '../components/ImagePleinEcran'
import SoldeEncrier from '../components/SoldeEncrier'
import { papierDeLAffiche } from '../lib/papier'
import { useAuth } from '../hooks/useAuth'
import { useSound } from '../hooks/useSound'
import { supabase } from '../lib/supabase'
import { getStructure, reconstruirePoeme } from '../structures'
import { corrigerAccords } from '../api/corriger'
import { genererIllustration } from '../api/illustration'
import { lireLeDessin } from '../api/lectureDessin'
import MurAbonnement from '../components/MurAbonnement'
import type { Refus } from '../lib/acces'
import { partagerStory, partagerVideoStory } from '../utils/partager'
import RevealAssemblageTexte from '../components/RevealAssemblageTexte'
import PoemeDevoile from '../components/PoemeDevoile'
import RevealDessin from '../components/RevealDessin'
import { vibrer } from '../utils/haptics'
import { sauvegarderDessin, garderSiAbsent, sauvegarderIllustration, marquerPublie, chargerPoeme, chargerDessin } from '../db'
import { publierPoeme, publierDessin, PublicationRefusee } from '../lib/publier'
import { poemeDuSalon, idSalon, idDessinSalon } from '../lib/versRecueil'
import type { DessinCadavre, LienPublication, Poeme } from '../types'
import BoutonRecolte from '../components/BoutonRecolte'
import { Action, BarreAction, EnTete, Titre } from '../components/Interface'
import { mono, phrase, rubrique } from '../lib/typo'
import { attribution, cousuPar, libelleMains, nomAffiche } from '../lib/attribution'
import { lignesDuFeuillet } from '../lib/plis'
import { tr, langueActuelle } from '../i18n'
import { partieDuCorps } from '../lib/corps'

// Lu à l'appel, comme dans PoemeDevoile : le réglage peut changer en cours de route.
const mouvementReduit = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

type Room = { code: string; host_id: string | null; mode: string; structure_id: string; nb_joueurs: number; status: string; turn_seconds: number | null; langue?: string | null }

/** Langue d'un salon — l'historique (colonne absente ou NULL) est français. */
function langueSalon(r: { langue?: string | null }): 'fr' | 'en' {
  return r.langue === 'en' ? 'en' : 'fr'
}
type RoomPlayer = { player_id: string; pseudo: string; avatar_url: string | null; order_index: number | null }
type Contribution = { case_index: number; texte: string; player_id: string; voice_name?: string | null }
type BandeData = { imageDataUrl: string; lowestDrawnFraction: number; width: number; height: number; dpr: number }

const RACCORD_H = 80
const CANVAS_BG = '#fdf8f2'

// Rend aussi les coutures — le dévoilement s'y arrête (`devoilementDessin.ts`).
async function assemblerDessin(bandes: BandeData[]): Promise<{ url: string; coutures: number[] }> {
  if (bandes.length === 0) return { url: '', coutures: [] }
  const w = bandes[0].width
  const dpr = bandes[0].dpr ?? 1
  const RACCORD_H_phys = RACCORD_H * dpr
  const MARGE_phys = 24 * dpr

  const lowestYs = bandes.map(b => Math.min(
    Math.ceil(b.lowestDrawnFraction * b.height) + MARGE_phys,
    b.height,
  ))
  lowestYs[0] = Math.max(lowestYs[0], RACCORD_H_phys + MARGE_phys)

  const totalH = lowestYs[0] + lowestYs.slice(1).reduce((s, y) => s + Math.max(y - RACCORD_H_phys, MARGE_phys), 0)

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = totalH
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = CANVAS_BG
  ctx.fillRect(0, 0, w, totalH)

  let assembledY = 0
  const coutures: number[] = []
  for (let i = 0; i < bandes.length; i++) {
    const bande = bandes[i]
    const cropH = lowestYs[i]
    if (i > 0) coutures.push(assembledY / totalH)
    await new Promise<void>(res => {
      const img = new Image()
      img.onload = () => {
        const drawY = i === 0 ? 0 : assembledY - RACCORD_H_phys
        ctx.drawImage(img, 0, 0, bande.width, cropH, 0, drawY, w, cropH)
        assembledY = i === 0 ? cropH : drawY + cropH
        res()
      }
      img.src = bande.imageDataUrl
    })
  }
  return { url: canvas.toDataURL('image/png'), coutures }
}

const STYLES = [
  { id: 'aquarelle', label: tr('Aquarelle', 'Watercolor') },
  { id: 'fusain', label: tr('Fusain', 'Charcoal') },
  { id: 'huile', label: tr('Huile', 'Oil') },
  { id: 'encre', label: tr('Encre', 'Ink') },
  { id: 'collage_surrealiste', label: tr('Collage', 'Collage') },
  { id: 'hyperrealisme', label: tr('Hyperréalisme', 'Hyperrealism') },
  { id: 'libre', label: tr('Libre', 'Free') },
]

export default function FinOnline() {
  const { code } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const seance = useReve()
  const encre = seance?.ambiance.ink ?? '#0f0805'
  const bg = seance?.ambiance.bg ?? '#f0e4cc'

  const { user, profile, loading: authLoading } = useAuth()
  const { jouer } = useSound()

  const [room, setRoom] = useState<Room | null>(null)
  const [players, setPlayers] = useState<RoomPlayer[]>([])
  const [contributions, setContributions] = useState<Contribution[]>([])

  // Écrit mode
  const [texteCorrige, setTexteCorrige] = useState<string | null>(null)
  const correctionPromise = useRef<Promise<string> | null>(null)
  const [texteAssemble, setTexteAssemble] = useState<string>('')
  const [illustrationUrl, setIllustrationUrl] = useState<string | null>(null)
  const [styleChoisi, setStyleChoisi] = useState<string | null>(null)
  const [generatingIllus, setGeneratingIllus] = useState(false)
  const [erreurIllus, setErreurIllus] = useState<string | null>(null)
  const [showCoutures, setShowCoutures] = useState(false)
  // Le feuillet du salon tel que le recueil le garde : c'est lui qui signe
  // les vers qu'on récolte ici, pour qu'un vers gardé au salon porte la même
  // couture que s'il l'avait été depuis le recueil.
  const [feuilletSalon, setFeuilletSalon] = useState<Poeme | null>(null)
  const [pleinEcranIllus, setPleinEcranIllus] = useState(false)
  const [panneauImage, setPanneauImage] = useState(false)

  // Dessin mode
  const [imageAssemblee, setImageAssemblee] = useState<string>('')
  const [texteVision, setTexteVision] = useState<string>('')
  const [loadingDessin, setLoadingDessin] = useState(false)
  const [lectureEnCours, setLectureEnCours] = useState(false)
  const [couturesDessin, setCouturesDessin] = useState<number[]>([])
  const [erreurVision, setErreurVision] = useState(false)
  const [refus, setRefus] = useState<Refus | null>(null)
  const [pleinEcranDessin, setPleinEcranDessin] = useState(false)
  const [sauvegardeDessin_, setSauvegardeDessin] = useState(false)

  const [revealReady, setRevealReady] = useState(false)
  // Le rideau SORTI, puis le dernier mot posé — comme en fin de partie
  // locale (`FinDePartie`) : le poème parle avant tout le reste, et le titre
  // du rideau ne traverse plus le poème pendant sa sortie.
  const [rideauLeve, setRideauLeve] = useState(false)
  const [poemeFini, setPoemeFini] = useState(false)
  const titreRef = useRef<HTMLHeadingElement>(null)
  const [revealDessinJoue, setRevealDessinJoue] = useState(false)
  const [publishingGallery, setPublishingGallery] = useState(false)
  const [publishedGallery, setPublishedGallery] = useState(false)
  const [refusGalerie, setRefusGalerie] = useState(false)
  const [lienDessin, setLienDessin] = useState<LienPublication | null>(null)
  const [partageEnCours, setPartageEnCours] = useState(false)

  const load = useCallback(async () => {
    if (!code || !user) return
    const { data: r } = await supabase.from('rooms').select('*').eq('code', code).single()
    if (!r) { navigate('/online'); return }
    setRoom(r)

    const { data: ps } = await supabase.from('room_players').select('*').eq('room_code', code).order('order_index')
    setPlayers((ps ?? []) as RoomPlayer[])

    const { data: cs } = await supabase.from('contributions').select('*').eq('room_code', code).order('case_index')
    const cList = (cs ?? []) as Contribution[]
    setContributions(cList)

    if (r.mode === 'ecrit' && cList.length > 0) {
      const structure = getStructure(r.structure_id, langueSalon(r))
      const caseMap = new Map(cList.map(c => [c.case_index, c.texte]))
      const fakeCases = structure.cases.map((def, i) => ({
        numero: i + 1, fonction: def.fonction, consigne: def.consigne,
        auteur: 'humain' as const, texte: caseMap.get(i) ?? '', ts: Date.now(),
      }))
      const brut = reconstruirePoeme(fakeCases, structure)
      setTexteAssemble(brut)
      // Le salon s'efface la nuit venue ; le poème, lui, reste au recueil,
      // avec les noms des mains qui l'ont écrit.
      garderSiAbsent(poemeDuSalon({
        code, structureId: r.structure_id, contributions: cList,
        pseudos: new Map(((ps ?? []) as RoomPlayer[]).map(p => [p.player_id, p.pseudo])),
        moi: user.id, fonctions: structure.cases.map(d => d.fonction),
      }))
        // Le feuillet SAIT s'il a été publié : `publishedGallery` repartait
        // de `false` à chaque montage, si bien que recharger la page de fin,
        // ou y revenir par l'historique, rendait « ✦ GALERIE » — et le poème
        // du salon repartait en galerie une seconde fois.
        .then(() => chargerPoeme(idSalon(code)))
        .then(f => {
          if (f) setFeuilletSalon(f)
          if (f?.publication) setPublishedGallery(true)
        })
        .catch(() => { /* stockage refusé : la page de fin reste lisible */ })
      let cancelled = false
      const blocs = structure.cases.map((def, i) => ({
        texte: caseMap.get(i) ?? '',
        type: def.type,
      }))
      const p = corrigerAccords(brut, r.structure_id, blocs, langueSalon(r))
      correctionPromise.current = p
      p.then(t => { if (!cancelled) setTexteCorrige(t) })
      return () => { cancelled = true }
    }

    if (r.mode === 'dessin' && cList.length > 0) {
      setLoadingDessin(true)
      // Même mémoire pour le dessin, par son feuillet à identifiant stable.
      chargerDessin(idDessinSalon(code)).then(f => {
        if (!f) return
        setSauvegardeDessin(true)
        if (f.publication) { setPublishedGallery(true); setLienDessin(f.publication) }
      }).catch(() => {})
      const bandes: BandeData[] = cList
        .sort((a, b) => a.case_index - b.case_index)
        .map(c => {
          try { return JSON.parse(c.texte) as BandeData }
          catch { return { imageDataUrl: c.texte, lowestDrawnFraction: 0.9, width: 600, height: 400, dpr: 1 } }
        })
      const { url: img, coutures: c } = await assemblerDessin(bandes)
      setImageAssemblee(img)
      setCouturesDessin(c)
      // Le dessin se montre dès qu'il est assemblé ; la lecture suit.
      setLoadingDessin(false)
      setLectureEnCours(true)
      const { texte, refus: refuse } = await lireLeDessin(img)
      setLectureEnCours(false)
      if (refuse) setRefus(refuse)
      else if (!texte) setErreurVision(true)
      setTexteVision(texte)
    }
  }, [code, user, navigate])

  useEffect(() => {
    if (!authLoading && !user) { navigate('/online'); return }
    if (!authLoading && user) load()
  }, [authLoading, user, load])

  // Subscribe to "rejouer" broadcast
  useEffect(() => {
    if (!code) return
    const channel = supabase.channel(`fin-online-${code}`)
      .on('broadcast', { event: 'rejouer' }, (payload) => {
        const newCode = payload.payload?.newCode as string | undefined
        if (newCode) navigate(`/salon/${newCode}`)
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [code, navigate])

  // Mode dessin : rideau temporisé (l'assemblage du dessin suit). Mode écrit : la séquence de convergence pilote elle-même le dévoilement.
  useEffect(() => {
    if (room?.mode === 'dessin') {
      const t = setTimeout(() => setRevealReady(true), 3000)
      return () => clearTimeout(t)
    }
  }, [room?.mode])

  // Le dessin se déplie en silence (« définitivement le son ne me convient
  // pas », 11 novembre) ; chaque pli posé vibre. Le mode écrit garde sa séquence.

  // Le filet, si la sortie du rideau ne prévient pas (onglet suspendu).
  useEffect(() => {
    if (!revealReady || rideauLeve) return
    const t = setTimeout(() => setRideauLeve(true), 900)
    return () => clearTimeout(t)
  }, [revealReady, rideauLeve])

  // Le poème annoncé au lecteur d'écran : le titre reçoit le focus.
  useEffect(() => {
    if (rideauLeve && room?.mode !== 'dessin') titreRef.current?.focus({ preventScroll: true })
  }, [rideauLeve, room?.mode])

  const onPoemeFini = useCallback(() => setPoemeFini(true), [])

  // Close fullscreen on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setPleinEcranDessin(false); setPleinEcranIllus(false) }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  async function publierDansGalerieEcrit() {
    if (!room || !user || publishingGallery || !texteAssemble || !code) return
    setPublishingGallery(true)
    try {
      // Les cases partaient réduites à leur texte : la galerie ne pouvait
      // donc montrer ni coutures ni noms — un poème écrit à quatre mains y
      // paraissait écrit par celui qui l'avait publié. On publie le poème
      // tel que le recueil le garde, avec les noms de plume des mains et des
      // voix ; la langue est celle de la table, pas celle du téléphone.
      const structure = getStructure(room.structure_id, langueSalon(room))
      const poeme = poemeDuSalon({
        code, structureId: room.structure_id as Parameters<typeof poemeDuSalon>[0]['structureId'], contributions,
        pseudos: new Map(players.map(p => [p.player_id, p.pseudo])),
        moi: user.id, fonctions: structure.cases.map(d => d.fonction),
      })
      const pseudo = profile?.pseudo ?? players.find(p => p.player_id === user.id)?.pseudo ?? 'Anonyme'
      const lien = await publierPoeme(
        illustrationUrl
          ? { ...poeme, illustration: { url: illustrationUrl, style: styleChoisi ?? '', promptUtilise: texteAssemble, dateGeneration: Date.now() } }
          : poeme,
        { pseudo, avatar_url: profile?.avatar_url ?? null, id: user.id },
        langueSalon(room),
      )
      // Le feuillet du recueil apprend qu'il est publié : son auteur y lira
      // ce que la publication reçoit, et ne la republiera pas.
      marquerPublie(idSalon(code), lien).catch(() => {})
      setPublishedGallery(true); jouer('soumettre')
    } catch (e) {
      if (e instanceof PublicationRefusee) { setRefusGalerie(true); setTimeout(() => setRefusGalerie(false), 4000) }
    }
    setPublishingGallery(false)
  }

  async function publierDansGalerieDessin() {
    if (!room || !user || publishingGallery || !imageAssemblee) return
    setPublishingGallery(true)
    try {
      const pseudo = profile?.pseudo ?? players.find(p => p.player_id === user.id)?.pseudo ?? 'Anonyme'
      const lien = await publierDessin(
        { imageDataUrl: imageAssemblee, texteVision: texteVision || null, nbBandes: contributions.length },
        { pseudo, avatar_url: null, id: user.id },
        'dessin-online',
        langueSalon(room),
      )
      if (lien) {
        // Le dessin publié entre au recueil avec son lien. Il n'y entrait
        // que par SAUVEGARDER, sans rien savoir de sa publication : son
        // feuillet la proposait de nouveau, et une page de fin rechargée
        // aussi. Comme le poème du salon, qui entre au recueil sans geste.
        setLienDessin(lien)
        sauvegarderDessinLocal(lien).catch(() => {})
        setPublishedGallery(true); jouer('soumettre')
      }
    } catch (e) {
      if (e instanceof PublicationRefusee) { setRefusGalerie(true); setTimeout(() => setRefusGalerie(false), 4000) }
    }
    setPublishingGallery(false)
  }

  async function rejouerEnsemble() {
    if (!room || !user || !code) return
    const newCode = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 23)]).join('')
    // La revanche garde la langue de la partie ; repli sans la colonne si la
    // migration n'est pas encore appliquée.
    const ligne = {
      code: newCode, host_id: user.id, mode: room.mode, structure_id: room.structure_id,
      nb_joueurs: room.nb_joueurs, turn_seconds: room.turn_seconds, status: 'waiting',
    }
    let { error } = await supabase.from('rooms').insert({ ...ligne, langue: langueSalon(room) })
    if (error && (error as { code?: string }).code === 'PGRST204') {
      ({ error } = await supabase.from('rooms').insert(ligne))
    }
    if (error) { console.error('Erreur rejouer:', error); return }
    for (const p of players) {
      await supabase.from('room_players').insert({
        room_code: newCode, player_id: p.player_id, pseudo: p.pseudo,
        avatar_url: p.avatar_url ?? null, is_ready: false,
      })
    }
    const channel = supabase.channel(`fin-online-${code}`)
    await channel.subscribe()
    await channel.send({ type: 'broadcast', event: 'rejouer', payload: { newCode } })
    supabase.removeChannel(channel)
    navigate(`/salon/${newCode}`)
  }

  async function genererIllus(style: string) {
    if (!texteAssemble) return
    setStyleChoisi(style)
    setGeneratingIllus(true)
    setErreurIllus(null)
    const { url, refus: refuse } = await genererIllustration(texteAssemble, style)
    if (refuse) { setRefus(refuse); setStyleChoisi(null) }
    else if (url) {
      setIllustrationUrl(url)
      if (code) sauvegarderIllustration(idSalon(code), {
        url, style, promptUtilise: texteAssemble, dateGeneration: Date.now(),
      }).catch(() => {})
    }
    else { setErreurIllus(tr('Génération indisponible. Réessaie dans un instant', 'Generation unavailable. Try again in a moment')); setStyleChoisi(null) }
    setGeneratingIllus(false)
  }

  async function partagerEcrit() {
    if (partageEnCours) return
    setPartageEnCours(true)
    const textePartage = texteCorrige ?? (correctionPromise.current ? await correctionPromise.current : texteAssemble)
    const opts = {
      type: 'poeme' as const, titre: '',
      texte: textePartage,
      imageDataUrl: illustrationUrl || undefined,
      bg, ink: encre, date: Date.now(), seed: code ?? texteAssemble,
    }
    try { const ok = await partagerVideoStory(opts); if (ok !== 'annule' && !ok) await partagerStory(opts) }
    catch (e) { console.error('partage échoué', e) }
    finally { setPartageEnCours(false) }
  }

  async function partagerDessin() {
    if (!imageAssemblee || partageEnCours) return
    setPartageEnCours(true)
    const opts = {
      type: 'dessin' as const, titre: '', texte: texteVision,
      imageDataUrl: imageAssemblee,
      bg, ink: encre, date: Date.now(), seed: code ?? 'dessin',
    }
    try { const ok = await partagerVideoStory(opts, 'cadavre-dessiné'); if (ok !== 'annule' && !ok) await partagerStory(opts, 'cadavre-dessiné') }
    catch (e) { console.error('partage échoué', e) }
    finally { setPartageEnCours(false) }
  }

  // Un identifiant par salon, comme le poème (`idSalon`) : sauvegarder deux
  // fois, ou publier après avoir sauvegardé, réécrit LE MÊME feuillet au lieu
  // d'en créer un second. Le titre donné depuis au recueil est gardé.
  // Qui a tenu chaque bande, et où elle commence.
  function planche() {
    const tri = [...contributions].sort((a, b) => a.case_index - b.case_index)
    return tri.map((c, i) => ({
      y: i ? couturesDessin[i - 1] ?? i / tri.length : 0,
      partie: partieDuCorps(i, tri.length, langueActuelle()) ?? `${tr('bande', 'band')} ${i + 1}`,
      nom: players.find(p => p.player_id === c.player_id)?.pseudo,
    }))
  }

  async function sauvegarderDessinLocal(lien: LienPublication | null = lienDessin) {
    if (!imageAssemblee || !code) return
    const id = idDessinSalon(code)
    const avant = await chargerDessin(id).catch(() => undefined)
    const publication = lien ?? avant?.publication
    const dessin: DessinCadavre = {
      id, titre: avant?.titre ?? null, nbBandes: contributions.length,
      imageDataUrl: imageAssemblee, texteVision: texteVision || undefined,
      dateCreation: avant?.dateCreation ?? Date.now(), dateModification: Date.now(),
      bandes: planche(),
      ...(publication ? { publication } : {}),
    }
    await sauvegarderDessin(dessin)
    setSauvegardeDessin(true)
  }

  async function reessayerVision() {
    if (!imageAssemblee) return
    setErreurVision(false)
    const { texte, refus: refuse } = await lireLeDessin(imageAssemblee)
    if (refuse) { setRefus(refuse); return }
    if (texte) setTexteVision(texte)
    else setErreurVision(true)
  }

  if (authLoading || !room) return <AttenteReseau />

  // Un pli par main (`lib/plis.ts`) : chaque personne de la table a sa bande,
  // et chaque ligne sait de quelle contribution elle vient — c'est sous
  // elle que sa couture se pose.
  const contributionsTriees = [...contributions].sort((a, b) => a.case_index - b.case_index)
  const feuillet = lignesDuFeuillet(room.structure_id, contributionsTriees.map(c => c.texte), texteCorrige)
  const lignes = feuillet.lignes

  /*
    Les coutures se posent sous chaque vers, dans le poème — elles en
    recopiaient une seconde liste, avatars compris, sous le feuillet. Elles
    se démontent quand on les ferme : masquer n'est pas retirer.
  */
  function couture(j: number): React.ReactNode {
    if (!showCoutures) return null
    const c = contributionsTriees[feuillet.cases[j]]
    if (!c) return null
    const p = players.find(pl => pl.player_id === c.player_id)
    // Même ordre que `poemeDuSalon` : la i-ème contribution est la i-ème case.
    const cas = feuilletSalon?.cases[feuillet.cases[j]]
    return (
      <motion.div
        data-couture
        // Sous mouvement réduit, les coutures se posent sans cascade.
        initial={mouvementReduit() ? false : { opacity: 0, y: -2 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.08 + Math.min(j, 12) * 0.06, duration: 0.4, ease: 'easeOut' }}
        style={{ margin: '4px 0 10px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px 10px', flexWrap: 'wrap' }}>
          <span style={{ ...mono, fontSize: 17, lineHeight: 1.15 }}>
            {p?.pseudo ?? '?'}{c.voice_name && `, ${tr('avec', 'with')} ${nomAffiche(c.voice_name)}`}
          </span>
          {/*
            Le salon est la table où l'on écrit avec de vraies autres mains, et
            le carnet n'y récoltait rien. Le bouton n'est posé qu'une fois le
            feuillet au recueil : le lien vers le poème doit mener quelque part.
          */}
          {feuilletSalon && cas && cas.texte === c.texte && (
            <BoutonRecolte
              texte={c.texte}
              poemeId={feuilletSalon.id}
              poemeTitre={feuilletSalon.titre}
              datePoeme={feuilletSalon.dateCreation}
              signature={attribution(cas)}
              auteur={cas.auteur}
            />
          )}
        </div>
      </motion.div>
    )
  }

  const dessin = room.mode === 'dessin'
  const hote = room.host_id === user?.id
  const cadavre = cadavreDuPoeme(idSalon(code ?? ''))
  const bandes = planche()
  // Le poème attend que le rideau soit SORTI, le dessin qu'il soit assemblé.
  const pret = dessin ? revealReady && !loadingDessin : poemeFini
  const publier = (
    <button
      type="button" className="geste" disabled={publishingGallery || publishedGallery}
      onClick={dessin ? publierDansGalerieDessin : publierDansGalerieEcrit}
    >
      {publishedGallery ? tr('Publié', 'Published') : publishingGallery ? tr('Envoi…', 'Sending…') : refusGalerie ? tr('Refusé par le filtre', 'Held back by the filter') : tr('Publier', 'Publish')}
    </button>
  )

  return (
    <>
      {/* ── SÉQUENCE D'ASSEMBLAGE ── */}
      <AnimatePresence onExitComplete={() => setRideauLeve(true)}>
        {!revealReady && room.mode !== 'dessin' && (
          <RevealAssemblageTexte
            cadavre={cadavre}
            libelle={libelleMains(players.length)}
            jouerClimax={() => jouer('revelation')}
            onTermine={() => setRevealReady(true)}
          />
        )}
        {!revealReady && dessin && (
          <RevealAssemblageTexte
            cadavre={cadavre}
            titre={tr('Le cadavre se reconstitue', 'The cadavre is taking shape')}
            tenue={1050}
            libelle={libelleMains(players.length)}
            onTermine={() => setRevealReady(true)}
          />
        )}
        {/* ── Révélation plein écran du dessin — la même animation que la vidéo partagée ── */}
        {room.mode === 'dessin' && revealReady && imageAssemblee && !loadingDessin && !revealDessinJoue && (
          <RevealDessin
            imageUrl={imageAssemblee}
            texte={texteVision || null}
            lectureAttendue={lectureEnCours}
            coutures={couturesDessin}
            nbBandes={contributions.length}
            mains={bandes.map(b => (b.nom ? `${b.nom}, ${b.partie}` : b.partie))}
            pied={`${tr('Cadavre dessiné', 'Drawn cadavre')} · ${libelleMains(new Set(contributions.map(c => c.player_id)).size || players.length)} · ${new Date().toLocaleDateString(tr('fr-FR', 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric' })}`}
            encre={encre}
            bg={bg}
            onPliPose={() => vibrer('tick')}
            onTermine={() => setRevealDessinJoue(true)}
          />
        )}
      </AnimatePresence>

      <ImagePleinEcran
        visible={pleinEcranDessin} url={imageAssemblee}
        alt={tr('Dessin en plein écran', 'Drawing in full screen')} onFermer={() => setPleinEcranDessin(false)}
      />
      <ImagePleinEcran
        visible={pleinEcranIllus} url={illustrationUrl}
        alt={tr('Illustration en plein écran', 'Illustration in full screen')} onFermer={() => setPleinEcranIllus(false)}
      />

      <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
        <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
        <EnTete retour={tr('En ligne', 'Online')} onRetour={() => navigate('/online')}>
          <span>{code}</span>
        </EnTete>

        {/* Le titre reçoit le focus quand le rideau est sorti ; à l'écrit, il
            est imprimé au dos de la feuille. */}
        <h1 ref={titreRef} tabIndex={-1} className="sr-only">{dessin ? tr('Le cadavre dessiné', 'The cadavre, drawn') : tr('Le cadavre est exquis', 'The corpse is exquisite')}</h1>

        {/* ── LE DESSIN ── */}
        {dessin && revealReady && (
          <>
            {loadingDessin ? (
              <p role="status" style={{ ...phrase, fontSize: 24, margin: '22px 0 0' }}>{tr('Assemblage du dessin', 'Assembling the drawing')}<span className="points-attente" aria-hidden /></p>
            ) : imageAssemblee && (
              <>
                <Titre niveau={2} max={62}>{tr('Le cadavre dessiné', 'The cadavre, drawn')}</Titre>
                <DessinEnPied url={imageAssemblee} alt={tr('Cadavre exquis dessiné', 'Drawn exquisite corpse')} bandes={bandes} onAgrandir={() => setPleinEcranDessin(true)} />
                <section style={{ padding: '14px 0 22px' }}>
                  <h2 style={{ ...rubrique, margin: '0 0 6px' }}>{tr('Lecture surréaliste', 'Surrealist reading')}</h2>
                  {texteVision ? (
                    <p style={{ ...phrase, fontSize: 21, lineHeight: 1.35, margin: 0, whiteSpace: 'pre-line' }}>{texteVision}</p>
                  ) : lectureEnCours ? (
                    <p role="status" style={{ ...phrase, margin: 0 }}>{tr('La lecture se fait', 'The reading is under way')}<span className="points-attente" aria-hidden /></p>
                  ) : erreurVision ? (
                    <>
                      <p style={{ ...phrase, margin: 0 }}>{tr("La lecture surréaliste n'a pas pu avoir lieu.", 'The surrealist reading could not take place.')}</p>
                      <button type="button" className="geste" onClick={reessayerVision}>{tr('Réessayer', 'Retry')}</button>
                    </>
                  ) : (
                    <p style={{ ...phrase, margin: 0 }}>{tr('Le dessin se passe de lecture.', 'The drawing goes without a reading.')}</p>
                  )}
                </section>
              </>
            )}
          </>
        )}

        {/* ── LE POÈME ── la même affiche qu'à la fin d'une partie locale. À
            l'écrit, la page attend que le rideau soit SORTI. */}
        {!dessin && revealReady && (
          <article id="feuillet-salon" aria-label={tr('Le poème', 'The poem')} style={{ position: 'relative', margin: '0 calc(-1 * var(--marge))', opacity: rideauLeve ? 1 : 0, transition: 'opacity 0.2s' }}>
            <PoemeDevoile
              lignes={lignes}
              actif={rideauLeve}
              onFini={onPoemeFini}
              onPliPose={() => vibrer('tick')}
              apres={couture}
              cadavre={cadavre}
              couverture={<CouvertureDuPli titre={tr('Le cadavre est exquis', 'The corpse is exquisite')} />}
              papier={papierDeLAffiche(bg, encre)}
              pied={feuilletSalon ? <p style={{ ...phrase, fontSize: 19, lineHeight: 1.3, margin: '10px 0 0' }}>{cousuPar(feuilletSalon.cases)}</p> : undefined}
              style={{ color: encre }}
            />
          </article>
        )}

        {pret && (
          <motion.div className="flex flex-col flex-1" initial={mouvementReduit() ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
            {illustrationUrl && (
              <button type="button" onClick={() => setPleinEcranIllus(true)} aria-label={tr("Voir l'illustration en plein écran", 'View the illustration full screen')}
                style={{ display: 'block', width: 'calc(100% + 2 * var(--marge))', margin: '22px calc(-1 * var(--marge)) 0', background: 'none', border: 'none', padding: 0, cursor: 'zoom-in' }}>
                <img src={illustrationUrl} alt={tr('Illustration du poème', 'Poem illustration')} style={{ display: 'block', width: '100%', opacity: generatingIllus ? 0.3 : 1 }} />
              </button>
            )}
            {generatingIllus && (
              <p role="status" style={{ ...phrase, fontSize: 24, margin: '22px 0 0' }}>
                {STYLES.find(s => s.id === styleChoisi)?.label}, {tr('en cours', 'in progress')}<span className="points-attente" aria-hidden />
              </p>
            )}

            <div className="gestes" style={{ marginTop: 'auto', paddingTop: 18 }}>
              <button type="button" className="geste" onClick={dessin ? partagerDessin : partagerEcrit} disabled={partageEnCours}>
                {partageEnCours ? tr('Composition…', 'Composing…') : tr('Partager', 'Share')}
              </button>
              {dessin
                ? <button type="button" className="geste" onClick={() => setPleinEcranDessin(true)}>{tr('Agrandir', 'Enlarge')}</button>
                : (
                  <>
                    <button type="button" className="geste" onClick={() => { setShowCoutures(!showCoutures); setPanneauImage(false) }} aria-expanded={showCoutures} aria-controls="feuillet-salon">{tr('Coutures', 'Seams')}</button>
                    <button type="button" className="geste" onClick={() => { setPanneauImage(v => !v); setShowCoutures(false) }} aria-expanded={panneauImage} aria-controls="panneau-image">{tr('Illustrer', 'Illustrate')}</button>
                  </>
                )}
              {publier}
            </div>

            {panneauImage && !dessin && (
              <div id="panneau-image" style={{ margin: '6px 0 22px' }}>
                <SoldeEncrier acte="image_pro" encre={encre} style={{ marginBottom: 6 }} />
                {erreurIllus && <p role="alert" style={{ ...phrase, margin: '6px 0 0' }}>{erreurIllus}</p>}
                {!generatingIllus && (
                  <div className="choix-grille" style={{ marginTop: 14 }}>
                    {STYLES.map(s => (
                      <button key={s.id} type="button" aria-pressed={styleChoisi === s.id && !!illustrationUrl} onClick={() => genererIllus(s.id)}>{s.label}</button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {dessin && imageAssemblee && (
              <button type="button" className="btn-second" onClick={() => { sauvegarderDessinLocal().catch(() => {}) }} disabled={sauvegardeDessin_}>
                {sauvegardeDessin_ ? tr('Gardé au recueil', 'Kept in the collection') : tr('Garder au recueil', 'Keep in the collection')}
              </button>
            )}
            {hote && (
              <button type="button" className="btn-second" onClick={() => navigate('/online')}>{tr('Changer de table', 'Change the table')}</button>
            )}
          </motion.div>
        )}
        {pret && (
            <BarreAction monte>
              <Action onClick={hote ? rejouerEnsemble : () => navigate('/online')} note={hote ? tr('à la même table', 'at the same table') : tr('à une autre table', 'at another table')}>
                {tr('Rejouer', 'Replay')}
              </Action>
            </BarreAction>
        )}
        </div>
      </PageTransition>

      <MurAbonnement
        visible={refus !== null}
        acte={refus?.acte ?? 'lecture_dessin'}
        motif={refus?.motif ?? 'essai_epuise'}
        plafond={refus?.plafond}
        onFermer={() => setRefus(null)}
        onEncrierRempli={() => {
          setRefus(null)
          if (refus?.acte === 'image_pro' && styleChoisi) genererIllus(styleChoisi)
          else reessayerVision()
        }}
      />

    </>
  )
}
