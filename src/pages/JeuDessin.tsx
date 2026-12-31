import React, { useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useCahier, cadavreDuPoeme } from '../reve'
import { useAmbiance } from '../hooks/useAmbiance'
import { useSound } from '../hooks/useSound'
import type { ConfigDessin, BandeDessin } from '../types'
import { nomDeMain } from '../lib/table'
import { mono, phrase } from '../lib/typo'
import { Action, BarreAction, EnTete } from '../components/Interface'
import OuvertureDeBande from '../components/OuvertureDeBande'
import AppelDeMain from '../components/AppelDeMain'
import QuestionBande from '../components/QuestionBande'
import { zoneVivante } from '../lib/a11y'
import { tr, langueActuelle } from '../i18n'
import { partieDuCorps, partieNue } from '../lib/corps'
import MiniCoach from '../components/MiniCoach'
import { sauvegarderBandesDessin } from '../db'
import { useStudio } from '../hooks/useStudio'
import { OUTILS } from '../lib/trait/outils'
import Etabli, { HAUTEUR_ETABLI } from '../components/dessin/Etabli'
import ChoixPapier from '../components/dessin/ChoixPapier'
import Nuancier from '../components/dessin/Nuancier'
import RegleVisible from '../components/dessin/RegleVisible'


// Fonds de papier — texture procédurale dessinée au démarrage de chaque bande
type Paper = 'lisse' | 'kraft' | 'parchemin' | 'ardoise'
const PAPERS: { id: Paper; nom: string; bg: string; grain: string; ink: string }[] = [
  { id: 'lisse',      nom: tr('Lisse', 'Smooth'),        bg: '#fdf8f2', grain: '#00000000', ink: '#1a1410' },
  { id: 'kraft',      nom: tr('Kraft', 'Kraft'),         bg: '#cdb48c', grain: '#5a4326',   ink: '#2c1d0e' },
  { id: 'parchemin',  nom: tr('Parchemin', 'Parchment'), bg: '#f3e7cb', grain: '#b89a63',   ink: '#3a2a14' },
  { id: 'ardoise',    nom: tr('Ardoise', 'Slate'),       bg: '#2f3438', grain: '#0d0f11',   ink: '#e8e4dc' },
]


const RACCORD_H = 80

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

// Peint le fond de la bande : couleur unie + grain procédural propre au papier choisi.
// Déterministe par bande (la graine vient de bandeIdx) pour que le raccord reste cohérent.
function peindreFond(ctx: CanvasRenderingContext2D, w: number, h: number, p: { bg: string; grain: string }) {
  ctx.save()
  ctx.fillStyle = p.bg
  ctx.fillRect(0, 0, w, h)
  if (p.grain && !p.grain.endsWith('00')) {
    const g = hexToRgb(p.grain)
    // Mouchetures fines réparties sur toute la surface — densité proportionnelle à l'aire
    const n = Math.floor((w * h) / 1400)
    for (let i = 0; i < n; i++) {
      const x = Math.random() * w
      const y = Math.random() * h
      const a = 0.015 + Math.random() * 0.05
      ctx.fillStyle = `rgba(${g.r},${g.g},${g.b},${a})`
      ctx.beginPath()
      ctx.arc(x, y, Math.random() * 1.1 + 0.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
}

function findLowestDrawnFraction(ctx: CanvasRenderingContext2D, w: number, h: number, bgRef?: { r: number; g: number; b: number }): number {
  const data = ctx.getImageData(0, 0, w, h).data
  // Référence de fond : par défaut le beige clair historique (#fdf8f2 ≈ 253/248/242).
  const ref = bgRef ?? { r: 253, g: 248, b: 242 }
  // Seuil de distance : ignore le grain du papier (faible écart) mais capte les vrais traits.
  const SEUIL = 38
  for (let y = h - 1; y >= 0; y--) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const d = Math.abs(data[i] - ref.r) + Math.abs(data[i + 1] - ref.g) + Math.abs(data[i + 2] - ref.b)
      if (d > SEUIL) return y / h
    }
  }
  return 0
}

export default function JeuDessin() {
  const navigate = useNavigate()
  const { start: startAmbiance, stop: stopAmbiance, toggleMute, muted } = useAmbiance()
  const { jouer } = useSound()

  const [config] = useState<ConfigDessin>(() => {
    try { return JSON.parse(sessionStorage.getItem('config-dessin') ?? '') }
    catch { return { nbBandes: 3, joueurs: 2, visibilite: 'raccord' } }
  })

  // Reprise après refresh/kill : les bandes déjà validées sont rechargées et
  // la partie redémarre sur l'écran de passage du joueur suivant.
  const [brouillonDessin] = useState<{ bandes: BandeDessin[]; paper: Paper } | null>(() => {
    try {
      const raw = sessionStorage.getItem('dessin-brouillon')
      const b = raw ? JSON.parse(raw) : null
      return b?.bandes?.length ? b : null
    } catch { return null }
  })

  const [bandes, setBandes] = useState<BandeDessin[]>([])
  const [bandeIdx, setBandeIdx] = useState(() => brouillonDessin ? brouillonDessin.bandes.length - 1 : 0)
  // Papier choisi pour toute la partie (fixé à la première bande pour garder l'unité visuelle)
  const [paper, setPaper] = useState<Paper>(() => brouillonDessin?.paper ?? 'lisse')
  const paperDef = PAPERS.find(p => p.id === paper) ?? PAPERS[0]
  const CANVAS_BG_ACTUEL = paperDef.bg
  // Pipette : capture une fois la couleur puis revient à l'outil précédent
  const [pipetteActive, setPipetteActive] = useState(false)
  // Couleurs récemment employées (les plus récentes d'abord, max 8)
  const [recentColors, setRecentColors] = useState<string[]>([])
  // Curseur fantôme (aperçu de taille/position sous le doigt avant de poser)
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null)
  const [canvasReady, setCanvasReady] = useState(false)
  // Force re-render when the undo/redo stacks change (kept in refs to avoid re-renders during drawing)
  const [, setHistoryTick] = useState(0)
  const bumpHistory = useCallback(() => setHistoryTick(t => t + 1), [])
  const [panMode, setPanMode] = useState(false)
  const [showTransition, setShowTransition] = useState(() => !!brouillonDessin)
  const rideauOuvert = useRef(!!brouillonDessin)
  const [showIntro, setShowIntro] = useState(() => !brouillonDessin)
  const [nextPlayerNum, setNextPlayerNum] = useState(() =>
    brouillonDessin ? (brouillonDessin.bandes.length % config.joueurs) + 1 : 2
  )
  const [pendingBandes, setPendingBandes] = useState<BandeDessin[]>(() => brouillonDessin?.bandes ?? [])
  const [confirmExit, setConfirmExit] = useState(false)
  const [showColorPanel, setShowColorPanel] = useState(false)
  const [erreurEnregistrement, setErreurEnregistrement] = useState(false)

  // Zoom/pan
  const [zoom, setZoom] = useState(1)
  const [panX, setPanX] = useState(0)
  const [panY, setPanY] = useState(0)
  const zoomRef = useRef(1)
  const panXRef = useRef(0)
  const panYRef = useRef(0)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  // La couche du trait en cours, posée sur la feuille : il y vit tant que le
  // doigt est posé, et y est versé d'un bloc au lever (`useStudio`).
  const coucheRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const isDrawing = useRef(false)
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const lastPinchDist = useRef<number | null>(null)
  const lastPinchMid = useRef<{ x: number; y: number } | null>(null)

  // Historique d'annulation : snapshots ImageData empilés à chaque pointerup (max 20)
  const undoStackRef = useRef<ImageData[]>([])
  const redoStackRef = useRef<ImageData[]>([])
  const UNDO_MAX = 20

  const studio = useStudio({
    canvasRef, coucheRef, conteneurRef: containerRef,
    versCanvas: (x, y) => getCanvasCoords(x, y),
    fond: CANVAS_BG_ACTUEL, papierClair: paper !== 'ardoise', encre: paperDef.ink,
    onTraitPose: () => {
      saveSnapshot()
      if (!OUTILS[studio.outil].sansCouleur) ajouterCouleurRecente(studio.reglage.couleur)
    },
  })
  // Une forme redressée se nomme un instant, puis s'efface.
  const [formeVue, setFormeVue] = useState<string | null>(null)
  useEffect(() => {
    if (!studio.redresse) return
    setFormeVue(studio.redresse)
    const t = setTimeout(() => setFormeVue(null), 1100)
    return () => clearTimeout(t)
  }, [studio.redresse])

  const joueurActuel = (bandeIdx % config.joueurs) + 1
  // Le prénom quand les préparatifs l'ont donné, le numéro sinon — comme au
  // cadavre écrit. Le trait d'union ASCII n'a pas de dessin dans la Bodoni
  // auto-hébergée : on pose le typographique.
  const appel = (num: number) =>
    (nomDeMain(config.noms, num) ?? `${tr('Joueur', 'Player')} ${num}`).replace(/-/g, '\u2010')
  // La partie du corps à venir.
  const suivante = showIntro ? 0 : bandeIdx + 1
  const partieDe = (i: number) => partieDuCorps(i, config.nbBandes, langueActuelle())
  const [cadavre] = useState(() => cadavreDuPoeme(String(Date.now())))
  // Le rideau est du papier d'à côté quand le téléphone change de main.
  useCahier(showTransition && config.joueurs > 1 ? 'passage' : null)

  // Prévenir swipe-back iOS — uniquement sur la zone canvas
  useEffect(() => {
    const prevent = (e: TouchEvent) => {
      if (containerRef.current?.contains(e.target as Node)) e.preventDefault()
    }
    const opts: AddEventListenerOptions = { passive: false }
    document.addEventListener('touchstart', prevent, opts)
    document.addEventListener('touchmove', prevent, opts)
    return () => {
      document.removeEventListener('touchstart', prevent, opts as EventListenerOptions)
      document.removeEventListener('touchmove', prevent, opts as EventListenerOptions)
    }
  }, [])

  // Ambiance
  useEffect(() => { startAmbiance(); return () => stopAmbiance() }, [])

  // Wake lock — empêcher la mise en veille pendant le dessin
  const wakeLockRef = useRef<{ release(): Promise<void> } | null>(null)
  useEffect(() => {
    let released = false
    async function requestLock() {
      try {
        if ('wakeLock' in navigator) {
          const nav = navigator as unknown as { wakeLock: { request(t: string): Promise<{ release(): Promise<void> }> } }
          wakeLockRef.current = await nav.wakeLock.request('screen')
        }
      } catch { /* not supported */ }
    }
    requestLock()
    const onVisible = () => { if (!released && document.visibilityState === 'visible') requestLock() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      released = true
      document.removeEventListener('visibilitychange', onVisible)
      wakeLockRef.current?.release().catch(() => {})
    }
  }, [])

  // Initialiser canvas — pré-dessine le raccord si mode raccord
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = window.devicePixelRatio || 1
    const cssW = containerRef.current?.offsetWidth ?? Math.min(window.innerWidth, 500)
    const cssH = containerRef.current?.offsetHeight ?? (window.innerHeight - HAUTEUR_ETABLI)
    canvas.width = cssW * dpr
    canvas.height = cssH * dpr
    canvas.style.width = `${cssW}px`
    canvas.style.height = `${cssH}px`
    const couche = coucheRef.current
    if (couche) { couche.width = canvas.width; couche.height = canvas.height; couche.style.width = `${cssW}px`; couche.style.height = `${cssH}px` }
    const ctx = canvas.getContext('2d')!
    peindreFond(ctx, canvas.width, canvas.height, paperDef)

    if (bandeIdx > 0 && config.visibilite === 'raccord' && bandes.length > 0) {
      const prev = bandes[bandes.length - 1]
      const MARGE = 24
      const prevDpr = prev.dpr ?? 1
      const RACCORD_H_phys = RACCORD_H * dpr
      const MARGE_phys = MARGE * prevDpr
      const cropH_prev = Math.min(
        Math.ceil(prev.lowestDrawnFraction * prev.height) + MARGE_phys,
        prev.height,
      )
      const srcY = Math.max(0, cropH_prev - RACCORD_H * prevDpr)
      const img = new Image()
      img.onload = () => {
        ctx.drawImage(img, 0, srcY, prev.width, RACCORD_H * prevDpr, 0, 0, canvas.width, RACCORD_H_phys)
        // Fade-out progressif du raccord : opaque en haut, fondu vers la couleur du fond en bas
        // (effet d'un pli papier — la trace s'efface là où le joueur prendra le relais)
        const fb = hexToRgb(paperDef.bg)
        const grad = ctx.createLinearGradient(0, 0, 0, RACCORD_H_phys)
        grad.addColorStop(0, `rgba(${fb.r}, ${fb.g}, ${fb.b}, 0)`)
        grad.addColorStop(0.7, `rgba(${fb.r}, ${fb.g}, ${fb.b}, 0)`)
        grad.addColorStop(1, `rgba(${fb.r}, ${fb.g}, ${fb.b}, 1)`)
        ctx.save()
        ctx.globalCompositeOperation = 'source-over'
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, canvas.width, RACCORD_H_phys)
        ctx.restore()
        // Reset historique pour la nouvelle bande : on garde l'état initial (avec le raccord) comme baseline
        undoStackRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)]
        redoStackRef.current = []
        bumpHistory()
        setZoom(1); setPanX(0); setPanY(0)
        zoomRef.current = 1; panXRef.current = 0; panYRef.current = 0
        setCanvasReady(true)
      }
      img.src = prev.imageDataUrl
    } else {
      // Reset historique pour la nouvelle bande : baseline = canvas vide
      undoStackRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)]
      redoStackRef.current = []
      bumpHistory()
      setZoom(1); setPanX(0); setPanY(0)
      zoomRef.current = 1; panXRef.current = 0; panYRef.current = 0
      setCanvasReady(true)
    }
  }, [bandeIdx])

  function getCanvasCoords(clientX: number, clientY: number) {
    const rect = canvasRef.current!.getBoundingClientRect()
    return {
      x: (clientX - rect.left) * (canvasRef.current!.width / rect.width),
      y: (clientY - rect.top) * (canvasRef.current!.height / rect.height),
    }
  }

  // Empile un snapshot de l'état actuel du canvas (appelé après chaque trait complet)
  function saveSnapshot() {
    const canvas = canvasRef.current; if (!canvas) return
    const ctx = canvas.getContext('2d')!
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height)
    undoStackRef.current.push(snap)
    // Limite la taille de la pile à UNDO_MAX entrées
    if (undoStackRef.current.length > UNDO_MAX) {
      undoStackRef.current.splice(0, undoStackRef.current.length - UNDO_MAX)
    }
    // Tout nouvel acte de dessin invalide la pile redo
    redoStackRef.current = []
    bumpHistory()
  }

  // Annule le dernier trait : retire le snapshot du sommet et restaure le précédent
  const undo = useCallback(() => {
    const canvas = canvasRef.current; if (!canvas) return
    if (undoStackRef.current.length <= 1) return
    const ctx = canvas.getContext('2d')!
    const popped = undoStackRef.current.pop()!
    redoStackRef.current.push(popped)
    if (redoStackRef.current.length > UNDO_MAX) {
      redoStackRef.current.splice(0, redoStackRef.current.length - UNDO_MAX)
    }
    const previous = undoStackRef.current[undoStackRef.current.length - 1]
    ctx.putImageData(previous, 0, 0)
    bumpHistory()
  }, [bumpHistory])

  // Rétablit le dernier trait annulé
  const redo = useCallback(() => {
    const canvas = canvasRef.current; if (!canvas) return
    if (redoStackRef.current.length === 0) return
    const ctx = canvas.getContext('2d')!
    const next = redoStackRef.current.pop()!
    undoStackRef.current.push(next)
    if (undoStackRef.current.length > UNDO_MAX) {
      undoStackRef.current.splice(0, undoStackRef.current.length - UNDO_MAX)
    }
    ctx.putImageData(next, 0, 0)
    bumpHistory()
  }, [bumpHistory])

  // Raccourcis clavier : Ctrl+Z / Cmd+Z annule, Ctrl+Shift+Z / Cmd+Shift+Z rétablit
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (!mod) return
      if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      } else if (e.key === 'y' || e.key === 'Y') {
        e.preventDefault()
        redo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo])

  // Compte-gouttes : lit la couleur du pixel sous le doigt et l'adopte
  function echantillonnerCouleur(clientX: number, clientY: number): string | null {
    const canvas = canvasRef.current; if (!canvas) return null
    const ctx = canvas.getContext('2d')!
    const { x, y } = getCanvasCoords(clientX, clientY)
    const px = ctx.getImageData(Math.max(0, Math.min(canvas.width - 1, Math.round(x))),
                                Math.max(0, Math.min(canvas.height - 1, Math.round(y))), 1, 1).data
    return '#' + [px[0], px[1], px[2]].map(v => v.toString(16).padStart(2, '0')).join('')
  }

  // Mémorise une couleur posée (les plus récentes en tête, max 8, sans doublon)
  function ajouterCouleurRecente(col: string) {
    setRecentColors(prev => [col, ...prev.filter(c => c.toLowerCase() !== col.toLowerCase())].slice(0, 8))
  }

  function onPointerDown(e: React.PointerEvent) {
    // Pipette : on échantillonne et on ressort immédiatement sans tracer
    if (pipetteActive) {
      const col = echantillonnerCouleur(e.clientX, e.clientY)
      if (col) {
        // La gomme n'a pas de couleur : la pipette rend la main au crayon.
        const cible = OUTILS[studio.outil].sansCouleur ? 'crayon' : studio.outil
        studio.setOutil(cible); studio.changerReglage(cible, { couleur: col }); ajouterCouleurRecente(col)
      }
      setPipetteActive(false)
      return
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointersRef.current.size === 1) {
      if (panMode) {
        isDrawing.current = false
      } else {
        isDrawing.current = true
        studio.debut(e.clientX, e.clientY, e.pressure, e.pointerType)
      }
    } else {
      // Un second doigt : c'était un pincement, pas un trait. Le début de
      // trait du premier doigt est retiré, il n'a jamais eu lieu.
      if (isDrawing.current) studio.fin(true)
      isDrawing.current = false
      lastPinchDist.current = null; lastPinchMid.current = null
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    // Curseur fantôme uniquement au survol (souris/stylet sans appui) : éviter un
    // re-render à chaque point pendant le tracé, qui nuirait à la fluidité.
    if (!isDrawing.current && !panMode) setGhost({ x: e.clientX, y: e.clientY })
    const prevPt = pointersRef.current.get(e.pointerId)
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const pts = [...pointersRef.current.values()]
    if (pts.length >= 2) {
      isDrawing.current = false
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 }
      if (lastPinchDist.current !== null && lastPinchMid.current !== null) {
        const scale = dist / lastPinchDist.current
        const newZoom = Math.max(1, Math.min(6, zoomRef.current * scale))
        const actualScale = newZoom / zoomRef.current
        // Anchor zoom to the pinch midpoint in container-relative coordinates
        const rect = containerRef.current!.getBoundingClientRect()
        const newPanX = (mid.x - rect.left) - (lastPinchMid.current.x - rect.left - panXRef.current) * actualScale
        const newPanY = (mid.y - rect.top) - (lastPinchMid.current.y - rect.top - panYRef.current) * actualScale
        zoomRef.current = newZoom; panXRef.current = newPanX; panYRef.current = newPanY
        setZoom(newZoom); setPanX(newPanX); setPanY(newPanY)
      } else if (lastPinchMid.current !== null) {
        panXRef.current += mid.x - lastPinchMid.current.x
        panYRef.current += mid.y - lastPinchMid.current.y
        setPanX(panXRef.current); setPanY(panYRef.current)
      }
      lastPinchDist.current = dist; lastPinchMid.current = mid
    } else if (panMode && prevPt) {
      panXRef.current += e.clientX - prevPt.x
      panYRef.current += e.clientY - prevPt.y
      setPanX(panXRef.current); setPanY(panYRef.current)
    } else if (isDrawing.current) {
      // Coalesced events : rejoue tous les points sub-frame que le navigateur a regroupés,
      // comblant les « trous » des gestes rapides pour un tracé continu et précis.
      const native = e.nativeEvent as PointerEvent
      const events = typeof native.getCoalescedEvents === 'function'
        ? native.getCoalescedEvents()
        : []
      studio.suite(events.length > 0 ? events : [e])
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    const wasDrawing = isDrawing.current && pointersRef.current.size === 1
    pointersRef.current.delete(e.pointerId)
    if (pointersRef.current.size === 0) {
      // Trait terminé : on capture l'état du canvas pour permettre l'annulation
      if (wasDrawing) studio.fin()
      isDrawing.current = false
      lastPinchDist.current = null; lastPinchMid.current = null
    }
  }

  async function validerBande() {
    const canvas = canvasRef.current; if (!canvas) return
    const ctx = canvas.getContext('2d')!
    const lowestDrawnFraction = findLowestDrawnFraction(ctx, canvas.width, canvas.height, hexToRgb(paperDef.bg))
    const dpr = window.devicePixelRatio || 1
    const bande: BandeDessin = {
      joueurIdx: bandeIdx, joueurNumero: joueurActuel,
      // Le prénom voyage avec la bande : l'écran de fin la nomme.
      ...(nomDeMain(config.noms, joueurActuel) ? { nom: nomDeMain(config.noms, joueurActuel) } : {}),
      imageDataUrl: canvas.toDataURL('image/png'),
      width: canvas.width, height: canvas.height,
      lowestDrawnFraction, dpr, ts: Date.now(),
    }
    const nouvellesBandes = [...bandes, bande]
    setBandes(nouvellesBandes)
    jouer('soumettre')
    if (bandeIdx + 1 >= config.nbBandes) {
      // Le dessin complet part en base locale : sessionStorage ne tenait pas
      // quelques bandes plein écran à la résolution de l'appareil, et un quota
      // dépassé ici coûtait toute la partie. Le brouillon de reprise n'est
      // effacé qu'une fois l'écriture confirmée.
      try {
        await sauvegarderBandesDessin(nouvellesBandes, paper)
      } catch (e) {
        console.error('[dessin] enregistrement du dessin impossible', e)
        setErreurEnregistrement(true)
        return
      }
      sessionStorage.removeItem('dessin-brouillon')
      navigate('/fin-dessin')
    } else {
      // Sauvegarde de reprise : un refresh ou un kill de l'app en pleine
      // partie ne coûte plus que la bande en cours, pas tout le dessin.
      try { sessionStorage.setItem('dessin-brouillon', JSON.stringify({ bandes: nouvellesBandes, paper })) }
      catch { /* quota dépassé : la reprise sera partielle, la partie continue */ }
      setNextPlayerNum(((bandeIdx + 1) % config.joueurs) + 1)
      setPendingBandes(nouvellesBandes)
      rideauOuvert.current = true
      setShowTransition(true)
    }
  }

  // Le rideau reste touchable pendant son fondu de sortie (0,5 s) : un
  // joueur qui le touche puis pose aussitôt le crayon le relevait une
  // SECONDE fois. L'indice sautait une bande — la bande de Léa disparaissait
  // du dessin et la suivante revenait à Nadja. Vu en mesurant les noms de
  // l'écran de fin : « TÊTE — Nadja, CORPS — Nadja », deux bandes sur trois.
  function demarrerProchainJoueur() {
    if (!rideauOuvert.current) return
    rideauOuvert.current = false
    setShowTransition(false); setBandes(pendingBandes)
    setBandeIdx(idx => idx + 1); setCanvasReady(false)
  }

  // Choix du papier (uniquement à la 1re bande, avant de dessiner) : repeint le fond,
  // réinitialise l'historique sur cette base et adopte l'encre par défaut du papier.
  function changerPapier(p: Paper) {
    setPaper(p)
    const def = PAPERS.find(x => x.id === p) ?? PAPERS[0]
    studio.encrerTout(def.ink)
    const canvas = canvasRef.current; if (!canvas) return
    const ctx = canvas.getContext('2d')!
    peindreFond(ctx, canvas.width, canvas.height, def)
    undoStackRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)]
    redoStackRef.current = []
    bumpHistory()
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      // Glisser le doigt ou le stylet ne doit jamais sélectionner le texte de l'écran.
      style={{ position: 'fixed', inset: 0, background: CANVAS_BG_ACTUEL, display: 'flex', flexDirection: 'column', userSelect: 'none', WebkitUserSelect: 'none' }}
    >
      {/* ── MINI-GUIDE (première partie dessinée uniquement) ── */}
      <MiniCoach
        cle="coach-dessin"
        actif={!showIntro && !showTransition && bandeIdx === 0 && canvasReady}
        etapes={[
          { titre: tr('Une bande à la fois.', 'One band at a time.'),
            corps: tr('Tu dessines ta portion du corps. Les autres bandes resteront invisibles jusqu’à la fin. Les outils vivent en bas.', 'You draw your slice of the body. The other bands stay hidden until the end. The tools live at the bottom.') },
          { titre: tr('Le raccord.', 'The join.'),
            corps: tr('À la bande suivante, un fin liseré prolongera tes derniers traits. Juste assez pour coudre les corps.', 'On the next band, a thin strip will carry your last strokes over. Just enough to stitch the bodies together.') },
          { titre: tr('Plier, c’est sceller.', 'Folded means sealed.'),
            corps: tr('Une bande pliée ne se rouvre pas. À la dernière, le monstre entier se révèle.', 'A folded band can’t be reopened. On the last one, the whole monster is revealed.') },
        ]}
      />

      {/* ── L'EN-TÊTE ── du papier du jour, au-dessus de la feuille. */}
      <div style={{ position: 'relative', zIndex: 20, flexShrink: 0, background: 'var(--reve-bg)', color: 'var(--reve-ink)', padding: 'calc(var(--sa-top) + 4px) var(--marge) 0' }}>
        <EnTete
          retour={tr('Abandonner', 'Abandon')} libelle={tr('Abandonner le dessin', 'Abandon the drawing')}
          onRetour={() => setConfirmExit(true)} avance={(bandeIdx + 1) / config.nbBandes}
        >
          <span>
            {config.joueurs > 1 && <>{appel(joueurActuel)} · </>}
            {partieNue(bandeIdx, config.nbBandes, langueActuelle())} · {bandeIdx + 1}/{config.nbBandes}
          </span>
        </EnTete>
        {confirmExit && (
          <QuestionBande
            style={{ position: 'absolute', left: 0, right: 0, top: '100%', margin: 0 }}
            libelle={tr('Abandonner le dessin', 'Abandon the drawing')}
            question={tr('Abandonner le dessin\u202f? Les bandes déjà dessinées seront perdues.', 'Abandon the drawing? The bands already drawn will be lost.')}
            partir={tr('Abandonner', 'Abandon')} rester={tr('Continuer', 'Keep drawing')}
            onPartir={() => { sessionStorage.removeItem('dessin-brouillon'); navigate('/') }}
            onRester={() => setConfirmExit(false)}
          />
        )}
        {/* La partie reste ouverte, on peut réessayer. */}
        {erreurEnregistrement && (
          <p role="alert" style={{ ...phrase, position: 'absolute', left: 0, right: 0, top: '100%', margin: 0, padding: '14px var(--marge) 16px', background: 'var(--reve-ink)', color: 'var(--reve-bg)' }}>
            {tr("Le dessin n'a pas pu être enregistré. Touche « Révéler » à nouveau.", 'The drawing could not be saved. Tap “Reveal” again.')}
          </p>
        )}
      </div>

      {/* ── CANVAS ── */}
      <div
        ref={containerRef}
        style={{ position: 'relative', flex: 1, overflow: 'hidden', background: CANVAS_BG_ACTUEL, touchAction: 'none' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={(e) => { setGhost(null); onPointerUp(e) }}
        onPointerCancel={onPointerUp}
      >
        <div style={{
          position: 'absolute', left: 0, top: 0,
          transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
          transformOrigin: '0 0',
          width: '100%', height: '100%',
        }}>
          <canvas ref={canvasRef} style={{ display: 'block', touchAction: 'none', cursor: pipetteActive ? 'copy' : panMode ? (isDrawing.current ? 'grabbing' : 'grab') : (OUTILS[studio.outil].sansCouleur ? 'cell' : 'crosshair') }} />
          <canvas ref={coucheRef} aria-hidden style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }} />
        </div>

        {/* Curseur fantôme — la taille exacte de l'instrument sous le pointeur */}
        {ghost && !panMode && !pipetteActive && !showIntro && !showTransition && !showColorPanel && (() => {
          const sans = OUTILS[studio.outil].sansCouleur
          const diam = Math.max(6, studio.reglage.taille * zoom)
          return (
            <div style={{
              position: 'fixed', left: ghost.x, top: ghost.y,
              width: diam, height: diam, marginLeft: -diam / 2, marginTop: -diam / 2,
              borderRadius: '50%',
              border: `1px solid ${sans ? paperDef.ink : studio.reglage.couleur}`,
              background: sans ? 'transparent' : `${studio.reglage.couleur}14`,
              pointerEvents: 'none', zIndex: 15,
            }} />
          )
        })()}

        {/* La règle, quand on l'a sortie de la trousse */}
        {studio.regle && <RegleVisible regle={studio.regle} onChange={studio.setRegle} />}

        {/* La forme redressée se nomme un instant */}
        <div {...zoneVivante} style={{
          position: 'absolute', top: 10, left: 'var(--marge)', pointerEvents: 'none', zIndex: 11,
          ...mono, fontSize: 24, color: paperDef.ink, opacity: formeVue ? 1 : 0, transition: 'opacity 0.25s',
        }}>
          {formeVue && ({ droite: tr('Droite', 'Line'), ellipse: tr('Ellipse', 'Ellipse'), rectangle: tr('Rectangle', 'Rectangle'), triangle: tr('Triangle', 'Triangle') } as Record<string, string>)[formeVue]}
        </div>

        {/* La lisière du raccord : au-dessus, les traits du voisin. */}
        {bandeIdx > 0 && config.visibilite === 'raccord' && canvasReady && (
          <div style={{ position: 'absolute', top: RACCORD_H, left: 0, right: 0, borderTop: `2px dashed ${paperDef.ink}`, pointerEvents: 'none', zIndex: 5 }}>
            <span style={{ position: 'absolute', right: 'var(--marge)', top: 4, ...mono, fontSize: 16, color: paperDef.ink }}>
              {tr('Prolonge les traits', 'Carry the strokes on')}
            </span>
          </div>
        )}

        {zoom > 1.05 && (
          <button
            type="button" onClick={() => { setZoom(1); setPanX(0); setPanY(0); zoomRef.current = 1; panXRef.current = 0; panYRef.current = 0 }}
            onPointerDown={e => e.stopPropagation()}
            aria-label={tr('Revenir à la taille réelle', 'Back to actual size')}
            style={{ ...mono, position: 'absolute', top: 10, right: 'var(--marge)', zIndex: 10, minHeight: 40, padding: '4px 12px', fontSize: 17, color: paperDef.bg, background: paperDef.ink, border: 'none', cursor: 'pointer' }}
          >
            {Math.round(zoom * 100)} %
          </button>
        )}
      </div>

      <Etabli
        studio={studio} conteneur={containerRef} fond={CANVAS_BG_ACTUEL} papierClair={paper !== 'ardoise'}
        onCouleur={() => setShowColorPanel(true)}
        bouge={panMode} onBouge={() => setPanMode(p => !p)}
        defaire={undo} refaire={redo}
        peutDefaire={undoStackRef.current.length > 1} peutRefaire={redoStackRef.current.length > 0}
        son={{ coupe: muted, basculer: toggleMute }}
        action={bandeIdx + 1 < config.nbBandes ? tr('Plier', 'Fold') : tr('Révéler', 'Reveal')}
        onAction={() => { setErreurEnregistrement(false); void validerBande() }}
      />

      {/* ── NUANCIER ── */}
      <AnimatePresence>
        {showColorPanel && (
          <Nuancier
            couleur={studio.reglage.couleur} recentes={recentColors}
            onChoisir={c => studio.changerReglage(studio.outil, { couleur: c })}
            onPipette={() => { setShowColorPanel(false); setPipetteActive(true) }}
            onFermer={() => setShowColorPanel(false)}
          />
        )}
      </AnimatePresence>

      {/* ── LE RIDEAU ── avant la première bande, puis entre deux mains. Seul,
          il n'y a personne à appeler : il ne dit que ce qu'on va dessiner. */}
      <AnimatePresence>
        {(showIntro || showTransition) && (
          <motion.div
            key={showIntro ? 'intro' : 'passage'}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'var(--reve-bg)', color: 'var(--reve-ink)', overflow: 'hidden auto' }}
          >
            <div className="page-carnet flex flex-col safe-top safe-bottom" style={{ position: 'relative', zIndex: 1 }}>
              <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
                <EnTete
                  retour={tr('Sortir', 'Exit')}
                  onRetour={() => { sessionStorage.removeItem('dessin-brouillon'); navigate(showIntro ? '/config-dessin' : '/') }}
                  avance={suivante / config.nbBandes}
                >
                  <span>{tr('Bande', 'Band')} {suivante + 1}/{config.nbBandes}</span>
                </EnTete>

                <div style={{ position: 'relative', zIndex: 0, flex: '1 1 0', minHeight: 300 }}>
                  {showTransition && config.joueurs > 1 ? (
                    <AppelDeMain nom={appel(nextPlayerNum)} />
                  ) : (
                    <OuvertureDeBande
                      qui={config.joueurs > 1 ? tr(`${appel(1)} dessine`, `${appel(1)} draws`) : tr('Tu dessines', 'You draw')}
                      indice={suivante} total={config.nbBandes} cadavre={cadavre}
                    />
                  )}
                </div>

                {showIntro && (
                  <div style={{ position: 'relative', margin: '14px 0 16px' }}>
                    <ChoixPapier papiers={PAPERS} choisi={paper} onChoisir={changerPapier} />
                  </div>
                )}

                <BarreAction>
                  {showIntro
                    ? <Action onClick={() => setShowIntro(false)} note={tr(`papier ${paperDef.nom.toLowerCase()}`, `${paperDef.nom.toLowerCase()} paper`)}>{tr('Dessiner', 'Draw')}</Action>
                    : <Action onClick={demarrerProchainJoueur} note={tr(`à toi de dessiner ${partieDe(suivante) ?? 'la suite'}`, `draw ${partieDe(suivante) ?? 'what comes next'}`)}>{config.joueurs > 1 ? tr('C’est moi', 'It’s me') : tr('Dessiner', 'Draw')}</Action>}
                </BarreAction>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
